import type { PdfDecoration, PdfPage, PdfPageInfo, PdfRect } from '../types'
import type { PdfImageShape, PdfTextShape } from './scene'
import {
  applyMatrix,
  getPageMatrix,
  getRotatedSize,
  invertMatrix,
  normalizeRotation,
} from './geometry'

/**
 * Indexes of the pages in a range such as `1-3, 5, 8-`. `odd`, `even`, `first` and `last` work as
 * well. Returns `null` when the text cannot be read.
 */
export function parsePageRange(range: string | undefined, count: number): number[] | null {
  const parts = (range ?? '').split(/[,;]/).map((part) => part.trim().toLowerCase())
  const result = new Set<number>()
  const all = Array.from({ length: count }, (_, index) => index)

  if (parts.every((part) => part === '') || parts.includes('all')) {
    return all
  }

  for (const part of parts.filter(Boolean)) {
    if (part === 'odd' || part === 'even') {
      all.filter((index) => index % 2 === (part === 'odd' ? 0 : 1)).forEach((i) => result.add(i))
      continue
    }

    if (part === 'first' || part === 'last') {
      result.add(part === 'first' ? 0 : count - 1)
      continue
    }

    const match = /^(\d*)\s*[-–]\s*(\d*)$|^(\d+)$/.exec(part)

    if (!match || part === '-' || part === '–') {
      return null
    }

    const start = Number(match[3] ?? (match[1] || 1))
    const end = Number(match[3] ?? (match[2] || count))

    if (start < 1 || start > end) {
      return null
    }

    for (let page = start; page <= Math.min(end, count); page += 1) {
      result.add(page - 1)
    }
  }

  return [...result].filter((index) => index >= 0 && index < count).sort((a, b) => a - b)
}

/** Text of a list of pages, such as `1-3, 5`. */
export function formatPageRange(indexes: number[]) {
  const sorted = [...new Set(indexes)].sort((a, b) => a - b)
  const runs: [number, number][] = []

  sorted.forEach((index) => {
    const last = runs.at(-1)

    if (last && last[1] === index - 1) {
      last[1] = index
    } else {
      runs.push([index, index])
    }
  })

  return runs
    .map(([start, end]) => (start === end ? `${start + 1}` : `${start + 1}-${end + 1}`))
    .join(', ')
}

/** Visible part and rotation of a page, including what the user changed. */
export const getPageGeometry = (page: PdfPage, info: PdfPageInfo | undefined) => {
  const box: PdfRect = page.crop ??
    info?.box ?? { x: 0, y: 0, width: page.size?.width ?? 595, height: page.size?.height ?? 842 }
  const rotation = normalizeRotation((info?.rotation ?? 0) + page.rotation)

  return { box, rotation, ...getRotatedSize(box, rotation) }
}

export interface PdfDecorationContext {
  index: number
  count: number
  label: string
  title: string
  date: string

  /** Position among the pages the decoration appears on. */
  position: number
}

export const getDecorationText = (decoration: PdfDecoration, context: PdfDecorationContext) =>
  (decoration.text ?? '').replace(
    /\{(page|pages|label|date|title|number)\}/g,
    (_, name: string) => {
      switch (name) {
        case 'page':
          return String(context.index + 1)
        case 'pages':
          return String(context.count)
        case 'label':
          return context.label
        case 'date':
          return context.date
        case 'title':
          return context.title
        default:
          return String((decoration.start ?? 1) + context.position).padStart(
            decoration.digits ?? 1,
            '0',
          )
      }
    },
  )

/**
 * Where a decoration is placed: the center in the coordinates of the page and the rotation that
 * keeps it upright on a rotated page.
 */
export function getDecorationPlacement(
  { position, margin, rotation }: PdfDecoration,
  size: { width: number; height: number },
  box: PdfRect,
  pageRotation: number,
) {
  const page = getRotatedSize(box, pageRotation)
  const [vertical, horizontal = 'center'] = position.split('-') as [string, string | undefined]
  const x =
    horizontal === 'left'
      ? margin + size.width / 2
      : horizontal === 'right'
        ? page.width - margin - size.width / 2
        : page.width / 2
  const y =
    vertical === 'top'
      ? margin + size.height / 2
      : vertical === 'bottom'
        ? page.height - margin - size.height / 2
        : page.height / 2

  return {
    center: applyMatrix(invertMatrix(getPageMatrix(box, pageRotation, 1)), { x, y }),
    rotation: rotation - pageRotation,
  }
}

/** Shape of a decoration with its center and rotation. The screen and the file use the same one. */
export function getDecorationShape(
  decoration: PdfDecoration,
  {
    text,
    box,
    pageRotation,
    imageRatio,
    measure,
  }: {
    text: string
    box: PdfRect
    pageRotation: number

    /** Width of the image divided by its height. */
    imageRatio: number
    measure: (text: string) => number
  },
) {
  const { image, fontSize, color, opacity, kind } = decoration
  const lines = text.split('\n')
  const width = image ? fontSize * 4 * imageRatio : Math.max(...lines.map(measure)) + 2
  const height = image ? fontSize * 4 : lines.length * fontSize * 1.25
  const { center, rotation } = getDecorationPlacement(
    decoration,
    { width, height },
    box,
    pageRotation,
  )
  const rect = { x: center.x - width / 2, y: center.y - height / 2, width, height }
  const shape: PdfTextShape | PdfImageShape = image
    ? { kind: 'image', rect, image, opacity }
    : {
        kind: 'text',
        rect,
        text,
        color,
        fontSize,
        fontFamily: 'sans',
        bold: kind === 'watermark',
        italic: false,
        align: 'center',
        verticalAlign: 'middle',
        wrap: false,
        opacity,
        padding: 0,
      }

  return { shape, center, rotation }
}

/** Splits the pages of a document into parts for separate files. */
export function splitPages(
  count: number,
  by: { every: number } | { at: number[] } | { ranges: string[] },
): number[][] {
  if ('ranges' in by) {
    return by.ranges.flatMap((range) => {
      const pages = parsePageRange(range, count)

      return pages?.length ? [pages] : []
    })
  }

  const starts =
    'every' in by
      ? Array.from({ length: Math.ceil(count / Math.max(1, by.every)) }, (_, i) => i * by.every)
      : [...new Set([0, ...by.at.filter((index) => index > 0 && index < count)])].sort(
          (a, b) => a - b,
        )

  return starts.map((start, index) =>
    Array.from({ length: (starts[index + 1] ?? count) - start }, (_, offset) => start + offset),
  )
}
