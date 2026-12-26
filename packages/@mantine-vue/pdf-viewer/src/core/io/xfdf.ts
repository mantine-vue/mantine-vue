import {
  PdfError,
  type PdfAnnotation,
  type PdfAnnotationInput,
  type PdfAnnotationType,
  type PdfFieldValue,
  type PdfLineEnding,
  type PdfPage,
  type PdfPoint,
  type PdfRect,
  type PdfReviewStatus,
} from '../../types'
import { toBase64, parseDataUrl } from '../utils'
import { fromPdfDate, toPdfDate } from './pdf-date'

/** XFDF is the XML format in which PDF software exchanges annotations and form data. */
export interface PdfXfdfData {
  annotations: PdfAnnotationInput[]
  values: Record<string, PdfFieldValue>
}

const ELEMENTS: Partial<Record<PdfAnnotationType, string>> = {
  highlight: 'highlight',
  underline: 'underline',
  strikeout: 'strikeout',
  squiggly: 'squiggly',
  ink: 'ink',
  rectangle: 'square',
  ellipse: 'circle',
  line: 'line',
  polyline: 'polyline',
  polygon: 'polygon',
  note: 'text',
  text: 'freetext',
  stamp: 'stamp',
  image: 'stamp',
  signature: 'stamp',
  link: 'link',
  redaction: 'redact',
}

const TYPES: Record<string, PdfAnnotationType> = Object.fromEntries(
  Object.entries(ELEMENTS)
    .filter(([type]) => type !== 'image' && type !== 'signature')
    .map(([type, element]) => [element, type as PdfAnnotationType]),
)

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

const byValue = <T extends string>(map: Record<T, string>, value: string | null) =>
  (Object.keys(map) as T[]).find((key) => map[key].toLowerCase() === value?.toLowerCase())

export const escapeXml = (value: string) =>
  // XML has no way to write control characters.
  [...value]
    .filter((character) => character >= ' ' || '\n\r\t'.includes(character))
    .join('')
    .replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)

const number = (value: number) => String(+value.toFixed(3))
const points = (list: PdfPoint[]) => list.map(({ x, y }) => `${number(x)},${number(y)}`).join(';')
const corners = ({ x, y, width, height }: PdfRect) => [x, y, x + width, y + height].map(number)

const attributes = (values: Record<string, string | number | undefined | null>) =>
  Object.entries(values)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([name, value]) => ` ${name}="${escapeXml(String(value))}"`)
    .join('')

const contents = (text: string | undefined) =>
  text ? `<contents>${escapeXml(text)}</contents>` : ''

const FONTS = { sans: 'Helvetica', serif: 'Times-Roman', mono: 'Courier' }

function annotationElement(annotation: PdfAnnotation, page: number) {
  const element = ELEMENTS[annotation.type]

  if (!element) {
    return ''
  }

  const { style, paths, rects, rect, link } = annotation
  const values: Record<string, string | number | undefined | null> = {
    page,
    name: annotation.id,
    rect: corners(rect).join(','),
    color: style.color,
    'interior-color': style.fill,
    opacity: style.opacity === 1 ? undefined : style.opacity,
    width: style.strokeWidth,
    style: style.cloudy ? 'cloudy' : style.dash ? 'dash' : undefined,
    intensity: style.cloudy ? 1 : undefined,
    dashes: style.dash?.join(','),
    title: annotation.author,
    date: toPdfDate(annotation.modifiedAt),
    creationdate: toPdfDate(annotation.createdAt),
    flags: annotation.printable === false ? '' : 'print',
    rotation: annotation.rotation || undefined,
    subject: annotation.markedText,
  }
  let children = contents(annotation.text)

  if (rects) {
    // The order of the corners is that of Acrobat: top left, top right, bottom left, bottom right.
    values.coords = rects
      .map(({ x, y, width, height }) =>
        [x, y + height, x + width, y + height, x, y, x + width, y].map(number).join(','),
      )
      .join(',')
  }

  if (annotation.type === 'ink') {
    children += `<inklist>${(paths ?? []).map((path) => `<gesture>${points(path)}</gesture>`).join('')}</inklist>`
  } else if (annotation.type === 'line' && paths?.[0]) {
    const [start, end] = [paths[0][0]!, paths[0].at(-1)!]

    values.start = `${number(start.x)},${number(start.y)}`
    values.end = `${number(end.x)},${number(end.y)}`
  } else if (paths?.[0]) {
    children += `<vertices>${points(paths[0])}</vertices>`
  }

  if (annotation.type === 'line' || annotation.type === 'polyline') {
    values.head = ENDINGS[style.lineEndings[0]]
    values.tail = ENDINGS[style.lineEndings[1]]
  }

  if (annotation.type === 'text') {
    values.justification = style.align === 'left' ? undefined : style.align
    children += `<defaultappearance>${escapeXml(`/${FONTS[style.fontFamily]} ${number(style.fontSize)} Tf`)}</defaultappearance>`
    children += `<defaultstyle>${escapeXml(`font: ${style.italic ? 'italic ' : ''}${style.bold ? 'bold ' : ''}${number(style.fontSize)}pt ${FONTS[style.fontFamily]}; color: ${style.color}`)}</defaultstyle>`
  }

  if (annotation.image) {
    const image = parseDataUrl(annotation.image)

    if (image) {
      children += `<imagedata>data:${image.mimeType};base64,${toBase64(image.bytes)}</imagedata>`
    }
  }

  if (link?.type === 'url') {
    children += `<OnActivation><Action Trigger="U"><URI Name="${escapeXml(link.url)}"/></Action></OnActivation>`
  }

  const replies = (annotation.replies ?? [])
    .map(
      (reply) =>
        `<text${attributes({
          page,
          name: reply.id,
          inreplyto: annotation.id,
          title: reply.author,
          rect: values.rect as string,
          creationdate: toPdfDate(reply.createdAt),
          date: toPdfDate(reply.createdAt),
        })}>${contents(reply.text)}</text>`,
    )
    .join('')
  const status =
    annotation.status && annotation.status !== 'none'
      ? `<text${attributes({
          page,
          name: `${annotation.id}-status`,
          inreplyto: annotation.id,
          rect: values.rect as string,
          state: STATUSES[annotation.status],
          statemodel: 'Review',
        })}/>`
      : ''

  return `<${element}${attributes(values)}>${children}</${element}>${replies}${status}`
}

const valueElements = (value: PdfFieldValue) =>
  (Array.isArray(value)
    ? value
    : [value === true ? 'Yes' : value === false ? 'Off' : (value ?? '')]
  )
    .map((item) => `<value>${escapeXml(item)}</value>`)
    .join('')

/** Fields with dots in their names are nested in each other. */
function fieldElements(values: Record<string, PdfFieldValue>) {
  interface Node {
    value?: PdfFieldValue
    children: Map<string, Node>
  }

  const root: Node = { children: new Map() }

  Object.entries(values).forEach(([name, value]) => {
    let node = root

    name.split('.').forEach((part) => {
      const child: Node = node.children.get(part) ?? { children: new Map() }

      node.children.set(part, child)
      node = child
    })
    node.value = value
  })

  const write = (node: Node): string =>
    [...node.children]
      .map(
        ([name, child]) =>
          `<field name="${escapeXml(name)}">${child.value === undefined ? '' : valueElements(child.value)}${write(child)}</field>`,
      )
      .join('')

  return write(root)
}

export function createXfdf({
  annotations = [],
  values = {},
  pages = [],
  fileName,
}: {
  annotations?: PdfAnnotation[]
  values?: Record<string, PdfFieldValue>
  pages?: Pick<PdfPage, 'id'>[]
  fileName?: string
}) {
  const positions = new Map(pages.map(({ id }, index) => [id, index]))
  const annots = annotations
    .map((annotation) => annotationElement(annotation, positions.get(annotation.pageId) ?? 0))
    .join('')
  const fields = fieldElements(values)

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<xfdf xmlns="http://ns.adobe.com/xfdf/" xml:space="preserve">',
    fileName ? `<f href="${escapeXml(fileName)}"/>` : '',
    fields ? `<fields>${fields}</fields>` : '',
    annots ? `<annots>${annots}</annots>` : '',
    '</xfdf>',
  ].join('')
}

const readNumbers = (value: string | null | undefined) =>
  (value ?? '')
    .split(/[,;\s]+/)
    .filter(Boolean)
    .map(Number)
    .filter((item) => Number.isFinite(item))

const readPoints = (value: string | null | undefined) => {
  const numbers = readNumbers(value)

  return Array.from({ length: Math.floor(numbers.length / 2) }, (_, index) => ({
    x: numbers[index * 2]!,
    y: numbers[index * 2 + 1]!,
  }))
}

const readRect = (value: string | null): PdfRect => {
  const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = readNumbers(value)

  return {
    x: Math.min(x0, x1),
    y: Math.min(y0, y1),
    width: Math.abs(x1 - x0),
    height: Math.abs(y1 - y0),
  }
}

const readColor = (value: string | null) =>
  /^#[\da-f]{6}$/i.test(value ?? '') ? value!.toLowerCase() : null

/** Reads annotations and form data. Pages that do not exist are left out. */
export function parseXfdf(xml: string, pages: Pick<PdfPage, 'id'>[]): PdfXfdfData {
  const document = new DOMParser().parseFromString(xml, 'application/xml')

  if (document.querySelector('parsererror') || document.documentElement.localName !== 'xfdf') {
    throw new PdfError('invalid', 'The file is not a valid XFDF document.')
  }

  const child = (element: Element, name: string) =>
    [...element.children].find(({ localName }) => localName === name)
  const values: Record<string, PdfFieldValue> = {}

  const readField = (element: Element, prefix: string) => {
    const name = [prefix, element.getAttribute('name') ?? ''].filter(Boolean).join('.')
    const texts = [...element.children]
      .filter(({ localName }) => localName === 'value')
      .map(({ textContent }) => textContent ?? '')

    if (texts.length > 0) {
      values[name] = texts.length > 1 ? texts : texts[0]!
    }

    ;[...element.children]
      .filter(({ localName }) => localName === 'field')
      .forEach((nested) => readField(nested, name))
  }

  const fields = child(document.documentElement, 'fields')

  if (fields) {
    ;[...fields.children].forEach((field) => readField(field, ''))
  }

  const byName = new Map<string, PdfAnnotationInput>()
  const annotations: PdfAnnotationInput[] = []
  const elements = [...(child(document.documentElement, 'annots')?.children ?? [])]

  for (const element of elements.filter((item) => !item.getAttribute('inreplyto'))) {
    const type = TYPES[element.localName]
    const page = pages[Number(element.getAttribute('page') ?? 0)]

    if (!type || !page) {
      continue
    }

    const get = (name: string) => element.getAttribute(name)
    const image = child(element, 'imagedata')?.textContent?.trim()
    const style = child(element, 'defaultstyle')?.textContent ?? ''
    const appearance = child(element, 'defaultappearance')?.textContent ?? ''
    const coordinates = readNumbers(get('coords'))
    const uri = element.getElementsByTagName('URI')[0]?.getAttribute('Name')
    const fontSize = Number(
      /([\d.]+)pt/.exec(style)?.[1] ?? /([\d.]+)\s+Tf/.exec(appearance)?.[1] ?? 14,
    )
    const annotation: PdfAnnotationInput = {
      type,
      pageId: page.id,
      rect: readRect(get('rect')),
      ...(get('name') ? { id: get('name')! } : undefined),
      ...(child(element, 'contents')
        ? { text: child(element, 'contents')!.textContent ?? '' }
        : undefined),
      ...(get('title') ? { author: get('title')! } : undefined),
      ...(get('subject') && coordinates.length > 0 ? { markedText: get('subject')! } : undefined),
      ...(get('rotation') ? { rotation: Number(get('rotation')) || 0 } : undefined),
      createdAt: fromPdfDate(get('creationdate')) ?? fromPdfDate(get('date')),
      modifiedAt: fromPdfDate(get('date')),
      style: {
        color:
          readColor(get('color')) ??
          readColor(/color:\s*(#[\da-f]{6})/i.exec(style)?.[1] ?? null) ??
          '#000000',
        fill: readColor(get('interior-color')),
        opacity: Number(get('opacity') ?? 1),
        strokeWidth: Number(get('width') ?? 1),
        dash: get('dashes') ? readNumbers(get('dashes')) : null,
        cloudy: get('style') === 'cloudy',
        lineEndings: [
          byValue(ENDINGS, get('head')) ?? 'none',
          byValue(ENDINGS, get('tail')) ?? 'none',
        ],
        ...(type === 'text'
          ? {
              fontSize,
              bold: /\bbold\b/i.test(style),
              italic: /\bitalic\b/i.test(style),
              fontFamily: /times|serif\b/i.test(style + appearance)
                ? 'serif'
                : /courier|mono/i.test(style + appearance)
                  ? 'mono'
                  : 'sans',
              align:
                (['left', 'center', 'right'] as const).find(
                  (item) => item === get('justification'),
                ) ?? 'left',
            }
          : undefined),
      },
    }

    if (coordinates.length >= 8) {
      annotation.rects = Array.from({ length: Math.floor(coordinates.length / 8) }, (_, index) => {
        const quad = coordinates.slice(index * 8, index * 8 + 8)
        const xs = quad.filter((_value, position) => position % 2 === 0)
        const ys = quad.filter((_value, position) => position % 2 === 1)

        return {
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
        }
      })
    }

    if (type === 'ink') {
      annotation.paths = [...(child(element, 'inklist')?.children ?? [])]
        .map((gesture) => readPoints(gesture.textContent))
        .filter((path) => path.length > 0)
    } else if (type === 'line') {
      annotation.paths = [[...readPoints(get('start')), ...readPoints(get('end'))]]
    } else if (type === 'polyline' || type === 'polygon') {
      annotation.paths = [readPoints(child(element, 'vertices')?.textContent)]
    }

    if (type === 'stamp' && image && /^data:image\/(png|jpeg);base64,/i.test(image)) {
      annotation.image = image
    }

    if (type === 'link' && uri) {
      annotation.link = { type: 'url', url: uri }
    }

    annotations.push(annotation)

    if (annotation.id) {
      byName.set(annotation.id, annotation)
    }
  }

  for (const element of elements.filter((item) => item.getAttribute('inreplyto'))) {
    const parent = byName.get(element.getAttribute('inreplyto')!)
    const state = byValue(STATUSES, element.getAttribute('state'))

    if (!parent) {
      continue
    }

    if (state) {
      parent.status = state
    } else {
      parent.replies = [
        ...(parent.replies ?? []),
        {
          id: element.getAttribute('name') ?? `${parent.id}-${parent.replies?.length ?? 0}`,
          text: child(element, 'contents')?.textContent ?? '',
          author: element.getAttribute('title') ?? '',
          createdAt: fromPdfDate(element.getAttribute('creationdate')) ?? new Date(0).toISOString(),
        },
      ]
    }
  }

  return { annotations, values }
}
