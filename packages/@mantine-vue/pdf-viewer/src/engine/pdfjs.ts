import type * as PdfJs from 'pdfjs-dist'
import { getPageMatrix, normalizeRotation, type PdfMatrix } from '../core/geometry'
import { parseFieldActions } from '../core/form-logic'
import { fromPdfDate } from '../core/io/pdf-date'
import { DEFAULT_ANNOTATION_STYLE } from '../core/scene'
import type { PdfPageText, PdfTextItem } from '../core/search'
import { getSafeUrl, throwIfAborted } from '../core/utils'
import {
  PdfError,
  type PdfAnnotation,
  type PdfAnnotationType,
  type PdfFieldType,
  type PdfFieldValue,
  type PdfLineEnding,
  type PdfOutlineItem,
  type PdfPageInfo,
  type PdfPoint,
  type PdfRect,
} from '../types'
import type {
  PdfEngineWidget,
  PdfPageAnnotations,
  PdfRenderDocument,
  PdfRenderEngine,
  PdfRenderOptions,
} from './types'

type Library = typeof PdfJs

export interface PdfJsEngineOptions {
  /**
   * URL of the worker of `pdfjs-dist`, such as
   * `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`. Without it, documents are
   * read on the main thread, which blocks the page while they are parsed.
   */
  workerSrc?: string | URL

  /** Folder with the character maps for East Asian text, ends with a slash. */
  cMapUrl?: string

  /** Folder with the fonts that documents may use without embedding them, ends with a slash. */
  standardFontDataUrl?: string

  /** Folder with the decoders for JPEG 2000 and JBIG2 images, ends with a slash. */
  wasmUrl?: string

  /** Folder with color profiles, ends with a slash. */
  iccUrl?: string

  /** Loads the library. Use `pdfjs-dist/legacy/build/pdf.mjs` for older browsers. */
  library?: () => Promise<unknown>

  /** Options that are passed to `getDocument` of PDF.js. */
  documentOptions?: Record<string, unknown>
}

let defaults: PdfJsEngineOptions = {}
let warned = false

/** Sets the options for all viewers without an engine of their own. */
export function configurePdfJs(options: PdfJsEngineOptions) {
  defaults = { ...defaults, ...options }
}

async function loadLibrary(options: PdfJsEngineOptions) {
  const library = (await (options.library ?? (() => import('pdfjs-dist')))()) as Library

  if (options.workerSrc) {
    library.GlobalWorkerOptions.workerSrc = String(options.workerSrc)
  } else if (!library.GlobalWorkerOptions.workerSrc && !library.GlobalWorkerOptions.workerPort) {
    const scope = globalThis as { pdfjsWorker?: unknown }

    // Picked up by PDF.js, which then runs the same code without a worker.
    scope.pdfjsWorker ??= await import('pdfjs-dist/build/pdf.worker.min.mjs' as string)

    if (!warned && typeof window !== 'undefined' && !navigator.userAgent.includes('jsdom')) {
      warned = true
      // oxlint-disable-next-line no-console
      console.warn(
        '[@mantine-vue/pdf-viewer] Documents are read on the main thread. Call configurePdfJs({ workerSrc }) to use a worker.',
      )
    }
  }

  return library
}

const toRect = ([x0, y0, x1, y1]: ArrayLike<number> & Iterable<number>): PdfRect => ({
  x: Math.min(x0!, x1!),
  y: Math.min(y0!, y1!),
  width: Math.abs(x1! - x0!),
  height: Math.abs(y1! - y0!),
})

const toColor = (value: ArrayLike<number> | null | undefined): string | null =>
  value && value.length >= 3
    ? `#${[value[0]!, value[1]!, value[2]!].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`
    : null

const toPoints = (values: ArrayLike<number> | null | undefined): PdfPoint[] =>
  Array.from({ length: Math.floor((values?.length ?? 0) / 2) }, (_, index) => ({
    x: values![index * 2]!,
    y: values![index * 2 + 1]!,
  }))

const TYPES: Record<string, PdfAnnotationType> = {
  Highlight: 'highlight',
  Underline: 'underline',
  StrikeOut: 'strikeout',
  Squiggly: 'squiggly',
  Ink: 'ink',
  Square: 'rectangle',
  Circle: 'ellipse',
  Line: 'line',
  PolyLine: 'polyline',
  Polygon: 'polygon',
  Text: 'note',
  FreeText: 'text',
  Stamp: 'stamp',
  Link: 'link',
  Redact: 'redaction',
  FileAttachment: 'attachment',
}

export const LINE_ENDING_NAMES: Record<string, PdfLineEnding> = {
  None: 'none',
  OpenArrow: 'arrow',
  ClosedArrow: 'closedArrow',
  Circle: 'circle',
  Square: 'square',
  Diamond: 'diamond',
  Butt: 'butt',
}

const STATES: Record<string, NonNullable<PdfAnnotation['status']>> = {
  Accepted: 'accepted',
  Rejected: 'rejected',
  Cancelled: 'cancelled',
  Completed: 'completed',
  None: 'none',
}

function convertAnnotation(
  data: any,
  index: number,
  getLink: (data: any) => PdfAnnotation['link'],
): Omit<PdfAnnotation, 'pageId'> {
  const type = TYPES[data.subtype] ?? 'other'
  const paths =
    type === 'ink'
      ? (data.inkLists ?? []).map(toPoints)
      : type === 'line' && data.lineCoordinates
        ? [toPoints(data.lineCoordinates)]
        : data.vertices
          ? [toPoints(data.vertices)]
          : undefined
  const quads = data.quadPoints ? toPoints(data.quadPoints) : []
  const rects = Array.from({ length: Math.floor(quads.length / 4) }, (_, position) => {
    const corners = quads.slice(position * 4, position * 4 + 4)
    const xs = corners.map(({ x }) => x)
    const ys = corners.map(({ y }) => y)

    return toRect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)])
  })
  const text = data.contentsObj?.str || (type === 'text' ? data.textContent?.join('\n') : '')
  const font = data.defaultAppearanceData

  return {
    id: data.id,
    type,
    rect: toRect(data.rect),
    ...(paths?.length ? { paths } : undefined),
    ...(rects.length > 0 && type !== 'link' ? { rects } : undefined),
    style: {
      ...DEFAULT_ANNOTATION_STYLE,
      color:
        (type === 'text' ? toColor(font?.fontColor) : toColor(data.color)) ??
        (type === 'highlight' ? '#ffff00' : '#000000'),
      fill: type === 'text' ? toColor(data.color) : null,
      opacity: data.opacity ?? 1,
      strokeWidth: data.borderStyle?.width ?? 1,
      dash: data.borderStyle?.style === 2 ? [...data.borderStyle.dashArray] : null,
      lineEndings: [
        LINE_ENDING_NAMES[data.lineEndings?.[0]] ?? 'none',
        LINE_ENDING_NAMES[data.lineEndings?.[1]] ?? 'none',
      ],
      fontSize: font?.fontSize || 12,
    },
    ...(text ? { text } : undefined),
    ...(data.overlaidText ? { markedText: data.overlaidText.trim() } : undefined),
    ...(type === 'link' ? { link: getLink(data) } : undefined),
    ...(data.file?.filename ? { fileName: data.file.filename } : undefined),
    ...(data.titleObj?.str ? { author: data.titleObj.str } : undefined),
    createdAt: fromPdfDate(data.creationDate),
    modifiedAt: fromPdfDate(data.modificationDate) ?? fromPdfDate(data.creationDate),
    locked: (data.annotationFlags & 128) !== 0 || undefined,
    hidden: (data.annotationFlags & 2) !== 0 || undefined,
    printable: (data.annotationFlags & 4) !== 0,
    origin: { ref: data.id, index },
    hasAppearance: !!data.hasAppearance,
  }
}

function convertField(data: any, index: number): PdfEngineWidget {
  // A map since version 6.
  const actions = parseFieldActions(
    data.actions instanceof Map ? Object.fromEntries(data.actions) : (data.actions ?? {}),
  )
  const type: PdfFieldType =
    data.fieldType === 'Sig'
      ? 'signature'
      : data.fieldType === 'Ch'
        ? data.combo
          ? 'dropdown'
          : 'listbox'
        : data.fieldType === 'Btn'
          ? data.checkBox
            ? 'checkbox'
            : data.radioButton
              ? 'radio'
              : 'button'
          : (actions.type ?? 'text')
  const convertValue = (value: unknown): PdfFieldValue => {
    if (type === 'checkbox') {
      return value === data.exportValue
    }

    if (type === 'radio') {
      return typeof value === 'string' && value !== 'Off' ? value : null
    }

    if (type === 'listbox') {
      return (Array.isArray(value) ? value : value ? [value] : []) as string[]
    }

    const single = Array.isArray(value) ? value[0] : value

    return typeof single === 'string' ? single : null
  }
  const { type: _type, ...settings } = actions

  return {
    ref: data.id,
    index,
    rect: toRect(data.rect),
    exportValue: data.checkBox ? data.exportValue : data.radioButton ? data.buttonValue : undefined,
    value: convertValue(data.fieldValue),
    rotation: normalizeRotation(data.rotation ?? 0),
    field: {
      name: data.fieldName,
      type,
      ...(data.alternativeText ? { label: data.alternativeText } : undefined),
      defaultValue: convertValue(data.defaultFieldValue),
      required: !!data.required,
      readOnly: !!data.readOnly,
      hidden: !!data.hidden,
      multiline: !!data.multiLine,
      password: !!data.password,
      maxLength: data.maxLen || undefined,
      comb: !!data.comb,
      multiple: !!data.multiSelect,
      editable: type === 'dropdown' && (data.fieldFlags & (1 << 18)) !== 0,
      ...(data.options
        ? {
            options: data.options.map((option: any) => ({
              value: option.exportValue,
              label: option.displayValue,
            })),
          }
        : undefined),
      style: {
        fontSize: data.defaultAppearanceData?.fontSize ?? 0,
        color: toColor(data.defaultAppearanceData?.fontColor) ?? '#000000',
        background: toColor(data.backgroundColor),
        borderColor: toColor(data.borderColor),
        borderWidth: data.borderColor ? (data.borderStyle?.width ?? 1) : 0,
        align: (['left', 'center', 'right'] as const)[data.textAlignment ?? 0] ?? 'left',
      },
      ...settings,
      origin: { name: data.fieldName },
    },
  }
}

/** Renders documents with PDF.js. */
export function createPdfJsEngine(engineOptions: PdfJsEngineOptions = {}): PdfRenderEngine {
  return {
    async open(source, { onProgress, onPassword, signal } = {}) {
      const options = { ...defaults, ...engineOptions }
      const library = await loadLibrary(options)

      throwIfAborted(signal)

      let password = source.password
      let passwordError: PdfError | null = null
      let fail: (error: Error) => void = () => {}
      const failure = new Promise<never>((_, reject) => {
        fail = reject
      })

      // Handled below, or not of interest anymore.
      failure.catch(() => {})

      const task = library.getDocument({
        ...(source.data
          ? { data: source.data }
          : {
              url: source.url,
              httpHeaders: source.headers,
              withCredentials: source.withCredentials,
            }),
        password,
        cMapUrl: options.cMapUrl,
        standardFontDataUrl: options.standardFontDataUrl,
        wasmUrl: options.wasmUrl,
        iccUrl: options.iccUrl,
        // Forms of the XFA format are programs of their own.
        enableXfa: false,
        disableWorkerRendering: true,
        verbosity: library.VerbosityLevel.ERRORS,
        ...options.documentOptions,
      })
      const abort = () => void task.destroy()

      signal?.addEventListener('abort', abort, { once: true })
      task.onProgress = ({ loaded, total }: { loaded: number; total: number }) =>
        onProgress?.({ loaded, total: total > 0 ? total : null })
      task.onPassword = async (update: (value: string) => void, reason: number) => {
        const incorrect = reason === library.PasswordResponses.INCORRECT_PASSWORD
        const answer = await onPassword?.(incorrect ? 'incorrect' : 'required')

        if (answer === null || answer === undefined) {
          passwordError = new PdfError(
            incorrect ? 'password-incorrect' : 'password-required',
            incorrect ? 'The password is not correct.' : 'The document needs a password.',
          )
          void task.destroy()
          fail(passwordError)
        } else {
          password = answer
          update(answer)
        }
      }

      try {
        const document = await Promise.race([task.promise, failure])

        throwIfAborted(signal)

        return createDocument(library, document, () => password)
      } catch (error) {
        throwIfAborted(signal)
        throw passwordError ?? toPdfError(error, library)
      } finally {
        signal?.removeEventListener('abort', abort)
      }
    },
  }
}

function toPdfError(error: unknown, library: Library) {
  if (error instanceof PdfError) {
    return error
  }

  if (error instanceof library.InvalidPDFException) {
    return new PdfError('invalid', 'The file is not a valid PDF document.', { cause: error })
  }

  if (error instanceof library.PasswordException) {
    return new PdfError('password-required', 'The document needs a password.', { cause: error })
  }

  if (error instanceof library.ResponseException) {
    return new PdfError(
      error.missing ? 'not-found' : 'network',
      error.missing ? 'The document was not found.' : 'The document could not be loaded.',
      { cause: error },
    )
  }

  const message = (error as Error | undefined)?.message ?? ''

  return /fetch|network|load failed/i.test(message)
    ? new PdfError('network', 'The document could not be loaded.', { cause: error })
    : new PdfError('failed', message || 'The document could not be opened.', { cause: error })
}

function createDocument(
  library: Library,
  document: PdfJs.PDFDocumentProxy,
  getPassword: () => string | undefined,
): PdfRenderDocument {
  const texts = new Map<number, Promise<PdfPageText>>()
  const contents = new Map<number, Promise<any>>()
  const annotationData = new Map<number, Promise<any[]>>()
  const attachmentIds = new Map<string, string>()
  let hidden: ReadonlySet<string> = new Set()

  type LayerConfig = ReturnType<PdfJs.PDFDocumentProxy['getOptionalContentConfig']>

  /** Which layers are visible, since documents may show others on paper than on the screen. */
  const layers = new Map<'display' | 'print', LayerConfig>()

  const getPage = (pageIndex: number) => document.getPage(pageIndex + 1)
  const getLayerConfig = (intent: 'display' | 'print' = 'display') => {
    const config = layers.get(intent) ?? document.getOptionalContentConfig({ intent })

    layers.set(intent, config)

    return config
  }

  const cached = <T>(cache: Map<number, Promise<T>>, key: number, load: () => Promise<T>) => {
    const current = cache.get(key)

    if (current) {
      return current
    }

    const promise = load()

    cache.set(key, promise)
    // A page that could not be read is tried again.
    promise.catch(() => cache.delete(key))

    return promise
  }

  const getContent = (pageIndex: number) =>
    cached(contents, pageIndex, async () =>
      (await getPage(pageIndex)).getTextContent({
        includeMarkedContent: true,
        disableNormalization: true,
      }),
    )
  const getData = (pageIndex: number) =>
    cached(annotationData, pageIndex, async () => (await getPage(pageIndex)).getAnnotations())

  /** Tells the worker which annotations to leave out. It reads them when a rendering starts. */
  function setHidden(ids: ReadonlySet<string> | undefined) {
    hidden.forEach((id) => document.annotationStorage.remove(id))
    hidden = new Set(ids)
    hidden.forEach((id) => document.annotationStorage.setValue(id, { noView: true }))
  }

  async function getTarget(destination: unknown) {
    const explicit =
      typeof destination === 'string' ? await document.getDestination(destination) : destination

    if (!Array.isArray(explicit) || explicit.length === 0) {
      return null
    }

    const [reference, mode, ...values] = explicit
    const pageIndex =
      typeof reference === 'number' ? reference : await document.getPageIndex(reference)
    const kind = mode?.name
    const numberAt = (index: number) =>
      typeof values[index] === 'number' ? (values[index] as number) : undefined

    return {
      pageIndex,
      ...(kind === 'XYZ' ? { left: numberAt(0), top: numberAt(1) } : undefined),
      ...(kind === 'FitH' || kind === 'FitBH' ? { top: numberAt(0) } : undefined),
      ...(kind === 'FitR' ? { left: numberAt(0), top: numberAt(3) } : undefined),
    }
  }

  async function renderPage(
    {
      pageIndex,
      canvas,
      box,
      rotation,
      scale,
      tile,
      hiddenAnnotations,
      annotations = true,
      background,
      intent = 'display',
    }: PdfRenderOptions,
    extra: Record<string, unknown> = {},
  ) {
    const page = await getPage(pageIndex)
    const viewport = page.getViewport({ scale, rotation })
    // The library places the box of the file. Another box and tiles are moved into place.
    const target = getPageMatrix(box, rotation, scale)
    const x = target[4] - viewport.transform[4]! - (tile?.x ?? 0)
    const y = target[5] - viewport.transform[5]! - (tile?.y ?? 0)

    const isTurned = rotation % 180 !== 0

    canvas.width = tile?.width ?? Math.ceil((isTurned ? box.height : box.width) * scale)
    canvas.height = tile?.height ?? Math.ceil((isTurned ? box.width : box.height) * scale)
    setHidden(hiddenAnnotations)

    return page.render({
      canvas,
      viewport,
      transform: x === 0 && y === 0 ? undefined : [1, 0, 0, 1, x, y],
      background: background ?? '#ffffff',
      intent,
      annotationMode: !annotations
        ? library.AnnotationMode.DISABLE
        : hidden.size > 0
          ? library.AnnotationMode.ENABLE_STORAGE
          : library.AnnotationMode.ENABLE,
      optionalContentConfigPromise: getLayerConfig(intent),
      ...extra,
    })
  }

  return {
    pageCount: document.numPages,
    fingerprint: document.fingerprints.filter(Boolean).join('-'),
    getPassword,

    async getPageInfo(pageIndex): Promise<PdfPageInfo> {
      const page = await getPage(pageIndex)

      return {
        box: toRect(page.view),
        rotation: normalizeRotation(page.rotate),
        loaded: true,
      }
    },

    render(options) {
      let task: PdfJs.RenderTask | null = null
      let cancelled = false

      const run = async () => {
        const next = await renderPage(options)

        if (cancelled) {
          next.cancel()
        }

        task = next
        await next.promise
      }

      return {
        promise: run(),
        cancel() {
          cancelled = true
          task?.cancel()
        },
      }
    },

    renderTextLayer({ pageIndex, container }) {
      const elements: HTMLElement[] = []
      let layer: PdfJs.TextLayer | null = null
      let cancelled = false

      const run = async () => {
        const [page, content] = await Promise.all([getPage(pageIndex), getContent(pageIndex)])

        if (cancelled) {
          return
        }

        // PDF.js sets its own dimensions for an uncropped page. Keep the
        // viewer's dimensions so percentage offsets use the displayed page.
        const { width, height } = container.style
        layer = new library.TextLayer({
          textContentSource: content,
          container,
          viewport: page.getViewport({ scale: 1 }),
        } as ConstructorParameters<Library['TextLayer']>[0])
        container.style.width = width
        container.style.height = height
        await layer.render()
        elements.push(...layer.textDivs)
      }

      return {
        promise: run(),
        elements,
        cancel() {
          cancelled = true
          layer?.cancel()
        },
      }
    },

    getText: (pageIndex) =>
      cached(texts, pageIndex, async () => {
        const content = await getContent(pageIndex)
        const items: PdfTextItem[] = []
        const parts: string[] = []
        let length = 0

        for (const item of content.items) {
          if (typeof item.str !== 'string') {
            continue
          }

          items.push({
            text: item.str,
            start: length,
            transform: item.transform as PdfMatrix,
            width: item.width,
            height: item.height,
            rtl: item.dir === 'rtl',
          })
          parts.push(item.hasEOL ? `${item.str}\n` : item.str)
          length += parts.at(-1)!.length
        }

        return { text: parts.join(''), items }
      }),

    async getAnnotations(pageIndex): Promise<PdfPageAnnotations> {
      const data = await getData(pageIndex)
      const getLink = (item: any): PdfAnnotation['link'] => {
        const url = getSafeUrl(item.url ?? item.unsafeUrl)

        if (url) {
          return { type: 'url', url }
        }

        if (item.dest) {
          return {
            type: 'named',
            name: typeof item.dest === 'string' ? item.dest : JSON.stringify(item.dest),
          }
        }

        return item.action ? { type: 'named', name: `action:${item.action}` } : undefined
      }
      const annotations = data.flatMap((item, index) =>
        item.subtype === 'Widget' || item.subtype === 'Popup' || item.inReplyTo
          ? []
          : [convertAnnotation(item, index, getLink)],
      )
      const byRef = new Map(annotations.map((annotation) => [annotation.id, annotation]))
      const parents = new Map(data.map((item) => [item.id, item.inReplyTo]))
      const getRoot = (ref: string) => {
        let current: string | undefined = ref

        // Replies to replies belong to the same thread. Files may contain circles.
        for (let depth = 0; current && depth < 50; depth += 1) {
          if (byRef.has(current)) {
            return byRef.get(current)
          }

          current = parents.get(current)
        }

        return undefined
      }

      data
        .filter((item) => item.inReplyTo)
        .forEach((item) => {
          const parent = getRoot(item.inReplyTo)

          if (!parent) {
            return
          }

          if (item.stateModel === 'Review' && item.state) {
            parent.status = STATES[item.state] ?? parent.status
          } else if (item.contentsObj?.str) {
            parent.replies = [
              ...(parent.replies ?? []),
              {
                id: item.id,
                text: item.contentsObj.str,
                author: item.titleObj?.str ?? '',
                createdAt:
                  fromPdfDate(item.creationDate) ??
                  fromPdfDate(item.modificationDate) ??
                  new Date(0).toISOString(),
              },
            ]
          }
        })

      return {
        annotations,
        fields: data.flatMap((item, index) =>
          item.subtype === 'Widget' && item.fieldName ? [convertField(item, index)] : [],
        ),
      }
    },

    async renderAnnotation(pageIndex, ref, scale) {
      const data = (await getData(pageIndex)).find(({ id }) => id === ref)

      if (!data) {
        return null
      }

      const page = await getPage(pageIndex)
      const box = toRect(data.rect)
      const canvas = window.document.createElement('canvas')

      canvas.width = Math.max(1, Math.ceil(box.width * scale))
      canvas.height = Math.max(1, Math.ceil(box.height * scale))

      const { fnArray, argsArray } = await page.getOperatorList({ intent: 'display' })
      const start = fnArray.findIndex(
        (fn, index) => fn === library.OPS.beginAnnotation && argsArray[index]?.[0] === ref,
      )
      const length = fnArray.slice(start).indexOf(library.OPS.endAnnotation)

      if (start === -1 || length === -1) {
        return null
      }

      const task = await renderPage(
        { pageIndex, canvas, box, rotation: 0, scale, background: 'rgba(0, 0, 0, 0)' },
        { operationsFilter: (index: number) => index >= start && index <= start + length },
      )

      await task.promise

      return canvas.toDataURL('image/png')
    },

    async getFieldPages() {
      const fields = await document.getFieldObjects()
      const pages = new Set(
        [...(fields?.values() ?? [])].flat().map((item) => (item as { page: number }).page),
      )

      return [...pages].filter((page) => page >= 0).sort((a, b) => a - b)
    },

    async getOutline(getPageId) {
      const convert = async (item: any, path: string): Promise<PdfOutlineItem> => {
        const target = item.dest ? await getTarget(item.dest).catch(() => null) : null
        const url = getSafeUrl(item.url ?? item.unsafeUrl)

        return {
          id: path,
          title: item.title || '—',
          ...(target ? { pageId: getPageId(target.pageIndex), top: target.top } : undefined),
          ...(url ? { url } : undefined),
          ...(item.bold ? { bold: true } : undefined),
          ...(item.italic ? { italic: true } : undefined),
          ...(item.color && [...item.color].some((part) => part > 0)
            ? { color: toColor(item.color)! }
            : undefined),
          expanded: (item.count ?? 0) > 0,
          children: await Promise.all(
            (item.items ?? []).map((child: any, index: number) =>
              convert(child, `${path}.${index}`),
            ),
          ),
        }
      }

      return Promise.all(
        ((await document.getOutline()) ?? []).map((item, i) => convert(item, `o${i}`)),
      )
    },

    getDestination: (name) => {
      let destination: unknown = name

      if (name.startsWith('[')) {
        try {
          destination = JSON.parse(name)
        } catch {
          return Promise.resolve(null)
        }
      }

      return getTarget(destination).catch(() => null)
    },

    async getMetadata() {
      const { info, contentLength } = (await document.getMetadata()) as {
        info: Record<string, any>
        contentLength?: number | null
      }
      const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

      return {
        title: text(info.Title),
        author: text(info.Author),
        subject: text(info.Subject),
        keywords: text(info.Keywords)
          ?.split(/[,;]/)
          .map((word) => word.trim())
          .filter(Boolean),
        creator: text(info.Creator),
        producer: text(info.Producer),
        createdAt: fromPdfDate(info.CreationDate),
        modifiedAt: fromPdfDate(info.ModDate),
        language: text(info.Language),
        version: text(info.PDFFormatVersion),
        fileSize:
          contentLength ??
          (await document.getDownloadInfo().then(({ length }) => length)) ??
          undefined,
      }
    },

    getPageLabels: () => document.getPageLabels(),

    async getPermissions() {
      const flags = await document.getPermissions()

      if (!flags) {
        return null
      }

      const { PermissionFlag } = library
      const has = (flag: number) => flags.has(flag)

      return {
        print: has(PermissionFlag.PRINT),
        copy: has(PermissionFlag.COPY),
        modify: has(PermissionFlag.MODIFY_CONTENTS),
        annotate: has(PermissionFlag.MODIFY_ANNOTATIONS),
        fillForms: has(PermissionFlag.FILL_INTERACTIVE_FORMS),
        assemble: has(PermissionFlag.ASSEMBLE),
      }
    },

    async getAttachments() {
      const attachments = await document.getAttachments()

      return [...(attachments ?? [])].map(([id, item]) => {
        const { filename, description, content, size } = item as unknown as {
          filename: string
          description?: string
          content?: Uint8Array
          size?: number
        }

        attachmentIds.set(filename, id)

        return {
          name: filename,
          ...(description ? { description } : undefined),
          size: size ?? content?.length,
        }
      })
    },

    async getAttachmentContent(name) {
      const content = await document.getAttachmentContent(attachmentIds.get(name) ?? name)

      return ((content as { content?: Uint8Array } | null)?.content ??
        (content as Uint8Array | null) ??
        null) as Uint8Array | null
    },

    async getLayers() {
      const config = await getLayerConfig()
      const groups = [
        ...(config as unknown as Iterable<[string, { name: string; visible: boolean }]>),
      ]

      return groups.map(([id, { name, visible }]) => ({ id, name, visible }))
    },

    async setLayerVisible(id, visible) {
      const configs = await Promise.all([getLayerConfig('display'), getLayerConfig('print')])

      configs.forEach((config) => config.setVisibility(id, visible))
    },

    getData: () => document.getData(),

    async cleanup() {
      // Fails while a page is rendered, and is tried again later.
      await document.cleanup(true).catch(() => {})
    },

    async destroy() {
      texts.clear()
      contents.clear()
      annotationData.clear()
      await document.loadingTask.destroy()
    },
  }
}
