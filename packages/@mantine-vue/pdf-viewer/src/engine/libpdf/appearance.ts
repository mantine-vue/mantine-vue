import type { PdfRef } from '@libpdf/core'
import type { PdfMatrix } from '../../core/geometry'
import type { PdfPathSegment, PdfShape, PdfTextShape } from '../../core/scene'
import {
  getCanvasFont,
  getWinAnsiCode,
  isRtlText,
  isWinAnsi,
  layoutText,
  needsShaping,
} from '../../core/text'
import { toBase64 } from '../../core/utils'
import type { PdfRect } from '../../types'
import { parseColor, type WriteContext } from './context'

const format = (value: number) =>
  Number.isFinite(value) ? String(+value.toFixed(3)).replace(/^-0$/, '0') : '0'
const join = (...values: number[]) => values.map(format).join(' ')
const hex = (bytes: Iterable<number>, digits = 2) =>
  [...bytes].map((byte) => byte.toString(16).padStart(digits, '0')).join('')

const OPERATORS = { M: 'm', L: 'l', C: 'c', Z: 'h' } as const

const drawPath = (segments: PdfPathSegment[]) =>
  segments
    .map(
      ([command, ...values]) =>
        `${values.length > 0 ? `${join(...values)} ` : ''}${OPERATORS[command]}`,
    )
    .join('\n')

const FONTS = {
  sans: ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'],
  serif: ['Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic'],
  mono: ['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique'],
} as const

const getFontName = ({ fontFamily, bold, italic }: PdfTextShape) =>
  FONTS[fontFamily][(bold ? 1 : 0) + (italic ? 2 : 0)]!

/** Pixels of a text image for each point. */
const TEXT_SCALE = 4

/**
 * Picture of a text. The browser shapes and orders characters of every script, which the fonts
 * of a PDF do not. Works in workers as well.
 */
async function createTextImage(shape: PdfTextShape): Promise<string | null> {
  if (typeof OffscreenCanvas === 'undefined') {
    return null
  }

  const { rect, fontSize, color, align } = shape
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.ceil(rect.width * TEXT_SCALE)),
    Math.max(1, Math.ceil(rect.height * TEXT_SCALE)),
  )
  const context = canvas.getContext('2d')

  if (!context) {
    return null
  }

  context.scale(TEXT_SCALE, TEXT_SCALE)
  context.font = getCanvasFont(shape, fontSize)
  context.fillStyle = color
  context.textAlign = 'left'

  // `left` is the start of a line, which is on the right for these scripts.
  const start = isRtlText(shape.text) && align === 'left' ? 'right' : align

  layoutText({ ...shape, align: start }, (text) => context.measureText(text).width).forEach(
    ({ text, x, baseline }) => context.fillText(text, x - rect.x, rect.y + rect.height - baseline),
  )

  const blob = await canvas.convertToBlob({ type: 'image/png' })

  return `data:image/png;base64,${toBase64(new Uint8Array(await blob.arrayBuffer()))}`
}

/** Content and resources that draw a list of shapes. */
export async function drawShapes(context: WriteContext, shapes: PdfShape[]) {
  const { lib, pdf, dict, name, number } = context
  const content: string[] = []
  const states = new Map<string, PdfRef>()
  const fonts = new Map<string, PdfRef>()
  const images = new Map<string, PdfRef>()

  const setState = (opacity: number, multiply = false) => {
    if (opacity >= 1 && !multiply) {
      return
    }

    const key = `G${Math.round(opacity * 1000)}${multiply ? 'M' : ''}`

    if (!states.has(key)) {
      states.set(
        key,
        pdf.register(
          dict({
            Type: name('ExtGState'),
            ca: number(opacity),
            CA: number(opacity),
            BM: multiply ? name('Multiply') : null,
          }),
        ),
      )
    }

    content.push(`/${key} gs`)
  }

  const drawImage = (dataUrl: string, rect: PdfRect, opacity: number) => {
    const ref = context.getImage(dataUrl)

    if (!ref) {
      return
    }

    const key = `I${ref.objectNumber}`

    images.set(key, ref)
    content.push('q')
    setState(opacity)
    content.push(`${join(rect.width, 0, 0, rect.height, rect.x, rect.y)} cm`, `/${key} Do`, 'Q')
  }

  for (const shape of shapes) {
    if (shape.kind === 'image') {
      drawImage(shape.image, shape.rect, shape.opacity)
      continue
    }

    if (shape.kind === 'path') {
      const { segments, stroke, fill, strokeWidth, dash, opacity, multiply } = shape
      const hasStroke = stroke !== null && strokeWidth > 0

      if (segments.length === 0 || (!hasStroke && fill === null)) {
        continue
      }

      content.push('q')
      setState(opacity, multiply)

      if (fill !== null) {
        content.push(`${join(...parseColor(fill))} rg`)
      }

      if (hasStroke) {
        content.push(
          `${join(...parseColor(stroke))} RG`,
          `${format(strokeWidth)} w ${dash?.length ? 0 : 1} J 1 j`,
          ...(dash?.length ? [`[${join(...dash)}] 0 d`] : []),
        )
      }

      content.push(drawPath(segments), hasStroke ? (fill !== null ? 'B' : 'S') : 'f', 'Q')
      continue
    }

    if (shape.text === '') {
      continue
    }

    const isBuiltIn = isWinAnsi(shape.text)
    const font = isBuiltIn || needsShaping(shape.text) ? null : context.getFont(shape.fontFamily)
    const embedded = font?.canEncode(shape.text.replace(/[\r\n]/g, '')) ? font : null

    if (!isBuiltIn && !embedded) {
      const image = await createTextImage(shape)

      if (image) {
        drawImage(image, shape.rect, shape.opacity)
        continue
      }
    }

    const fontName = getFontName(shape)
    const key = embedded ? `E${shape.fontFamily}` : fontName

    if (!fonts.has(key)) {
      fonts.set(
        key,
        embedded
          ? pdf.fonts.getRef(embedded)
          : pdf.register(
              dict({
                Type: name('Font'),
                Subtype: name('Type1'),
                BaseFont: name(fontName),
                Encoding: name('WinAnsiEncoding'),
              }),
            ),
      )
    }

    content.push('q')
    setState(shape.opacity)
    content.push(
      'BT',
      `/${key} ${format(shape.fontSize)} Tf`,
      `${join(...parseColor(shape.color))} rg`,
    )

    let x = 0
    let y = 0

    layoutText(shape, (text) =>
      lib.measureText(text, embedded ?? fontName, shape.fontSize),
    ).forEach((line) => {
      const codes = embedded
        ? hex(embedded.encodeText(line.text), 4)
        : hex([...line.text].map((character) => getWinAnsiCode(character) ?? 0x3f))

      content.push(`${join(line.x - x, line.baseline - y)} Td <${codes}> Tj`)
      x = line.x
      y = line.baseline
    })
    content.push('ET', 'Q')
  }

  const group = (entries: Map<string, PdfRef>) =>
    entries.size > 0 ? dict(Object.fromEntries(entries)) : null

  return {
    content: content.join('\n'),
    resources: dict({ ExtGState: group(states), Font: group(fonts), XObject: group(images) }),
  }
}

/** Form XObject that draws a list of shapes. */
export async function createForm(
  context: WriteContext,
  shapes: PdfShape[],
  bounds: PdfRect,
  { matrix, marked }: { matrix?: PdfMatrix; marked?: 'Tx' } = {},
): Promise<PdfRef> {
  const { lib, pdf, dict, name, number, rect, numbers } = context
  const { content, resources } = await drawShapes(context, shapes)

  return pdf.register(
    new lib.PdfStream(
      dict({
        Type: name('XObject'),
        Subtype: name('Form'),
        FormType: number(1),
        BBox: rect(bounds),
        Matrix: matrix ? numbers(matrix) : null,
        Resources: resources,
      }),
      new TextEncoder().encode(marked ? `/${marked} BMC\n${content}\nEMC` : content),
    ),
  )
}
