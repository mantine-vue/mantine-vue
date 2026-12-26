import type { PdfTextShape } from './scene'
import { LINE_HEIGHT } from './scene'

/** Characters between 0x80 and 0x9f of the encoding that the built-in fonts of PDF use. */
const SPECIAL = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'

/** Code of a character in WinAnsiEncoding, or `null`. */
export function getWinAnsiCode(character: string): number | null {
  const code = character.codePointAt(0)!

  if ((code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff)) {
    return code
  }

  const index = code > 0xff ? SPECIAL.indexOf(character) : -1

  return index === -1 ? null : 0x80 + index
}

export const isWinAnsi = (text: string) =>
  [...text].every((character) => character === '\n' || getWinAnsiCode(character) !== null)

/** Scripts that are written from right to left or join their characters. */
export const needsShaping = (text: string) =>
  /[\u0590-\u08ff\u0900-\u109f\u1780-\u17ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(text)

export const isRtlText = (text: string) => {
  const first = /[\p{L}]/u.exec(text)?.[0]

  return !!first && /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(first)
}

export interface PdfTextLine {
  text: string

  /** Left end of the line. */
  x: number
  baseline: number
  width: number
}

/** Splits text into lines that fit. Words that are too long are split as well. */
export function wrapText(text: string, maxWidth: number, measure: (text: string) => number) {
  return text.split(/\r\n|\r|\n/).flatMap((paragraph) => {
    const lines: string[] = []
    let line = ''

    for (const part of paragraph.split(/(\s+)/)) {
      if (line === '' || measure(line + part.trimEnd()) <= maxWidth) {
        line += part
      } else {
        lines.push(line.trimEnd())
        line = part.trim() === '' ? '' : part
      }

      while (line.length > 1 && measure(line.trimEnd()) > maxWidth) {
        let count = line.length - 1

        while (count > 1 && measure(line.slice(0, count)) > maxWidth) {
          count -= 1
        }

        lines.push(line.slice(0, count))
        line = line.slice(count)
      }
    }

    return [...lines, line.trimEnd()]
  })
}

/** Lines of a text with their position in the coordinates of the page. */
export function layoutText(
  { rect, text, fontSize, wrap, padding, align, verticalAlign }: PdfTextShape,
  measure: (text: string) => number,
): PdfTextLine[] {
  const width = Math.max(1, rect.width - padding * 2)
  const lines = wrap ? wrapText(text, width, measure) : text.split(/\r\n|\r|\n/)
  const lineHeight = fontSize * LINE_HEIGHT
  const top =
    verticalAlign === 'middle'
      ? rect.y + rect.height / 2 + (lines.length * lineHeight) / 2
      : rect.y + rect.height - padding

  return lines.map((line, index) => {
    const size = measure(line)
    const x =
      align === 'left'
        ? rect.x + padding
        : align === 'center'
          ? rect.x + (rect.width - size) / 2
          : rect.x + rect.width - padding - size

    // The baseline of the usual fonts is about a fifth above the lower end of a line.
    return { text: line, x, baseline: top - lineHeight * index - lineHeight * 0.78, width: size }
  })
}

export const FONT_FAMILIES = {
  sans: 'Helvetica, Arial, "Liberation Sans", sans-serif',
  serif: '"Times New Roman", Times, "Liberation Serif", serif',
  mono: '"Courier New", Courier, "Liberation Mono", monospace',
} as const

/** `font` of a canvas for a text. */
export const getCanvasFont = (
  { bold, italic, fontFamily }: Pick<PdfTextShape, 'bold' | 'italic' | 'fontFamily'>,
  size: number,
) => `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${FONT_FAMILIES[fontFamily]}`
