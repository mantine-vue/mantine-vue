import type { GanttScene, GanttShape } from './scene'
import { escapeXml } from './xml'

const FONT = "Helvetica, Arial, 'Noto Sans', sans-serif"

const round = (value: number) => Math.round(value * 100) / 100

function writeShape(shape: GanttShape) {
  if (shape.type === 'text') {
    const { x, y, text, size, color, bold, anchor } = shape

    return `<text x="${round(x)}" y="${round(y)}" font-size="${round(size)}" fill="${color}"${bold ? ' font-weight="700"' : ''}${anchor && anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}>${escapeXml(text)}</text>`
  }

  const { commands, fill, stroke, strokeWidth = 1, dash, opacity } = shape
  const path = commands.map(([name, ...values]) => `${name}${values.map(round).join(' ')}`).join('')

  return `<path d="${path}" fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${strokeWidth}"` : ''}${dash ? ` stroke-dasharray="${dash.join(' ')}"` : ''}${opacity !== undefined ? ` opacity="${opacity}"` : ''}/>`
}

/** Writes a chart as one SVG image. */
export function sceneToSvg(scene: GanttScene): string {
  const height = scene.headerHeight + scene.bodyHeight

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${round(scene.width)}" height="${round(height)}" viewBox="0 0 ${round(scene.width)} ${round(height)}" font-family="${escapeXml(FONT)}">${scene.title ? `<title>${escapeXml(scene.title)}</title>` : ''}<rect width="100%" height="100%" fill="#ffffff"/><g transform="translate(0 ${round(scene.headerHeight)})">${scene.body.map(writeShape).join('')}</g><g>${scene.header.map(writeShape).join('')}</g></svg>`
}

/** Largest side of a canvas that all browsers support. */
const MAX_CANVAS = 16_000

/** Draws a chart as a PNG image. Needs a browser. */
export async function sceneToPng(scene: GanttScene, scale = 2): Promise<Blob> {
  const height = scene.headerHeight + scene.bodyHeight
  const factor = Math.min(scale, MAX_CANVAS / scene.width, MAX_CANVAS / height)
  const url = URL.createObjectURL(new Blob([sceneToSvg(scene)], { type: 'image/svg+xml' }))

  try {
    const image = new Image()

    await new Promise((resolve, reject) => {
      image.addEventListener('load', resolve)
      image.addEventListener('error', () => reject(new Error('The image could not be drawn')))
      image.src = url
    })

    const canvas = document.createElement('canvas')

    canvas.width = Math.ceil(scene.width * factor)
    canvas.height = Math.ceil(height * factor)
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('The image is too large'))),
        'image/png',
      )
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}
