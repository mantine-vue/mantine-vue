import type { PdfPoint } from '../types'

export interface PdfSignatureImage {
  /** Data URL of a PNG with a transparent background. */
  image: string
  width: number
  height: number
}

export interface PdfInkPoint extends PdfPoint {
  /** From `0` to `1`, `0.5` for devices that do not report it. */
  pressure?: number
}

/** Draws one line with smooth corners. A single point becomes a dot. */
export function drawInkLine(
  context: CanvasRenderingContext2D,
  points: readonly PdfInkPoint[],
  width: number,
) {
  const [first] = points

  if (!first) {
    return
  }

  context.lineCap = 'round'
  context.lineJoin = 'round'

  if (points.length === 1) {
    context.beginPath()
    context.arc(first.x, first.y, width * 0.7, 0, Math.PI * 2)
    context.fill()
    return
  }

  let previous: PdfPoint = first

  for (let index = 1; index < points.length; index += 1) {
    const point = points[index]!
    const next = points[index + 1]
    const middle = next ? { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 } : point

    context.beginPath()
    context.lineWidth = width * (0.6 + (point.pressure ?? 0.5) * 0.8)
    context.moveTo(previous.x, previous.y)
    context.quadraticCurveTo(point.x, point.y, middle.x, middle.y)
    context.stroke()
    previous = middle
  }
}

/** Removes the empty space around a drawing. `null` if there is nothing. */
export function trimCanvas(canvas: HTMLCanvasElement, margin = 4): PdfSignatureImage | null {
  const { width, height } = canvas
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
  let [left, top, right, bottom] = [width, height, -1, -1]

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3]! > 8) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
  }

  if (right === -1) {
    return null
  }

  const result = document.createElement('canvas')

  result.width = right - left + 1 + margin * 2
  result.height = bottom - top + 1 + margin * 2
  result.getContext('2d')!.drawImage(canvas, margin - left, margin - top)

  return { image: result.toDataURL('image/png'), width: result.width, height: result.height }
}

/** Fonts that look like handwriting on common systems. */
export const SIGNATURE_FONTS = [
  '"Segoe Script", "Snell Roundhand", "Dancing Script", cursive',
  '"Brush Script MT", "Savoye LET", "Apple Chancery", cursive',
  '"Bradley Hand", "Ink Free", "Comic Sans MS", cursive',
]

export function createTypedSignature(
  text: string,
  { font = SIGNATURE_FONTS[0]!, color = '#1a1a1a' }: { font?: string; color?: string } = {},
): PdfSignatureImage | null {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  const size = 96

  if (!context || !text.trim()) {
    return null
  }

  context.font = `${size}px ${font}`
  // Letters with a swing reach beyond their width.
  canvas.width = Math.min(4000, Math.ceil(context.measureText(text).width) + size)
  canvas.height = size * 2
  context.font = `${size}px ${font}`
  context.fillStyle = color
  context.textBaseline = 'middle'
  context.fillText(text, size / 2, size)

  return trimCanvas(canvas)
}

/** Makes the paper of a photographed or scanned signature transparent. */
export async function createUploadedSignature(file: Blob): Promise<PdfSignatureImage | null> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')

  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))

  const context = canvas.getContext('2d')!

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  const { data } = image

  for (let index = 0; index < data.length; index += 4) {
    const light = data[index]! * 0.299 + data[index + 1]! * 0.587 + data[index + 2]! * 0.114

    if (light > 170) {
      data[index + 3] = Math.round((data[index + 3]! * Math.max(0, 230 - light)) / 60)
    }
  }

  context.putImageData(image, 0, 0)

  return trimCanvas(canvas)
}
