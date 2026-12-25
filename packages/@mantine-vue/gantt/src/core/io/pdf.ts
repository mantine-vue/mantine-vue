import { getShapeRange, measureText, type GanttScene, type GanttShape } from './scene'
import { concat, deflate } from './zip'

/** Paper sizes in points, portrait. */
const PAPERS = {
  a4: [595.28, 841.89],
  a3: [841.89, 1190.55],
  a2: [1190.55, 1683.78],
  a1: [1683.78, 2383.94],
  a0: [2383.94, 3370.39],
  letter: [612, 792],
  legal: [612, 1008],
  tabloid: [792, 1224],
} as const

export interface GanttPdfOptions {
  /** @default 'a3' */
  paper?: keyof typeof PAPERS

  /** @default 'landscape' */
  orientation?: 'portrait' | 'landscape'

  /** Space around the chart in points. @default 28 */
  margin?: number

  /** Whether pages are numbered. @default true */
  pageNumbers?: boolean
}

/** Characters of the Windows code page that differ from Latin-1. */
const WINDOWS = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ'

/** Bytes of a text in the encoding of the standard fonts, `null` if it has other characters. */
function encode(text: string): number[] | null {
  const bytes: number[] = []

  for (const char of text.normalize('NFC')) {
    const code = char.codePointAt(0)!
    const windows = char === '\0' ? -1 : WINDOWS.indexOf(char)

    if ((code >= 32 && code < 127) || (code >= 160 && code < 256)) {
      bytes.push(code)
    } else if (windows >= 0) {
      bytes.push(128 + windows)
    } else {
      return null
    }
  }

  return bytes
}

const toHex = (bytes: readonly number[]) =>
  `<${bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('')}>`

const number = (value: number) => String(Math.round(value * 1000) / 1000)

function toRgb(color: string): string {
  const hex = color.replace('#', '')
  const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex
  const value = Number.parseInt(full.slice(0, 6), 16)

  return Number.isNaN(value)
    ? '0 0 0'
    : [value >> 16, (value >> 8) & 255, value & 255].map((part) => number(part / 255)).join(' ')
}

interface TextImage {
  name: string
  width: number
  height: number

  /** Coverage of every pixel. */
  alpha: Uint8Array

  /** Size on the page for a font of size 1. */
  displayWidth: number
}

const IMAGE_SIZE = 48

/**
 * Draws text in scripts that the standard fonts of a PDF do not have, such as Arabic or Chinese.
 * The browser takes care of ligatures and direction.
 */
function drawText(text: string, bold: boolean): Omit<TextImage, 'name'> | null {
  if (typeof document === 'undefined') {
    return null
  }

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) {
    return null
  }

  const font = `${bold ? 700 : 400} ${IMAGE_SIZE}px sans-serif`

  context.font = font
  canvas.width = Math.max(1, Math.ceil(context.measureText(text).width) + 4)
  canvas.height = Math.ceil(IMAGE_SIZE * 1.5)
  context.font = font
  context.fillText(text, 2, IMAGE_SIZE * 1.1)

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  const alpha = new Uint8Array(canvas.width * canvas.height)

  for (let index = 0; index < alpha.length; index += 1) {
    alpha[index] = data[index * 4 + 3]
  }

  return {
    width: canvas.width,
    height: canvas.height,
    alpha,
    displayWidth: canvas.width / IMAGE_SIZE,
  }
}

/** Writes a chart as a PDF with vector graphics and text that can be searched. */
export async function sceneToPdf(
  scene: GanttScene,
  options: GanttPdfOptions = {},
): Promise<Uint8Array> {
  const { paper = 'a3', orientation = 'landscape', margin = 28, pageNumbers = true } = options
  const [short, long] = PAPERS[paper]
  const [pageWidth, pageHeight] = orientation === 'landscape' ? [long, short] : [short, long]
  const footer = pageNumbers ? 16 : 0
  const scale = Math.min(0.75, (pageWidth - margin * 2) / scene.width)
  const rowsPerPage = Math.max(
    1,
    Math.floor(((pageHeight - margin * 2 - footer) / scale - scene.headerHeight) / scene.rowHeight),
  )
  const pageBody = rowsPerPage * scene.rowHeight
  const pageCount = Math.max(1, Math.ceil((scene.bodyHeight - 0.5) / pageBody))
  const images = new Map<string, TextImage | null>()
  const opacities = new Map<number, string>()

  const getImage = (text: string, bold: boolean) => {
    const key = `${bold ? 'b' : 'n'}${text}`

    if (!images.has(key)) {
      const image = drawText(text, bold)

      images.set(key, image && { ...image, name: `I${images.size}` })
    }

    return images.get(key)
  }

  const writeText = (shape: Extract<GanttShape, { type: 'text' }>) => {
    const { text, size, color, bold = false, anchor = 'start' } = shape
    const bytes = encode(text)
    const image = bytes ? null : getImage(text, bold)
    const width = image ? image.displayWidth * size : measureText(text, size, bold)
    const x = shape.x - (anchor === 'start' ? 0 : anchor === 'middle' ? width / 2 : width)

    if (image) {
      const height = (image.height / image.width) * width

      // Images are drawn from the bottom up, the page is flipped.
      return `q ${toRgb(color)} rg ${number(width)} 0 0 ${number(-height)} ${number(x)} ${number(shape.y - size * 1.1 + height)} cm /${image.name} Do Q`
    }

    const content = bytes ?? encode(text.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?'))!

    return `BT ${toRgb(color)} rg /${bold ? 'F2' : 'F1'} ${number(size)} Tf 1 0 0 -1 ${number(x)} ${number(shape.y)} Tm ${toHex(content)} Tj ET`
  }

  const writeShape = (shape: GanttShape) => {
    if (shape.type === 'text') {
      return writeText(shape)
    }

    const { commands, fill, stroke, strokeWidth = 1, dash, opacity } = shape
    let [x, y] = [0, 0]
    const path = commands.map(([name, ...values]) => {
      if (name === 'Z') {
        return 'h'
      }

      const previous = [x, y]

      ;[x, y] = values.slice(-2)

      if (name === 'Q') {
        // PDF only has cubic curves.
        const [cx, cy] = values
        const toCubic = (from: number, control: number) => from + (2 / 3) * (control - from)

        return `${[toCubic(previous[0], cx), toCubic(previous[1], cy), toCubic(x, cx), toCubic(y, cy), x, y].map(number).join(' ')} c`
      }

      return `${number(x)} ${number(y)} ${name === 'M' ? 'm' : 'l'}`
    })

    if (opacity !== undefined && !opacities.has(opacity)) {
      opacities.set(opacity, `G${opacities.size}`)
    }

    return [
      'q',
      opacity === undefined ? '' : `/${opacities.get(opacity)} gs`,
      fill ? `${toRgb(fill)} rg` : '',
      stroke ? `${toRgb(stroke)} RG ${number(strokeWidth)} w` : '',
      dash ? `[${dash.map(number).join(' ')}] 0 d` : '',
      ...path,
      fill && stroke ? 'B' : fill ? 'f' : 'S',
      'Q',
    ]
      .filter(Boolean)
      .join(' ')
  }

  const ranges = scene.body.map(getShapeRange)
  const header = scene.header.map(writeShape).join('\n')

  const pages = Array.from({ length: pageCount }, (_, page) => {
    const top = page * pageBody
    const bottom = Math.min(scene.bodyHeight, top + pageBody)
    const shapes = scene.body.filter(
      (_shape, index) => ranges[index][1] >= top && ranges[index][0] <= bottom,
    )
    const label = `${page + 1} / ${pageCount}`

    return [
      `q ${number(scale)} 0 0 ${number(-scale)} ${number(margin)} ${number(pageHeight - margin)} cm`,
      `q 0 ${number(scene.headerHeight)} ${number(scene.width)} ${number(bottom - top)} re W n`,
      `1 0 0 1 0 ${number(scene.headerHeight - top)} cm`,
      ...shapes.map(writeShape),
      'Q',
      header,
      'Q',
      pageNumbers
        ? `BT 0.4 0.4 0.4 rg /F1 8 Tf 1 0 0 1 ${number(pageWidth - margin - measureText(label, 8))} ${number(margin * 0.6)} Tm ${toHex(encode(label)!)} Tj ET`
        : '',
    ].join('\n')
  })

  /* Objects are numbered from 1 in the order they are added. */
  const encoder = new TextEncoder()
  const objects: Uint8Array[] = []
  const add = (content: string | Uint8Array) =>
    objects.push(typeof content === 'string' ? encoder.encode(content) : content)
  const createStream = async (dictionary: string, content: Uint8Array) => {
    const data = await deflate(content, 'deflate')

    return concat([
      encoder.encode(`<< ${dictionary} /Filter /FlateDecode /Length ${data.length} >>\nstream\n`),
      data,
      encoder.encode('\nendstream'),
    ])
  }
  const usedImages = [...images.values()].filter((image): image is TextImage => image !== null)
  const FIRST_IMAGE = 7
  const firstPage = FIRST_IMAGE + usedImages.length
  const title = [0xfe, 0xff].concat(
    [...(scene.title ?? 'Gantt')].flatMap((char) =>
      Array.from({ length: char.length }, (_, index) => char.charCodeAt(index)).flatMap((code) => [
        code >> 8,
        code & 255,
      ]),
    ),
  )

  add('<< /Type /Catalog /Pages 2 0 R >>')
  add(
    `<< /Type /Pages /Count ${pageCount} /Kids [${pages.map((_, index) => `${firstPage + index * 2} 0 R`).join(' ')}] >>`,
  )
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  add(
    `<< /Font << /F1 3 0 R /F2 4 0 R >> /ExtGState << ${[...opacities].map(([value, name]) => `/${name} << /ca ${value} /CA ${value} >>`).join(' ')} >> /XObject << ${usedImages.map(({ name }, index) => `/${name} ${FIRST_IMAGE + index} 0 R`).join(' ')} >> >>`,
  )
  add(`<< /Title ${toHex(title)} /Producer ${toHex(encode('Mantine Vue Gantt')!)} >>`)

  for (const { width, height, alpha } of usedImages) {
    // The mask is painted with the current color. One bit per pixel is enough at this resolution.
    const rowSize = Math.ceil(width / 8)
    const mask = new Uint8Array(rowSize * height).fill(255)

    alpha.forEach((value, index) => {
      if (value > 127) {
        const x = index % width

        mask[Math.floor(index / width) * rowSize + (x >> 3)] &= ~(128 >> (x & 7))
      }
    })
    add(
      await createStream(
        `/Type /XObject /Subtype /Image /ImageMask true /Width ${width} /Height ${height} /BitsPerComponent 1`,
        mask,
      ),
    )
  }

  for (const [index, content] of pages.entries()) {
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(pageWidth)} ${number(pageHeight)}] /Resources 5 0 R /Contents ${firstPage + index * 2 + 1} 0 R >>`,
    )
    add(await createStream('', encoder.encode(content)))
  }

  const parts: Uint8Array[] = [encoder.encode('%PDF-1.4\n%âãÏÓ\n')]
  const offsets: number[] = []
  let position = parts[0].length

  objects.forEach((content, index) => {
    const part = concat([
      encoder.encode(`${index + 1} 0 obj\n`),
      content,
      encoder.encode('\nendobj\n'),
    ])

    offsets.push(position)
    position += part.length
    parts.push(part)
  })
  parts.push(
    encoder.encode(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${position}\n%%EOF\n`,
    ),
  )

  return concat(parts)
}
