import type { FormField, PdfDict, PdfObject, PdfRef, PDFPage } from '@libpdf/core'
import { getRotatedSize } from '../../core/geometry'
import {
  calculateFields,
  createFieldActions,
  getFieldText,
  isCalculated,
  isFieldVisible,
} from '../../core/form-logic'
import { rectSegments, ellipseSegments, type PdfShape, type PdfTextShape } from '../../core/scene'
import { isWinAnsi } from '../../core/text'
import type { PdfFieldValue, PdfFieldWidget, PdfFormField, PdfRect } from '../../types'
import { addToPage, getAnnotationRefs } from './annotations'
import { createForm } from './appearance'
import { parseColor, readRect, refKey, type WriteContext } from './context'

type Values = Record<string, PdfFieldValue>

const FLAGS = {
  readOnly: 1,
  required: 1 << 1,
  multiline: 1 << 12,
  password: 1 << 13,
  noToggleToOff: 1 << 14,
  radio: 1 << 15,
  button: 1 << 16,
  combo: 1 << 17,
  editable: 1 << 18,
  multiple: 1 << 21,
  comb: 1 << 24,
}
const ALIGNMENTS = { left: 0, center: 1, right: 2 } as const
const PDF_TYPES: Record<PdfFormField['type'], string> = {
  text: 'Tx',
  number: 'Tx',
  date: 'Tx',
  checkbox: 'Btn',
  radio: 'Btn',
  button: 'Btn',
  dropdown: 'Ch',
  listbox: 'Ch',
  signature: 'Sig',
}

/** Name of the state of a button. Names must not contain every character. */
const getStateName = (value: string | undefined) => value || 'Yes'

function getFlags(field: PdfFormField) {
  const { type } = field
  const isText = type === 'text' || type === 'number' || type === 'date'

  return (
    (field.readOnly ? FLAGS.readOnly : 0) |
    (field.required ? FLAGS.required : 0) |
    (isText && field.multiline ? FLAGS.multiline : 0) |
    (isText && field.password ? FLAGS.password : 0) |
    (isText && field.comb && field.maxLength ? FLAGS.comb : 0) |
    (type === 'radio' ? FLAGS.radio | FLAGS.noToggleToOff : 0) |
    (type === 'button' ? FLAGS.button : 0) |
    (type === 'dropdown' ? FLAGS.combo : 0) |
    (type === 'dropdown' && field.editable ? FLAGS.editable : 0) |
    (type === 'listbox' && field.multiple ? FLAGS.multiple : 0)
  )
}

/** Size of text that fits a field with an automatic size. */
export const getFieldFontSize = (
  field: Pick<PdfFormField, 'style' | 'multiline'>,
  height: number,
) => field.style.fontSize || (field.multiline ? 11 : Math.max(4, Math.min(12, height * 0.62)))

/** What a field looks like with a value, in the coordinates of its widget. */
export function getFieldShapes(
  field: PdfFormField,
  widget: Pick<PdfFieldWidget, 'value'>,
  size: { width: number; height: number },
  value: PdfFieldValue | undefined,
): PdfShape[] {
  const { style, type } = field
  const { width, height } = size
  const isRound = type === 'radio'
  const bounds: PdfRect = { x: 0, y: 0, width, height }
  const half = style.borderWidth / 2
  const inner = { x: half, y: half, width: width - half * 2, height: height - half * 2 }
  const shapes: PdfShape[] = []
  const base = { kind: 'path' as const, dash: null, opacity: 1 }

  if (style.background || (style.borderColor && style.borderWidth > 0)) {
    shapes.push({
      ...base,
      segments: isRound ? ellipseSegments(inner) : rectSegments(inner),
      fill: style.background,
      stroke: style.borderColor,
      strokeWidth: style.borderColor ? style.borderWidth : 0,
    })
  }

  const text = (content: string, overrides: Partial<PdfTextShape> = {}): PdfTextShape => ({
    kind: 'text',
    rect: bounds,
    text: content,
    color: style.color,
    fontSize: getFieldFontSize(field, height),
    fontFamily: 'sans',
    bold: false,
    italic: false,
    align: style.align,
    verticalAlign: field.multiline ? 'top' : 'middle',
    wrap: !!field.multiline,
    opacity: 1,
    padding: 2 + style.borderWidth,
    ...overrides,
  })

  switch (type) {
    case 'checkbox':
      if (value === true) {
        const s = Math.min(width, height)
        const x = (width - s) / 2
        const y = (height - s) / 2

        shapes.push({
          ...base,
          segments: [
            ['M', x + s * 0.22, y + s * 0.5],
            ['L', x + s * 0.43, y + s * 0.28],
            ['L', x + s * 0.78, y + s * 0.74],
          ],
          fill: null,
          stroke: style.color,
          strokeWidth: Math.max(1, s * 0.11),
        })
      }
      break
    case 'radio':
      if (value !== null && value !== undefined && value === widget.value) {
        const s = Math.min(width, height) * 0.5

        shapes.push({
          ...base,
          segments: ellipseSegments({
            x: (width - s) / 2,
            y: (height - s) / 2,
            width: s,
            height: s,
          }),
          fill: style.color,
          stroke: null,
          strokeWidth: 0,
        })
      }
      break
    case 'button':
      shapes.push(text(field.label ?? field.name, { align: 'center' }))
      break
    case 'listbox': {
      const fontSize = getFieldFontSize({ ...field, multiline: true }, height)
      const lineHeight = fontSize * 1.25
      const selected = Array.isArray(value) ? value : value ? [String(value)] : []

      field.options
        ?.slice(0, Math.max(1, Math.floor((height - 2) / lineHeight)))
        .forEach((option, index) => {
          const rect = {
            x: style.borderWidth,
            y: height - style.borderWidth - 1 - lineHeight * (index + 1),
            width: width - style.borderWidth * 2,
            height: lineHeight,
          }

          if (selected.includes(option.value)) {
            shapes.push({
              ...base,
              segments: rectSegments(rect),
              fill: '#99c1da',
              stroke: null,
              strokeWidth: 0,
            })
          }

          shapes.push(text(option.label, { rect, fontSize, verticalAlign: 'middle', wrap: false }))
        })
      break
    }
    case 'signature':
      break
    default: {
      const content = getFieldText(field, value)

      if (!content) {
        break
      }

      if (field.password) {
        shapes.push(text('*'.repeat(content.length)))
      } else if (field.comb && field.maxLength) {
        const cell = width / field.maxLength

        ;[...content].slice(0, field.maxLength).forEach((character, index) =>
          shapes.push(
            text(character, {
              rect: { x: cell * index, y: 0, width: cell, height },
              align: 'center',
              padding: 0,
            }),
          ),
        )
      } else {
        shapes.push(text(content))
      }
    }
  }

  return shapes
}

/* Structure of the form */

interface FieldNode {
  dict: PdfDict
  ref: PdfRef
}

const getForm = (context: WriteContext) => context.pdf.getOrCreateForm().acroForm().getDict()

function getChildren(context: WriteContext, parent: PdfDict, key: 'Fields' | 'Kids') {
  const { lib, resolve } = context
  let children = parent.getArray(key, resolve)

  if (!children) {
    children = new lib.PdfArray([])
    parent.set(key, children)
  }

  return children
}

function findChild(context: WriteContext, parent: PdfDict, key: 'Fields' | 'Kids', name: string) {
  const { resolve } = context
  const children = parent.getArray(key, resolve)

  for (let index = 0; children && index < children.length; index += 1) {
    const ref = children.at(index)
    const item = ref?.type === 'ref' ? (resolve(ref) as PdfDict | null) : null
    const partial = item?.getString('T', resolve)?.asString()

    if (item && ref?.type === 'ref' && partial === name) {
      return { dict: item, ref } satisfies FieldNode
    }
  }

  return null
}

/** Adds a field below the groups that its name consists of, such as `address.city`. */
function insertField(context: WriteContext, name: string, field: PdfDict, ref: PdfRef) {
  const { pdf, dict, text, lib } = context
  const parts = name.split('.')
  let parent: FieldNode | null = null
  let container = getForm(context)

  for (const part of parts.slice(0, -1)) {
    const key = parent ? 'Kids' : 'Fields'
    let next = findChild(context, container, key, part)

    if (!next) {
      const group = dict({
        T: text(part),
        Kids: new lib.PdfArray([]),
        Parent: parent?.ref ?? null,
      })

      next = { dict: group, ref: pdf.register(group) }
      getChildren(context, container, key).push(next.ref)
    }

    parent = next
    container = next.dict
  }

  field.set('T', text(parts.at(-1)!))

  if (parent) {
    field.set('Parent', parent.ref)
  }

  getChildren(context, container, parent ? 'Kids' : 'Fields').push(ref)
}

/** Takes a field out of the form and its widgets off the pages. */
export function removeField(context: WriteContext, field: FormField) {
  const { pdf, resolve } = context
  const ref = field.getRef()
  const widgets = new Set(
    field.getWidgets().flatMap((widget) => (widget.ref ? [refKey(widget.ref)] : [])),
  )

  for (const page of pdf.getPages()) {
    const annotations = page.dict.getArray('Annots', resolve)

    for (let index = (annotations?.length ?? 0) - 1; index >= 0; index -= 1) {
      const item = annotations!.at(index)

      if (item?.type === 'ref' && widgets.has(refKey(item))) {
        annotations!.remove(index)
      }
    }
  }

  let current: PdfRef | null = ref
  let parentRef = field.acroField().getRef('Parent') ?? null

  // Groups that became empty are removed as well.
  while (current) {
    const parent: PdfDict = parentRef ? (resolve(parentRef) as PdfDict) : getForm(context)
    const children = parent.getArray(parentRef ? 'Kids' : 'Fields', resolve)

    for (let index = (children?.length ?? 0) - 1; index >= 0; index -= 1) {
      const item = children!.at(index)

      if (item?.type === 'ref' && item === current) {
        children!.remove(index)
      }
    }

    if (!parentRef || (children?.length ?? 0) > 0) {
      break
    }

    current = parentRef
    parentRef = parent.getRef('Parent') ?? null
  }
}

const script = (context: WriteContext, source: string | undefined) =>
  source ? context.dict({ S: context.name('JavaScript'), JS: context.text(source) }) : null

const toValue = (context: WriteContext, field: PdfFormField, value: PdfFieldValue | undefined) => {
  const { name, text, lib } = context

  switch (field.type) {
    case 'checkbox':
      return name(value === true ? getStateName(field.widgets[0]?.value) : 'Off')
    case 'radio':
      return name(typeof value === 'string' ? value : 'Off')
    case 'listbox': {
      const list = Array.isArray(value) ? value : value ? [String(value)] : []

      return list.length === 0 ? null : new lib.PdfArray(list.map((item) => text(item)))
    }
    case 'button':
    case 'signature':
      return null
    default:
      return typeof value === 'string' && value !== '' ? text(value) : null
  }
}

async function createWidgetEntries(
  context: WriteContext,
  field: PdfFormField,
  widget: PdfFieldWidget,
  page: PDFPage,
  value: PdfFieldValue | undefined,
  isVisible: boolean,
): Promise<Record<string, PdfObject | null>> {
  const { name, number, rect, text, color, dict } = context
  const { style, type } = field
  const rotation = widget.rotation ?? 0
  const size = getRotatedSize(widget.rect, rotation)
  const bounds = { x: 0, y: 0, ...size }
  const matrix = (
    {
      0: undefined,
      90: [0, 1, -1, 0, size.height, 0],
      180: [-1, 0, 0, -1, size.width, size.height],
      270: [0, -1, 1, 0, 0, size.width],
    } as const
  )[rotation]
  const draw = (current: PdfFieldValue | undefined, marked?: 'Tx') =>
    createForm(context, getFieldShapes(field, widget, size, current), bounds, {
      matrix: matrix ? [...matrix] : undefined,
      marked,
    })
  const state = type === 'radio' ? (widget.value ?? '') : getStateName(widget.value)
  const isButton = type === 'checkbox' || type === 'radio'
  const isOn = type === 'checkbox' ? value === true : value === widget.value

  return {
    Type: name('Annot'),
    Subtype: name('Widget'),
    Rect: rect(widget.rect),
    P: page.ref,
    F: number(4 | (field.hidden || !isVisible ? 2 : 0)),
    MK: dict({
      BG: style.background ? color(style.background) : null,
      BC: style.borderColor ? color(style.borderColor) : null,
      R: rotation ? number(rotation) : null,
      CA:
        type === 'button'
          ? text(field.label ?? field.name)
          : type === 'checkbox'
            ? text('4')
            : type === 'radio'
              ? text('l')
              : null,
    }),
    BS: dict({ W: number(style.borderColor ? style.borderWidth : 0), S: name('S') }),
    AS: isButton ? name(isOn ? state : 'Off') : null,
    AP: isButton
      ? dict({
          N: dict({
            [state]: await draw(type === 'checkbox' ? true : (widget.value ?? null)),
            Off: await draw(type === 'checkbox' ? false : null),
          }),
        })
      : type === 'signature'
        ? null
        : dict({ N: await draw(value, type === 'button' ? undefined : 'Tx') }),
  }
}

/** Adds a field to the document. One of the file with the same name has to be removed before. */
async function createField(
  context: WriteContext,
  field: PdfFormField,
  value: PdfFieldValue | undefined,
  isVisible: boolean,
  getPage: (pageId: string) => PDFPage | undefined,
) {
  const { pdf, lib, dict, name, number, text } = context
  const { type, style } = field
  const widgets = field.widgets.flatMap((widget) => {
    const page = getPage(widget.pageId)

    return page ? [{ widget, page }] : []
  })

  if (widgets.length === 0) {
    return
  }

  const actions = createFieldActions(field)
  const scripts = {
    F: script(context, actions.F),
    K: script(context, actions.K),
    V: script(context, actions.V),
    C: script(context, actions.C),
  }
  const isText = PDF_TYPES[type] === 'Tx' || PDF_TYPES[type] === 'Ch'
  const isButton = type === 'checkbox' || type === 'radio'
  const target = dict({
    FT: name(PDF_TYPES[type]),
    Ff: number(getFlags(field)),
    TU: field.label ? text(field.label) : null,
    V: toValue(context, field, value),
    DV:
      field.defaultValue === undefined || field.defaultValue === null
        ? null
        : toValue(context, field, field.defaultValue),
    MaxLen: PDF_TYPES[type] === 'Tx' && field.maxLength ? number(field.maxLength) : null,
    Opt:
      PDF_TYPES[type] === 'Ch'
        ? new lib.PdfArray(
            (field.options ?? []).map(
              (option) => new lib.PdfArray([text(option.value), text(option.label)]),
            ),
          )
        : null,
    DA:
      type === 'signature'
        ? null
        : text(
            `/${isButton ? 'ZaDb' : 'Helv'} ${style.fontSize} Tf ${parseColor(style.color)
              .map((part) => +part.toFixed(4))
              .join(' ')} rg`,
          ),
    Q: isText && style.align !== 'left' ? number(ALIGNMENTS[style.align]) : null,
    AA: Object.values(scripts).some(Boolean) ? dict(scripts) : null,
  })
  const ref = pdf.register(target)

  if (widgets.length === 1) {
    const { widget, page } = widgets[0]!
    const entries = await createWidgetEntries(context, field, widget, page, value, isVisible)

    Object.entries(entries).forEach(([key, entry]) => entry && target.set(key, entry))
    addToPage(context, page, ref)
  } else {
    const kids = new lib.PdfArray([])

    for (const { widget, page } of widgets) {
      const entries = await createWidgetEntries(context, field, widget, page, value, isVisible)
      const kid = pdf.register(dict({ ...entries, Parent: ref }))

      kids.push(kid)
      addToPage(context, page, kid)
    }

    target.set('Kids', kids)
  }

  insertField(context, field.name, target, ref)
}

/** Fonts that the appearances of fields refer to by name. */
function addFormFonts(context: WriteContext) {
  const { pdf, dict, name, resolve, text } = context
  const form = getForm(context)
  let resources = form.getDict('DR', resolve)

  if (!resources) {
    resources = dict({})
    form.set('DR', resources)
  }

  let fonts = resources.getDict('Font', resolve)

  if (!fonts) {
    fonts = dict({})
    resources.set('Font', fonts)
  }

  if (!fonts.has('Helv')) {
    fonts.set(
      'Helv',
      pdf.register(
        dict({
          Type: name('Font'),
          Subtype: name('Type1'),
          BaseFont: name('Helvetica'),
          Encoding: name('WinAnsiEncoding'),
        }),
      ),
    )
  }

  if (!fonts.has('ZaDb')) {
    fonts.set(
      'ZaDb',
      pdf.register(
        dict({ Type: name('Font'), Subtype: name('Type1'), BaseFont: name('ZapfDingbats') }),
      ),
    )
  }

  if (!form.has('DA')) {
    form.set('DA', text('/Helv 0 Tf 0 g'))
  }
}

/** Changes the value of a field of the file, and what it looks like. */
async function setValue(
  context: WriteContext,
  field: FormField,
  value: PdfFieldValue,
  model: PdfFormField | undefined,
) {
  const { resolve, dict, number, name, text } = context
  const target = field.acroField()
  const flags = target.getNumber('Ff', resolve)?.value ?? 0
  const isReadOnly = field.isReadOnly()

  // Results of calculations belong into fields that users cannot change.
  if (isReadOnly) {
    target.set('Ff', number(flags & ~FLAGS.readOnly))
  }

  try {
    const typed = field as any

    switch (field.type) {
      case 'checkbox':
        if (value === true || (typeof value === 'string' && value !== '')) {
          const states = typed.getOnValues() as string[]

          typed.setValue(typeof value === 'string' && states.includes(value) ? value : states[0])
        } else {
          typed.uncheck()
        }
        return
      case 'radio':
        if (typeof value === 'string' && value !== '') {
          typed.setValue(value)
        } else {
          target.set('V', name('Off'))
          field.getWidgets().forEach((widget) => widget.setAppearanceState('Off'))
        }
        return
      case 'signature':
      case 'button':
        return
      default:
        break
    }

    const list = Array.isArray(value)
      ? value
      : value === null || value === false
        ? []
        : [String(value)]

    if (field.type === 'listbox') {
      typed.setValue(list)
      return
    }

    const plain = list.join('\n')
    const shown = model ? getFieldText(model, plain) : plain

    if (isWinAnsi(shown)) {
      if (field.type === 'text') {
        // The appearance shows the formatted value, the field keeps the plain one.
        typed.setValue(shown)
        target.set('V', text(plain))
        return
      }

      try {
        typed.setValue(plain)
        return
      } catch {
        // A value that is not in the list, which some documents use.
      }
    }

    target.set('V', text(plain))

    for (const widget of field.getWidgets()) {
      const rect = readRect(widget.dict, 'Rect', resolve) ?? { x: 0, y: 0, width: 100, height: 20 }
      const fallback: PdfFormField = model ?? {
        id: field.name,
        name: field.name,
        type: 'text',
        widgets: [],
        multiline: (flags & FLAGS.multiline) !== 0,
        style: {
          fontSize: 0,
          color: '#000000',
          background: null,
          borderColor: null,
          borderWidth: 0,
          align: 'left',
        },
      }

      widget.dict.set(
        'AP',
        dict({
          N: await createForm(
            context,
            getFieldShapes(fallback, {}, rect, plain),
            { x: 0, y: 0, width: rect.width, height: rect.height },
            { marked: 'Tx' },
          ),
        }),
      )
    }
  } finally {
    if (isReadOnly) {
      target.set('Ff', number(flags))
    }
  }
}

export interface FormChanges {
  /** Every field of the document with the changes. */
  fields: PdfFormField[]

  /** Changed fields by id, `null` for removed ones. */
  changes: Record<string, PdfFormField | null>
  values: Values
  getPage: (pageId: string) => PDFPage | undefined
}

/** Writes changed fields and values. */
export async function writeForm(
  context: WriteContext,
  { fields, changes, values, getPage }: FormChanges,
) {
  const { pdf, lib, resolve } = context
  const changed = Object.entries(changes)
  const byName = new Map(fields.map((field) => [field.name, field]))
  const stored: Values = Object.fromEntries(
    (pdf.getForm()?.getFields() ?? []).map((field) => [field.name, readFieldValue(field)]),
  )
  const allValues: Values = { ...stored, ...values }
  const calculated = calculateFields(fields, allValues)
  // Only what differs is written, so that untouched fields keep their look.
  const written: Values = {
    ...values,
    ...Object.fromEntries(
      Object.entries(calculated).filter(([name, value]) => (stored[name] ?? '') !== value),
    ),
  }

  Object.assign(allValues, calculated)

  if (changed.length === 0 && Object.keys(written).length === 0) {
    return
  }

  if (!pdf.hasForm() && changed.every(([, field]) => field === null)) {
    return
  }

  const form = pdf.getOrCreateForm()
  const isWritten = new Set<string>()
  const kept: Values = {}

  addFormFonts(context)

  for (const [id, field] of changed) {
    const name = field?.origin?.name ?? id
    const existing = form.getField(name)

    if (existing) {
      if (field) {
        kept[field.name] = readFieldValue(existing)
      }

      removeField(context, existing)
    }
  }

  // Fields are ordered as they are reached with the tab key.
  const created = changed
    .flatMap(([, field]) => (field ? [field] : []))
    .sort((a, b) => (a.tabIndex ?? Infinity) - (b.tabIndex ?? Infinity) || 0)

  for (const field of created) {
    const value =
      field.name in written ? written[field.name] : (kept[field.name] ?? field.defaultValue)

    await createField(context, field, value, isFieldVisible(field, allValues), getPage)
    isWritten.add(field.name)
  }

  form.reloadFields()

  for (const [name, value] of Object.entries(written)) {
    const field = isWritten.has(name) ? undefined : form.getField(name)

    if (field) {
      await setValue(context, field, value, byName.get(name))
    }
  }

  // Fields that depend on others are shown or hidden.
  for (const model of fields) {
    const field = model.visibleWhen && !isWritten.has(model.name) ? form.getField(model.name) : null

    field?.getWidgets().forEach(({ dict: widget }) => {
      const flags = widget.getNumber('F', resolve)?.value ?? 4
      const isVisible = !model.hidden && isFieldVisible(model, allValues)

      widget.set('F', context.number(isVisible ? flags & ~2 : flags | 2))
    })
  }

  const dictionary = form.acroForm().getDict()
  const order = fields
    .filter(isCalculated)
    .flatMap(({ name }) => form.getField(name)?.getRef() ?? [])

  if (order.length > 0 && created.length > 0) {
    dictionary.set('CO', new lib.PdfArray(order))
  } else if (changed.length > 0 && dictionary.has('CO')) {
    // Removed fields must not be referred to.
    const names = new Set(form.getFields().flatMap((field) => refKey(field.getRef()!)))
    const current = dictionary.getArray('CO', resolve)?.toArray() ?? []

    dictionary.set(
      'CO',
      new lib.PdfArray(current.filter((ref) => ref.type === 'ref' && names.has(refKey(ref)))),
    )
  }

  // Forms of this format would show the old values.
  dictionary.delete('XFA')
  dictionary.delete('NeedAppearances')
  setTabOrder(context, created)
}

function readFieldValue(field: FormField): PdfFieldValue {
  const typed = field as any

  switch (field.type) {
    case 'checkbox':
      return typed.isChecked()
    case 'listbox':
      return typed.getValue()
    case 'signature':
    case 'button':
      return null
    default: {
      const value = typed.getValue()

      return typeof value === 'string' ? value : null
    }
  }
}

/** Widgets are reached in the order of `/Annots` unless a page says otherwise. */
function setTabOrder(context: WriteContext, fields: PdfFormField[]) {
  const { pdf, resolve, lib } = context

  if (!fields.some(({ tabIndex }) => tabIndex !== undefined)) {
    return
  }

  const order = new Map<string, number>()
  const form = pdf.getForm()

  fields.forEach(({ name, tabIndex }) => {
    form
      ?.getField(name)
      ?.getWidgets()
      .forEach((widget) => widget.ref && order.set(refKey(widget.ref), tabIndex ?? Infinity))
  })

  for (const page of pdf.getPages()) {
    const refs = getAnnotationRefs(context, page.dict)

    if (!refs.some((ref) => order.has(refKey(ref)))) {
      continue
    }

    const isWidget = (ref: PdfRef) =>
      (resolve(ref) as PdfDict | null)?.getName('Subtype', resolve)?.value === 'Widget'
    const widgets = refs
      .filter(isWidget)
      .map((ref, index) => ({ ref, index, tabIndex: order.get(refKey(ref)) ?? Infinity }))
      .sort((a, b) => (a.tabIndex === b.tabIndex ? a.index - b.index : a.tabIndex - b.tabIndex))

    page.dict.set(
      'Annots',
      new lib.PdfArray([...widgets.map(({ ref }) => ref), ...refs.filter((ref) => !isWidget(ref))]),
    )
    page.dict.delete('Tabs')
  }
}
