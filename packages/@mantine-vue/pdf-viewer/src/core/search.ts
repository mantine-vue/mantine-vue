import type { PdfRect, PdfSearchMatch, PdfSearchOptions } from '../types'
import { applyMatrix, getBounds, type PdfMatrix } from './geometry'

/** Piece of text as stored in the document. */
export interface PdfTextItem {
  text: string

  /** Offset in the text of the page. */
  start: number
  transform: PdfMatrix
  width: number
  height: number
  rtl: boolean
}

export interface PdfPageText {
  text: string
  items: PdfTextItem[]
}

const isAscii = (text: string) => !/[^\p{ASCII}]/u.test(text)

/** Removes accents and splits ligatures. `map` holds the original offset of every character. */
export function foldText(text: string): { text: string; map: Uint32Array | null } {
  if (isAscii(text)) {
    return { text, map: null }
  }

  let folded = ''
  const map: number[] = []
  let offset = 0

  for (const character of text) {
    const plain = character.normalize('NFKD').replace(/[\p{M}\u0640]/gu, '')

    for (let index = 0; index < plain.length; index += 1) {
      map.push(offset)
    }

    folded += plain
    offset += character.length
  }

  map.push(offset)

  return { text: folded, map: Uint32Array.from(map) }
}

const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')

/**
 * Regular expression of a query, or `null` when it is empty or cannot be read. Spaces match line
 * breaks, and words match when they are split at the end of a line.
 */
export function createSearchPattern(query: string, options: PdfSearchOptions = {}): RegExp | null {
  const { caseSensitive, wholeWord, regex, matchDiacritics } = options

  if (query.trim() === '') {
    return null
  }

  const flags = `gu${caseSensitive ? '' : 'i'}${regex ? 'm' : ''}`
  let source = query

  if (!regex) {
    const plain = matchDiacritics ? query : foldText(query).text

    source = plain
      .trim()
      .split(/\s+/)
      .map((word) => [...word].map(escape).join('(?:[-\\u00ad]\\n)?'))
      .join('\\s+')
  }

  if (wholeWord) {
    source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`
  }

  try {
    return new RegExp(source, flags)
  } catch {
    return null
  }
}

export interface PdfTextRange {
  start: number
  end: number
}

export function findInText(
  text: string,
  pattern: RegExp,
  { matchDiacritics, limit = 5000 }: { matchDiacritics?: boolean; limit?: number } = {},
): PdfTextRange[] {
  const folded = matchDiacritics ? { text, map: null } : foldText(text)
  const ranges: PdfTextRange[] = []

  pattern.lastIndex = 0

  for (const match of folded.text.matchAll(pattern)) {
    if (match[0] === '') {
      continue
    }

    const start = match.index
    const end = start + match[0].length

    ranges.push(folded.map ? { start: folded.map[start]!, end: folded.map[end]! } : { start, end })

    if (ranges.length >= limit) {
      break
    }
  }

  return ranges
}

const CONTEXT = 40

export function createMatch(
  text: string,
  { start, end }: PdfTextRange,
  pageId: string,
  pageIndex: number,
): PdfSearchMatch {
  const clean = (value: string) => value.replace(/\s+/g, ' ')
  const before = text.slice(Math.max(0, start - CONTEXT), start)
  const after = text.slice(end, end + CONTEXT)

  return {
    id: `${pageId}:${start}`,
    pageId,
    pageIndex,
    start,
    end,
    text: clean(text.slice(start, end)),
    before: `${start > CONTEXT ? '…' : ''}${clean(before)}`,
    after: `${clean(after)}${end + CONTEXT < text.length ? '…' : ''}`,
  }
}

/** Widths of the characters from space to `~` in Helvetica, which are close to those of most fonts. */
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

/** Width of a character, relative to the others. */
const getWeight = (character: string) => WIDTHS[character.charCodeAt(0) - 32] ?? 556

/**
 * Rectangles of a range of text. The position inside of a piece of text is estimated from the
 * widths of its characters. Use the text layer or the content engine where it has to be exact.
 */
export function getTextRects({ items }: PdfPageText, { start, end }: PdfTextRange): PdfRect[] {
  return items.flatMap((item) => {
    const from = Math.max(0, start - item.start)
    const to = Math.min(item.text.length, end - item.start)

    if (from >= to || item.text.trim() === '') {
      return []
    }

    const weights = [...item.text].map(getWeight)
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    const position = (offset: number) =>
      (weights.slice(0, offset).reduce((sum, weight) => sum + weight, 0) / total) * item.width
    const [left, right] = item.rtl
      ? [item.width - position(to), item.width - position(from)]
      : [position(from), position(to)]
    const [a, b, c, d, e, f] = item.transform
    const scaleX = Math.hypot(a, b) || 1
    const scaleY = Math.hypot(c, d) || 1
    const matrix: PdfMatrix = [a / scaleX, b / scaleX, c / scaleY, d / scaleY, e, f]
    const height = item.height || scaleY

    return [
      getBounds(
        [
          { x: left, y: -height * 0.22 },
          { x: right, y: -height * 0.22 },
          { x: left, y: height * 0.88 },
          { x: right, y: height * 0.88 },
        ].map((point) => applyMatrix(matrix, point)),
      ),
    ]
  })
}
