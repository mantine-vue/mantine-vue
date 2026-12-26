import type { PdfDict, PdfObject, PdfRef, PDF, PDFPage } from '@libpdf/core'
import { getRotationMatrix, normalizeRotation } from '../../core/geometry'
import { getDecorationShape, getDecorationText, parsePageRange } from '../../core/pages'
import { fromBase64 } from '../../core/utils'
import {
  PdfError,
  type PdfDocumentPermissions,
  type PdfDocumentState,
  type PdfMetadata,
  type PdfOutlineItem,
  type PdfPage,
} from '../../types'
import type { PdfProcessorSource, PdfSanitizeOptions, PdfWriteOptions } from '../types'
import { getAnnotationRefs, PRIVATE_KEY, removeAnnotations, writeAnnotation } from './annotations'
import { createForm } from './appearance'
import { createContext, loadLibPdf, refKey, type Lib, type WriteContext } from './context'
import { removeField, writeForm } from './forms'
import { optimizeImages } from './optimize'

export async function openPdf(lib: Lib, { data, password }: PdfProcessorSource): Promise<PDF> {
  let pdf: PDF

  try {
    pdf = await lib.PDF.load(data, password === undefined ? undefined : { credentials: password })
  } catch (error) {
    throw new PdfError('invalid', 'The document cannot be changed, since it cannot be read.', {
      cause: error,
    })
  }

  if (pdf.isEncrypted && !pdf.isAuthenticated) {
    throw new PdfError(
      password ? 'password-incorrect' : 'password-required',
      'The document needs a password.',
    )
  }

  return pdf
}

/* Pages */

/** Empties a page that was removed. Bookmarks and links may still refer to it. */
function clearPage(context: WriteContext, ref: PdfRef) {
  const page = context.resolve(ref) as PdfDict | null

  ;[...(page?.keys() ?? [])]
    .filter(({ value }) => value !== 'Type' && value !== 'MediaBox')
    .forEach((key) => page!.delete(key))
}

/** Removes texts of the structure that belong to some pages. */
export function clearStructure(context: WriteContext, removed: ReadonlySet<string>) {
  const { pdf, resolve, lib } = context
  const root = pdf.getCatalog().getDict('StructTreeRoot', resolve)
  const seen = new Set<PdfObject>()
  const stack: { item: PdfObject | null | undefined; hidden: boolean }[] = [
    { item: root?.get('K', resolve), hidden: false },
  ]

  while (stack.length > 0) {
    const { item: entry, hidden } = stack.pop()!
    const item = entry instanceof lib.PdfRef ? resolve(entry) : entry

    if (!item || seen.has(item)) {
      continue
    }

    seen.add(item)

    if (item instanceof lib.PdfArray) {
      item.toArray().forEach((child) => stack.push({ item: child, hidden }))
    } else if (item instanceof lib.PdfDict) {
      const page = item.getRef('Pg')
      const isHidden = page ? removed.has(refKey(page)) : hidden

      if (isHidden) {
        ;['ActualText', 'Alt', 'E', 'T'].forEach((key) => item.delete(key))
      }

      stack.push({ item: item.get('K'), hidden: isHidden })
    }
  }
}

function removeFieldsOfPages(context: WriteContext, removed: ReadonlySet<string>) {
  const { pdf, resolve } = context
  const form = pdf.getForm()

  if (!form || removed.size === 0) {
    return
  }

  const lost = new Set<string>()

  removed.forEach((key) => {
    const [objectNumber, generation] = key.split('R')
    const page = resolve(
      context.lib.PdfRef.of(Number(objectNumber), Number(generation || 0)),
    ) as PdfDict | null

    if (page) {
      getAnnotationRefs(context, page).forEach((ref) => lost.add(refKey(ref)))
    }
  })

  for (const field of form.getFields()) {
    const widgets = field.getWidgets()
    const gone = widgets.filter(({ ref }) => ref && lost.has(refKey(ref)))

    if (gone.length > 0 && gone.length === widgets.length) {
      removeField(context, field)
    } else if (gone.length > 0) {
      const kids = field.acroField().getArray('Kids', resolve)

      for (let index = (kids?.length ?? 0) - 1; index >= 0; index -= 1) {
        const item = kids!.at(index)

        if (item?.type === 'ref' && lost.has(refKey(item))) {
          kids!.remove(index)
        }
      }
    }
  }

  form.reloadFields()
}

interface PagePlan {
  /** Written pages by id, with the references that their annotations had in the source. */
  pages: Map<string, { page: PDFPage; refs: Map<string, PdfRef> }>
  restructured: boolean
}

async function arrangePages(
  context: WriteContext,
  { sources, state: { source: primary } }: PdfWriteOptions,
  pages: PdfPage[],
): Promise<PagePlan> {
  const { pdf, lib } = context
  const original = pdf.getPages().map((page) => page.ref)
  const isUnchanged =
    primary !== null &&
    pages.length === original.length &&
    pages.every((page, index) => page.source === primary && page.index === index)
  const result: PagePlan['pages'] = new Map()
  const refs: PdfRef[] = []
  const annotationRefs = new Map<string, Map<string, PdfRef>>()
  const used = new Set<number>()
  const copies = new Map<string, PDF>()

  if (pages.length === 0) {
    throw new PdfError('failed', 'A document needs at least one page.')
  }

  const getCopy = async (key: string) => {
    const current = copies.get(key)

    if (current) {
      return current
    }

    const source = sources[key]

    if (!source) {
      throw new PdfError('failed', `The file "${key}" of a page is missing.`)
    }

    const copy = await openPdf(lib, source)

    // Fields cannot be shared between documents, so that they become part of the page.
    copy.getForm()?.flatten()
    copies.set(key, copy)

    return copy
  }

  for (const page of pages) {
    if (
      primary !== null &&
      page.source === primary &&
      page.index < original.length &&
      !used.has(page.index)
    ) {
      const ref = original[page.index]!

      used.add(page.index)
      refs.push(ref)
      annotationRefs.set(
        page.id,
        new Map(
          getAnnotationRefs(context, context.resolve(ref) as PdfDict).map((item) => [
            refKey(item),
            item,
          ]),
        ),
      )
      continue
    }

    if (page.source === null) {
      refs.push(
        pdf.addPage({ width: page.size?.width ?? 595.28, height: page.size?.height ?? 841.89 }).ref,
      )
      annotationRefs.set(page.id, new Map())
      continue
    }

    const copy = await getCopy(page.source)
    const sourcePage = copy.getPage(page.index)

    if (!sourcePage) {
      throw new PdfError('failed', `Page ${page.index + 1} of "${page.source}" does not exist.`)
    }

    const copyContext = { ...context, pdf: copy, resolve: (ref: PdfRef) => copy.getObject(ref) }
    const before = getAnnotationRefs(copyContext, sourcePage.dict)
    const [copied] = await pdf.copyPagesFrom(copy, [page.index])
    const after = getAnnotationRefs(context, copied!.dict)

    refs.push(copied!.ref)
    annotationRefs.set(
      page.id,
      new Map(
        before.length === after.length
          ? before.map((item, index) => [refKey(item), after[index]!])
          : [],
      ),
    )
  }

  if (!isUnchanged) {
    const removed = original.filter((_, index) => !used.has(index))
    const removedKeys = new Set(removed.map(refKey))

    removeFieldsOfPages(context, removedKeys)
    clearStructure(context, removedKeys)

    // Emptied from the end, so that the indexes stay correct.
    for (let index = original.length - 1; index >= 0; index -= 1) {
      if (!used.has(index)) {
        pdf.removePage(index)
        clearPage(context, original[index]!)
      }
    }

    const order = pdf.getPages().map((page) => page.ref)

    refs.forEach((ref, target) => {
      const current = order.indexOf(ref, target)

      if (current !== target) {
        pdf.movePage(current, target)
        order.splice(current, 1)
        order.splice(target, 0, ref)
      }
    })
    pdf.getCatalog().delete('PageLabels')
  }

  const written = pdf.getPages()

  pages.forEach((page, index) =>
    result.set(page.id, { page: written[index]!, refs: annotationRefs.get(page.id)! }),
  )

  return { pages: result, restructured: !isUnchanged }
}

function writePageSettings(context: WriteContext, pages: PdfPage[], plan: PagePlan) {
  const { pdf, dict, text, number, name, lib, rect } = context

  pages.forEach((item) => {
    const { page } = plan.pages.get(item.id)!

    if (item.rotation !== 0) {
      page.setRotation(normalizeRotation(page.rotation + item.rotation))
    }

    if (item.crop) {
      page.dict.set('CropBox', rect(item.crop))
      // They must not reach over the crop box.
      ;['TrimBox', 'ArtBox', 'BleedBox'].forEach((key) => page.dict.delete(key))
    }
  })

  if (!pages.some(({ label }) => label)) {
    return
  }

  const entries: PdfObject[] = []
  let isPlain = false

  pages.forEach(({ label }, index) => {
    if (label) {
      entries.push(number(index), dict({ P: text(label) }))
    } else if (!isPlain) {
      entries.push(number(index), dict({ S: name('D'), St: number(index + 1) }))
    }

    isPlain = !label
  })

  pdf.getCatalog().set('PageLabels', dict({ Nums: new lib.PdfArray(entries) }))
}

/** Adds a drawing on top of a page. What was there before cannot influence it. */
export function appendContent(context: WriteContext, page: PDFPage, form: PdfRef, prefix: string) {
  const { pdf, lib, dict, resolve } = context
  const resources = page.getResources()
  let objects = resources.getDict('XObject', resolve)
  let index = 0

  if (!objects) {
    objects = dict({})
    resources.set('XObject', objects)
  }

  while (objects.has(`${prefix}${index}`)) {
    index += 1
  }

  objects.set(`${prefix}${index}`, form)

  const stream = (content: string) =>
    pdf.register(new lib.PdfStream(dict({}), new TextEncoder().encode(content)))
  const contents = page.dict.get('Contents')
  const resolved = contents instanceof lib.PdfRef ? resolve(contents) : contents
  const current = resolved instanceof lib.PdfArray ? resolved.toArray() : contents ? [contents] : []

  page.dict.set(
    'Contents',
    new lib.PdfArray([
      stream('q\n'),
      ...current,
      stream(`\nQ\nq /Artifact BMC /${prefix}${index} Do EMC Q\n`),
    ]),
  )
}

async function writeDecorations(
  context: WriteContext,
  { state, title, date }: PdfWriteOptions,
  pages: PdfPage[],
  plan: PagePlan,
) {
  const all = state.pages

  for (const decoration of state.decorations) {
    const targets = parsePageRange(decoration.pages, all.length) ?? []

    for (const [position, index] of targets.entries()) {
      const item = all[index]!
      const written = pages.includes(item) ? plan.pages.get(item.id) : undefined

      if (!written) {
        continue
      }

      const box = written.page.getCropBox()
      const text = getDecorationText(decoration, {
        index,
        count: all.length,
        label: item.label ?? String(index + 1),
        title: title ?? '',
        date: date ?? new Date().toISOString().slice(0, 10),
        position,
      })
      const image = decoration.image ? context.getImage(decoration.image) : null
      const picture = image ? (context.resolve(image) as PdfDict) : null
      const ratio = picture
        ? (picture.getNumber('Width')?.value ?? 1) / (picture.getNumber('Height')?.value ?? 1)
        : 1
      const { shape, center, rotation } = getDecorationShape(decoration, {
        text,
        box: { x: box.x, y: box.y, width: box.width, height: box.height },
        pageRotation: written.page.rotation,
        imageRatio: ratio,
        measure: (line) =>
          context.lib.measureText(
            line,
            decoration.kind === 'watermark' ? 'Helvetica-Bold' : 'Helvetica',
            decoration.fontSize,
          ),
      })

      if (decoration.image || text) {
        const form = await createForm(context, [shape], shape.rect, {
          matrix: getRotationMatrix(center, rotation),
        })

        appendContent(context, written.page, form, 'MvDeco')
      }
    }
  }
}

/* Document */

function writeOutline(context: WriteContext, items: PdfOutlineItem[], plan: PagePlan) {
  const { pdf, lib, dict, name, number, text } = context
  const catalog = pdf.getCatalog()

  if (items.length === 0) {
    catalog.delete('Outlines')
    return
  }

  const write = (list: PdfOutlineItem[], parent: PdfDict, parentRef: PdfRef): number => {
    const nodes = list.map((item) => {
      const target = item.pageId ? plan.pages.get(item.pageId)?.page : undefined
      const node = dict({
        Title: text(item.title),
        Parent: parentRef,
        Dest: target
          ? new lib.PdfArray([
              target.ref,
              name('XYZ'),
              lib.PdfNull.instance,
              item.top === undefined ? lib.PdfNull.instance : number(item.top),
              lib.PdfNull.instance,
            ])
          : null,
        A:
          !target && item.url
            ? dict({
                S: name('URI'),
                URI: lib.PdfString.fromBytes(new TextEncoder().encode(item.url)),
              })
            : null,
        F: item.bold || item.italic ? number((item.italic ? 1 : 0) | (item.bold ? 2 : 0)) : null,
        C: item.color ? context.color(item.color) : null,
      })

      return { item, node, ref: pdf.register(node) }
    })
    let visible = nodes.length

    nodes.forEach(({ item, node, ref }, index) => {
      if (index > 0) {
        node.set('Prev', nodes[index - 1]!.ref)
      }

      if (index < nodes.length - 1) {
        node.set('Next', nodes[index + 1]!.ref)
      }

      if (item.children.length > 0) {
        const count = write(item.children, node, ref)

        node.set('Count', number(item.expanded ? count : -count))
        visible += item.expanded ? count : 0
      }
    })
    parent.set('First', nodes[0]!.ref)
    parent.set('Last', nodes.at(-1)!.ref)

    return visible
  }

  const root = dict({ Type: name('Outlines') })
  const ref = pdf.register(root)

  root.set('Count', number(write(items, root, ref)))
  catalog.set('Outlines', ref)
}

function getInfo({ pdf, resolve }: WriteContext) {
  // Creates the dictionary when the document has none.
  pdf.setModificationDate(new Date())

  const ref = pdf.context.info.trailer.getRef('Info')

  return ref ? (resolve(ref) as PdfDict | null) : null
}

function writeMetadata(context: WriteContext, metadata: PdfMetadata) {
  const { pdf, text } = context
  const info = getInfo(context)
  const set = (key: string, value: string | undefined) => {
    if (value) {
      info?.set(key, text(value))
    } else {
      info?.delete(key)
    }
  }

  set('Title', metadata.title)
  set('Author', metadata.author)
  set('Subject', metadata.subject)
  set('Keywords', metadata.keywords?.join(', '))
  set('Creator', metadata.creator)

  if (metadata.producer) {
    set('Producer', metadata.producer)
  }

  if (metadata.language) {
    pdf.setLanguage(metadata.language)
  } else {
    pdf.getCatalog().delete('Lang')
  }

  // The XML version would contradict it.
  pdf.getCatalog().delete('Metadata')
}

const ACTIVE_ACTIONS = [
  'JavaScript',
  'Launch',
  'SubmitForm',
  'ImportData',
  'GoToR',
  'GoToE',
  'Rendition',
  'RichMediaExecute',
]

/** Removes what is not visible on the pages. */
export function sanitize(context: WriteContext, value: PdfSanitizeOptions | true) {
  const { pdf, resolve, lib } = context
  const options: Required<PdfSanitizeOptions> = {
    metadata: true,
    scripts: true,
    attachments: true,
    annotations: false,
    links: false,
    outline: false,
    ...(value === true ? undefined : value),
  }
  const catalog = pdf.getCatalog()
  const names = catalog.getDict('Names', resolve)
  const cleanActions = (target: PdfDict) => {
    target.delete('AA')

    const action = target.getDict('A', resolve)

    if (action && ACTIVE_ACTIONS.includes(action.getName('S', resolve)?.value ?? '')) {
      target.delete('A')
    }

    action?.delete('Next')
  }

  if (options.metadata) {
    const info = getInfo(context)

    ;[...(info?.keys() ?? [])].forEach((key) => info!.delete(key))
    ;['Metadata', 'PieceInfo', 'SpiderInfo', 'LastModified'].forEach((key) => catalog.delete(key))
  }

  if (options.scripts) {
    ;['OpenAction', 'AA', 'URI', 'Requirements'].forEach((key) => catalog.delete(key))
    names?.delete('JavaScript')
  }

  if (options.attachments) {
    names?.delete('EmbeddedFiles')
    catalog.delete('AF')
    catalog.delete('Collection')
  }

  if (options.outline) {
    catalog.delete('Outlines')
  }

  for (const page of pdf.getPages()) {
    const { dict: target } = page

    if (options.metadata) {
      ;['Metadata', 'PieceInfo', 'Thumb', 'LastModified'].forEach((key) => target.delete(key))
    }

    if (options.scripts) {
      target.delete('AA')
    }

    if (options.attachments) {
      target.delete('AF')
    }

    const removed = getAnnotationRefs(context, target).filter((ref) => {
      const annotation = resolve(ref)

      if (!(annotation instanceof lib.PdfDict)) {
        return true
      }

      const subtype = annotation.getName('Subtype', resolve)?.value ?? ''

      if (options.scripts) {
        cleanActions(annotation)
      }

      if (options.metadata) {
        annotation.delete(PRIVATE_KEY)
      }

      return (
        (options.attachments && subtype === 'FileAttachment') ||
        (options.scripts && ['Screen', 'RichMedia', 'Movie', 'Sound', '3D'].includes(subtype)) ||
        (options.links && subtype === 'Link') ||
        (options.annotations && !['Widget', 'Link'].includes(subtype))
      )
    })

    removeAnnotations(context, target, removed)
  }

  if (options.scripts) {
    pdf
      .getForm()
      ?.getFields()
      .forEach((field) => {
        let target: PdfDict | null = field.acroField()

        while (target) {
          cleanActions(target)
          target = target.getDict('Parent', resolve) ?? null
        }
      })
    pdf.getForm()?.acroForm().getDict().delete('CO')
  }
}

export function toProtection(protection: NonNullable<PdfDocumentState['protection']> & object) {
  const permissions: Partial<PdfDocumentPermissions> = protection.permissions ?? {}
  const { print = true, copy = true, modify = true, annotate = true } = permissions
  const { fillForms = true, assemble = true } = permissions

  return {
    userPassword: protection.userPassword,
    ownerPassword: protection.ownerPassword,
    algorithm: 'AES-256' as const,
    permissions: {
      print,
      printHighQuality: print,
      copy,
      // Screen readers always need the text.
      accessibility: true,
      modify,
      annotate,
      fillForms,
      assemble,
    },
  }
}

export async function writeDocument(options: PdfWriteOptions): Promise<Uint8Array> {
  const lib = await loadLibPdf()
  const { state, sources, fields = [] } = options
  const source = state.source === null ? undefined : sources[state.source]
  const pages = options.pageIds
    ? state.pages.filter(({ id }) => options.pageIds!.includes(id))
    : state.pages

  if (state.source !== null && !source) {
    throw new PdfError('failed', 'The file of the document is missing.')
  }

  // A document can start with nothing but blank pages.
  const pdf = source ? await openPdf(lib, source) : lib.PDF.create()
  const context = createContext(lib, pdf, options.fonts)
  const plan = await arrangePages(context, options, pages)
  const getPage = (pageId: string) => plan.pages.get(pageId)?.page

  writePageSettings(context, pages, plan)

  const changes = Object.fromEntries(
    Object.entries(state.fields).map(([id, field]) => [
      id,
      field && {
        ...field,
        widgets: field.widgets.filter(({ pageId }) => plan.pages.has(pageId)),
      },
    ]),
  )
  const isDesigned = new Set(
    Object.entries(state.fields).flatMap(([id, field]) => [id, field?.origin?.name ?? id]),
  )

  await writeForm(context, {
    fields: [
      ...fields.filter(({ id, name }) => !isDesigned.has(id) && !isDesigned.has(name)),
      ...Object.values(changes).filter((field) => field !== null),
    ],
    changes,
    values: state.values,
    getPage,
  })

  for (const [id, annotation] of Object.entries(state.annotations)) {
    const separator = id.lastIndexOf('/')
    const pageId = annotation?.pageId ?? id.slice(0, separator)
    const target = plan.pages.get(pageId)

    if (!target) {
      continue
    }

    const ref = target.refs.get(annotation?.origin?.ref ?? id.slice(separator + 1)) ?? null

    if (annotation) {
      await writeAnnotation(context, target.page, annotation, ref, (linked) => getPage(linked)?.ref)
    } else if (ref) {
      removeAnnotations(context, target.page.dict, [ref])
    }
  }

  if (options.withoutAnnotations) {
    pdf.getPages().forEach(({ dict }) =>
      removeAnnotations(
        context,
        dict,
        getAnnotationRefs(context, dict).filter(
          (ref) =>
            !['Widget', 'Link'].includes(
              (context.resolve(ref) as PdfDict).getName('Subtype')?.value ?? '',
            ),
        ),
      ),
    )
  }

  if (options.flattenForms && pdf.hasForm()) {
    const form = pdf.getForm()!

    // Hidden fields must not become visible.
    form.getFields().forEach((field) => {
      if (field.getWidgets().every(({ dict }) => ((dict.getNumber('F')?.value ?? 0) & 2) !== 0)) {
        removeField(context, field)
      }
    })
    form.reloadFields()
    form.flatten({ skipAppearanceUpdate: true })
    pdf.getCatalog().delete('AcroForm')
  }

  if (options.flattenAnnotations) {
    pdf.flattenAnnotations()
    pdf.getPages().forEach(({ dict }) =>
      removeAnnotations(
        context,
        dict,
        getAnnotationRefs(context, dict).filter(
          (ref) => (context.resolve(ref) as PdfDict).getName('Subtype')?.value === 'Popup',
        ),
      ),
    )
  }

  await writeDecorations(context, options, pages, plan)

  if (state.outline) {
    writeOutline(context, state.outline, plan)
  }

  if (state.metadata) {
    writeMetadata(context, state.metadata)
  }

  for (const [name, attachment] of Object.entries(state.attachments)) {
    if (attachment) {
      pdf.addAttachment(name, fromBase64(attachment.data), {
        description: attachment.description,
        mimeType: attachment.mimeType,
        overwrite: true,
      })
    } else {
      pdf.removeAttachment(name)
    }
  }

  if (options.sanitize) {
    sanitize(context, options.sanitize)
  }

  if (options.optimize) {
    pdf.getPages().forEach(({ dict }) => ['Thumb', 'PieceInfo'].forEach((key) => dict.delete(key)))
    await optimizeImages(context, options.optimize === true ? {} : options.optimize)
  }

  applyProtection(pdf, options)

  if (!options.incremental && pdf.hasChanges() && !options.sanitize) {
    pdf.setModificationDate(new Date())
  }

  // An incremental update retains the original bytes, including removed data.
  return pdf.save({
    incremental: options.sanitize ? false : options.incremental,
    subsetFonts: true,
  })
}

function applyProtection(pdf: PDF, { state, withoutProtection }: PdfWriteOptions) {
  try {
    if (withoutProtection || state.protection === false) {
      pdf.removeProtection()
    } else if (state.protection) {
      pdf.setProtection(toProtection(state.protection))
    }
  } catch (error) {
    throw new PdfError('permission-denied', 'The protection needs the owner password.', {
      cause: error,
    })
  }
}
