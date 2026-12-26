import type { PdfArray, PdfDict, PdfObject, PdfRef, PDFPage } from '@libpdf/core'
import {
  getCenter,
  getRotatedBounds,
  getRotationMatrix,
  multiply,
  type PdfMatrix,
} from '../../core/geometry'
import { keepsAppearance } from '../../core/annotations'
import { toPdfDate } from '../../core/io/pdf-date'
import { getAnnotationShapes } from '../../core/scene'
import { getSafeUrl } from '../../core/utils'
import type {
  PdfAnnotation,
  PdfAnnotationStyle,
  PdfAnnotationType,
  PdfComment,
  PdfLineEnding,
  PdfMeasurementKind,
  PdfRect,
  PdfReviewStatus,
} from '../../types'
import { createForm } from './appearance'
import { readNumbers, readRect, readText, refKey, type WriteContext } from './context'

/** Entry with the values that PDF has no place for. */
export const PRIVATE_KEY = 'MantineVue'

const SUBTYPES: Partial<Record<PdfAnnotationType, string>> = {
  highlight: 'Highlight',
  underline: 'Underline',
  strikeout: 'StrikeOut',
  squiggly: 'Squiggly',
  ink: 'Ink',
  rectangle: 'Square',
  ellipse: 'Circle',
  line: 'Line',
  polyline: 'PolyLine',
  polygon: 'Polygon',
  note: 'Text',
  text: 'FreeText',
  stamp: 'Stamp',
  image: 'Stamp',
  signature: 'Stamp',
  link: 'Link',
  redaction: 'Redact',
}

const ENDINGS: Record<PdfLineEnding, string> = {
  none: 'None',
  arrow: 'OpenArrow',
  closedArrow: 'ClosedArrow',
  circle: 'Circle',
  square: 'Square',
  diamond: 'Diamond',
  butt: 'Butt',
}

const STATUSES: Record<PdfReviewStatus, string> = {
  none: 'None',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  completed: 'Completed',
}

const FLAG_HIDDEN = 2
const FLAG_PRINT = 4
const FLAG_LOCKED = 128

/** Entries of `/Annots` as objects of their own. */
export function getAnnotationRefs(context: WriteContext, page: PdfDict): PdfRef[] {
  const { lib, pdf, resolve } = context
  const annotations = page.getArray('Annots', resolve)
  const refs: PdfRef[] = []

  for (let index = 0; annotations && index < annotations.length; index += 1) {
    const item = annotations.at(index)

    if (item instanceof lib.PdfRef) {
      refs.push(item)
    } else if (item instanceof lib.PdfDict) {
      const ref = pdf.register(item)

      annotations.set(index, ref)
      refs.push(ref)
    }
  }

  return refs
}

export function addToPage(context: WriteContext, page: PDFPage, ref: PdfRef) {
  const annotations = page.dict.getArray('Annots', context.resolve)

  if (annotations) {
    annotations.push(ref)
  } else {
    page.dict.set('Annots', new context.lib.PdfArray([ref]))
  }
}

/** Removes annotations with their popups and, unless told otherwise, their replies. */
export function removeAnnotations(
  context: WriteContext,
  page: PdfDict,
  targets: Iterable<PdfRef>,
  { repliesOnly = false } = {},
) {
  const { resolve } = context
  const roots = new Set([...targets].map(refKey))
  const removed = new Set(repliesOnly ? [] : roots)
  const refs = getAnnotationRefs(context, page)
  let size = -1

  while (size !== removed.size) {
    size = removed.size

    for (const ref of refs) {
      const item = resolve(ref) as PdfDict | null
      const parent = item?.getRef('IRT') ?? item?.getRef('Parent')

      if (
        parent &&
        item?.getName('Subtype')?.value !== 'Widget' &&
        (removed.has(refKey(parent)) ||
          (repliesOnly && item?.has('IRT') && roots.has(refKey(parent))))
      ) {
        removed.add(refKey(ref))
      }
    }
  }

  const annotations = page.getArray('Annots', resolve)

  for (let index = (annotations?.length ?? 0) - 1; index >= 0; index -= 1) {
    const item = annotations!.at(index)

    if (item?.type === 'ref' && removed.has(refKey(item))) {
      annotations!.remove(index)
    }
  }
}

function getPrivateData(annotation: PdfAnnotation) {
  const { type, rotation, rect, measurement, data, markedText, authorId, replies, style } =
    annotation

  return JSON.stringify({
    type,
    ...(rotation ? { rotation, rect } : undefined),
    ...(measurement ? { measurement } : undefined),
    ...(data ? { data } : undefined),
    ...(markedText ? { markedText } : undefined),
    ...(authorId ? { authorId } : undefined),
    ...(type === 'text'
      ? { font: { family: style.fontFamily, bold: style.bold, italic: style.italic } }
      : undefined),
    ...(replies?.some((reply) => reply.authorId || reply.mentions?.length)
      ? {
          // In the order in which they are written.
          replies: replies.map(({ authorId: by, mentions }) => ({ authorId: by, mentions })),
        }
      : undefined),
  })
}

const FONT_NAMES = { sans: 'Helv', serif: 'TiRo', mono: 'Cour' } as const
const ALIGNMENTS = { left: 0, center: 1, right: 2 } as const

/** Writes the entries that are specific to the type of an annotation. */
function setTypeEntries(
  context: WriteContext,
  target: PdfDict,
  annotation: PdfAnnotation,
  getPageRef: (pageId: string) => PdfRef | undefined,
) {
  const { lib, name, number, numbers, points, color, text, dict } = context
  const { type, style, paths = [], rects, rect } = annotation
  const set = (key: string, value: PdfObject | null) =>
    value ? target.set(key, value) : target.delete(key)
  const border = () => {
    set(
      'BS',
      dict({
        W: number(style.strokeWidth),
        S: name(style.dash ? 'D' : 'S'),
        D: style.dash ? numbers(style.dash) : null,
      }),
    )
    target.delete('Border')
  }
  const quads = (areas: PdfRect[]) =>
    numbers(
      areas.flatMap(({ x, y, width, height }) => [
        x,
        y + height,
        x + width,
        y + height,
        x,
        y,
        x + width,
        y,
      ]),
    )

  set('C', color(style.color))

  switch (type) {
    case 'highlight':
    case 'underline':
    case 'strikeout':
    case 'squiggly':
      set('QuadPoints', quads(rects ?? [rect]))
      break
    case 'redaction':
      set('QuadPoints', quads(rects ?? [rect]))
      set('IC', color(style.fill ?? '#000000'))
      set('OverlayText', annotation.overlayText ? text(annotation.overlayText) : null)
      break
    case 'ink':
      set('InkList', new lib.PdfArray(paths.map(points)))
      border()
      break
    case 'rectangle':
    case 'ellipse':
      set('IC', style.fill ? color(style.fill) : null)
      set('BE', style.cloudy ? dict({ S: name('C'), I: number(1) }) : null)
      target.delete('RD')
      border()
      break
    case 'line':
    case 'polyline':
    case 'polygon':
      set(type === 'line' ? 'L' : 'Vertices', points(paths[0] ?? []))
      set('IC', style.fill ? color(style.fill) : null)

      if (type === 'polygon') {
        set('BE', style.cloudy ? dict({ S: name('C'), I: number(1) }) : null)
      } else {
        set('LE', new lib.PdfArray(style.lineEndings.map((ending) => name(ENDINGS[ending]))))
        // Offsets of leader lines are not supported and would move the line.
        ;['LL', 'LLE', 'LLO', 'CO'].forEach((key) => target.delete(key))
      }

      border()

      if (annotation.measurement) {
        const { kind, scale } = annotation.measurement
        const format = (unit: string, factor: number) =>
          new lib.PdfArray([
            dict({ U: text(unit), C: number(factor), D: number(10 ** scale.precision) }),
          ])

        set(
          'IT',
          name(
            { distance: 'LineDimension', perimeter: 'PolyLineDimension', area: 'PolygonDimension' }[
              kind
            ],
          ),
        )
        set(
          'Measure',
          dict({
            Type: name('Measure'),
            Subtype: name('RL'),
            R: text(`1 pt = ${scale.factor} ${scale.unit}`),
            X: format(scale.unit, scale.factor),
            D: format(scale.unit, 1),
            A: format(`sq ${scale.unit}`, 1),
          }),
        )
      }
      break
    case 'note':
      if (!target.has('Name')) {
        set('Name', name('Comment'))
      }
      break
    case 'text': {
      const parts = context.lib.PdfArray

      // The color of a text box is its background. The text has its color in `DA`.
      set('C', style.fill ? color(style.fill) : new parts([]))
      set(
        'DA',
        text(
          `/${FONT_NAMES[style.fontFamily]} ${style.fontSize} Tf ${context
            .color(style.color)
            .toArray()
            .map((value) => (value as { value: number }).value)
            .join(' ')} rg`,
        ),
      )
      set('Q', number(ALIGNMENTS[style.align]))
      // Formatted text would replace the new one in other viewers.
      ;['RC', 'DS', 'CL', 'RD'].forEach((key) => target.delete(key))
      set('BS', dict({ W: number(0) }))
      break
    }
    case 'stamp':
    case 'image':
    case 'signature':
      if (!target.has('Name')) {
        set('Name', name('Draft'))
      }
      break
    case 'link': {
      const { link } = annotation

      set('Border', numbers([0, 0, 0]))
      target.delete('BS')
      target.delete('C')

      if (link?.type === 'url' && getSafeUrl(link.url)) {
        target.delete('Dest')
        set(
          'A',
          dict({
            S: name('URI'),
            URI: lib.PdfString.fromBytes(new TextEncoder().encode(getSafeUrl(link.url)!)),
          }),
        )
      } else if (link?.type === 'page' && getPageRef(link.pageId)) {
        target.delete('A')
        set('Dest', new lib.PdfArray([getPageRef(link.pageId)!, name('Fit')]))
      }
      break
    }
    default:
      break
  }
}

/** Adds an annotation to a page, or updates the one of the file. */
export async function writeAnnotation(
  context: WriteContext,
  page: PDFPage,
  annotation: PdfAnnotation,
  existing: PdfRef | null,
  getPageRef: (pageId: string) => PdfRef | undefined,
) {
  const { pdf, dict, name, number, text, rect, resolve, numbers } = context
  const { type, rotation = 0, style } = annotation
  const current = existing ? (resolve(existing) as PdfDict | null) : null
  const target = current ?? dict({ Type: name('Annot'), Subtype: name(SUBTYPES[type] ?? 'Text') })
  const ref = current ? existing! : pdf.register(target)
  const previous = readPrivate(context, target)
  const keepAppearance = keepsAppearance(annotation) || type === 'other' || type === 'attachment'
  const bounds = getRotatedBounds(annotation.rect, rotation)

  if (!keepAppearance) {
    setTypeEntries(context, target, annotation, getPageRef)
  }

  target.set('P', page.ref)
  target.set('Rect', rect(bounds))
  target.set(
    'F',
    number(
      (((target.getNumber('F')?.value ?? 0) & ~(FLAG_HIDDEN | FLAG_PRINT | FLAG_LOCKED)) |
        (annotation.printable === false ? 0 : FLAG_PRINT) |
        (annotation.hidden ? FLAG_HIDDEN : 0) |
        (annotation.locked ? FLAG_LOCKED : 0)) >>>
        0,
    ),
  )
  target.set('M', text(toPdfDate(annotation.modifiedAt)))
  target.set(PRIVATE_KEY, text(getPrivateData(annotation)))

  if (type !== 'link') {
    target.set('CA', number(style.opacity))
    target.set('CreationDate', text(toPdfDate(annotation.createdAt)))
  }

  if (!target.has('NM')) {
    target.set('NM', text(annotation.id))
  }

  if (annotation.author) {
    target.set('T', text(annotation.author))
  }

  if (annotation.text) {
    target.set('Contents', text(annotation.text))
  } else {
    target.delete('Contents')
  }

  if (keepAppearance) {
    const turn = rotation - (previous.rotation ?? 0)

    if (turn !== 0) {
      rotateAppearance(context, target, turn)
    }
  } else if (type === 'link') {
    target.delete('AP')
  } else {
    const shapes = getAnnotationShapes(annotation)
    const matrix = rotation ? getRotationMatrix(getCenter(annotation.rect), rotation) : undefined

    target.set('AP', dict({ N: await createForm(context, shapes, annotation.rect, { matrix }) }))
    target.delete('AS')
  }

  if (!current) {
    addToPage(context, page, ref)
  }

  if (current) {
    removeAnnotations(context, page.dict, [ref], { repliesOnly: true })
  }

  const reply = (
    entries: Record<string, PdfObject | null>,
    date: string | undefined,
    by?: string,
  ) => {
    addToPage(
      context,
      page,
      pdf.register(
        dict({
          Type: name('Annot'),
          Subtype: name('Text'),
          Rect: numbers([
            bounds.x,
            bounds.y + bounds.height - 20,
            bounds.x + 20,
            bounds.y + bounds.height,
          ]),
          P: page.ref,
          IRT: ref,
          RT: name('R'),
          M: text(toPdfDate(date)),
          CreationDate: text(toPdfDate(date)),
          T: by ? text(by) : null,
          ...entries,
        }),
      ),
    )
  }

  annotation.replies?.forEach((item) =>
    reply(
      { F: number(28), NM: text(item.id), Contents: text(item.text) },
      item.createdAt,
      item.author,
    ),
  )

  if (annotation.status && annotation.status !== 'none') {
    reply(
      {
        F: number(30),
        StateModel: text('Review'),
        State: text(STATUSES[annotation.status]),
        Contents: text(STATUSES[annotation.status]),
      },
      annotation.modifiedAt,
      annotation.author,
    )
  }
}

function rotateAppearance(context: WriteContext, target: PdfDict, degrees: number) {
  const { pdf, lib, resolve, numbers, dict } = context
  const form = target.getDict('AP', resolve)?.get('N', resolve)

  if (!(form instanceof lib.PdfStream)) {
    return
  }

  const values = readNumbers(form, 'Matrix', resolve)
  const matrix = (values.length === 6 ? values : [1, 0, 0, 1, 0, 0]) as PdfMatrix
  const copy = new lib.PdfStream([...form], form.data)

  copy.set('Matrix', numbers(multiply(getRotationMatrix({ x: 0, y: 0 }, degrees), matrix)))
  // The stream may be used by other annotations.
  target.set('AP', dict({ N: pdf.register(copy) }))
}

/* Reading */

interface PrivateData {
  type?: PdfAnnotationType
  rotation?: number
  rect?: PdfRect
  measurement?: PdfAnnotation['measurement']
  data?: Record<string, unknown>
  markedText?: string
  authorId?: string
  font?: { family: PdfAnnotationStyle['fontFamily']; bold: boolean; italic: boolean }
  replies?: Pick<PdfComment, 'authorId' | 'mentions'>[]
}

const isObject = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)
const KINDS: PdfMeasurementKind[] = ['distance', 'perimeter', 'area']

/** Reads the own values. They come from an untrusted file, so nothing is taken over unchecked. */
export function readPrivate(context: Pick<WriteContext, 'resolve'>, target: PdfDict): PrivateData {
  const source = readText(target, PRIVATE_KEY, context.resolve)
  let value: unknown

  try {
    value = JSON.parse(source ?? '')
  } catch {
    return {}
  }

  if (!isObject(value)) {
    return {}
  }

  const { type, rotation, rect, measurement, data, markedText, authorId, font, replies } = value

  return {
    ...(typeof type === 'string' && type in SUBTYPES
      ? { type: type as PdfAnnotationType }
      : undefined),
    ...(isNumber(rotation) &&
    isObject(rect) &&
    [rect.x, rect.y, rect.width, rect.height].every(isNumber)
      ? { rotation, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } }
      : undefined),
    ...(isObject(measurement) &&
    KINDS.includes(measurement.kind) &&
    isObject(measurement.scale) &&
    isNumber(measurement.scale.factor) &&
    isNumber(measurement.scale.precision)
      ? {
          measurement: {
            kind: measurement.kind,
            scale: {
              factor: measurement.scale.factor,
              precision: Math.max(0, Math.min(8, Math.round(measurement.scale.precision))),
              unit: String(measurement.scale.unit ?? '').slice(0, 20),
            },
          },
        }
      : undefined),
    ...(isObject(data) ? { data } : undefined),
    ...(typeof markedText === 'string' ? { markedText } : undefined),
    ...(typeof authorId === 'string' ? { authorId } : undefined),
    ...(isObject(font) && ['sans', 'serif', 'mono'].includes(font.family)
      ? { font: { family: font.family, bold: !!font.bold, italic: !!font.italic } }
      : undefined),
    ...(Array.isArray(replies)
      ? {
          replies: replies.map((reply) => ({
            ...(typeof reply?.authorId === 'string' ? { authorId: reply.authorId } : undefined),
            ...(Array.isArray(reply?.mentions)
              ? { mentions: reply.mentions.filter((item: unknown) => typeof item === 'string') }
              : undefined),
          })),
        }
      : undefined),
  }
}

const toHex = (values: number[]) => {
  const parts =
    values.length === 1
      ? [values[0]!, values[0]!, values[0]!]
      : values.length === 4
        ? values.slice(0, 3).map((value) => (1 - value) * (1 - values[3]!))
        : values

  return parts.length === 3
    ? `#${parts
        .map((part) =>
          Math.round(Math.max(0, Math.min(1, part)) * 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`
    : null
}

const toPoints = (values: number[]) =>
  Array.from({ length: Math.floor(values.length / 2) }, (_, index) => ({
    x: values[index * 2]!,
    y: values[index * 2 + 1]!,
  }))

const DETAIL_TYPES: Record<string, PdfAnnotationType> = Object.fromEntries(
  Object.entries(SUBTYPES)
    .filter(([type]) => type !== 'image' && type !== 'signature')
    .map(([type, subtype]) => [subtype, type as PdfAnnotationType]),
)

/**
 * Details of an annotation that PDF.js leaves out, such as fill colors, the direction of lines
 * and what this library stores itself.
 */
export function readAnnotationDetails(
  context: Pick<WriteContext, 'resolve' | 'lib'>,
  target: PdfDict,
): Partial<Omit<PdfAnnotation, 'id' | 'pageId'>> | null {
  const { resolve, lib } = context
  const type = DETAIL_TYPES[target.getName('Subtype', resolve)?.value ?? '']

  if (!type || target.has('IRT')) {
    return null
  }

  const { font, replies, rect: storedRect, rotation, ...own } = readPrivate(context, target)
  const style: Partial<PdfAnnotationStyle> = {}
  const fill = toHex(readNumbers(target, 'IC', resolve))
  const rect = readRect(target, 'Rect', resolve)
  const result: Partial<PdfAnnotation> = { ...own }

  if (fill && type !== 'text') {
    style.fill = fill
  }

  if (target.getDict('BE', resolve)?.getName('S', resolve)?.value === 'C') {
    style.cloudy = true
  }

  if (type === 'line') {
    const points = toPoints(readNumbers(target, 'L', resolve))

    if (points.length === 2) {
      result.paths = [points]
    }
  }

  if (type === 'line' || type === 'polyline') {
    const endings = target.getArray('LE', resolve) as PdfArray | undefined
    const read = (index: number): PdfLineEnding => {
      const value = endings?.at(index, resolve)

      return (
        (Object.keys(ENDINGS) as PdfLineEnding[]).find(
          (key) => value instanceof lib.PdfName && ENDINGS[key] === value.value,
        ) ?? 'none'
      )
    }

    style.lineEndings = [read(0), read(1)]
  }

  if (type === 'text') {
    const appearance = readText(target, 'DA', resolve) ?? ''
    const name = /\/([^\s/]+)\s+[\d.]+\s+Tf/.exec(appearance)?.[1] ?? ''

    style.align =
      (['left', 'center', 'right'] as const)[target.getNumber('Q', resolve)?.value ?? 0] ?? 'left'
    style.fontFamily = /^(ti|times)/i.test(name) ? 'serif' : /^co/i.test(name) ? 'mono' : 'sans'
    style.bold = /bold|hebo|tibo|cobo/i.test(name)
    style.italic = /italic|oblique/i.test(name)
  }

  if (type === 'redaction') {
    result.overlayText = readText(target, 'OverlayText', resolve)
    result.author = readText(target, 'T', resolve)
    result.text = readText(target, 'Contents', resolve)
  }

  if (font) {
    Object.assign(style, { fontFamily: font.family, bold: font.bold, italic: font.italic })
  }

  // Other software moves an annotation without knowing about the stored rotation.
  if (rotation && storedRect && rect) {
    const bounds = getRotatedBounds(storedRect, rotation)
    const isSameSize =
      Math.abs(bounds.width - rect.width) < 1 && Math.abs(bounds.height - rect.height) < 1

    if (isSameSize) {
      result.rotation = rotation
      result.rect = {
        ...storedRect,
        x: storedRect.x + rect.x - bounds.x,
        y: storedRect.y + rect.y - bounds.y,
      }
    }
  }

  if (own.type) {
    result.type = own.type
  }

  if (replies) {
    // The texts are added by the renderer.
    result.replies = replies.map((reply) => ({
      id: '',
      text: '',
      author: '',
      createdAt: '',
      ...reply,
    }))
  }

  return {
    ...result,
    ...(Object.keys(style).length > 0 ? { style: style as PdfAnnotationStyle } : undefined),
  }
}
