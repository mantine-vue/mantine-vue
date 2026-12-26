import type { PdfTextShape } from './scene'
import { getCanvasFont } from './text'

let context: CanvasRenderingContext2D | null | undefined

/** Width of text on the screen in points. A server has to guess it. */
export function createTextMeasure(
  shape: Pick<PdfTextShape, 'bold' | 'italic' | 'fontFamily' | 'fontSize'>,
) {
  if (context === undefined && typeof document !== 'undefined') {
    context = document.createElement('canvas').getContext('2d')
  }

  return (text: string) => {
    if (!context) {
      return text.length * shape.fontSize * 0.5
    }

    // Measured large, since browsers round the widths of small text.
    context.font = getCanvasFont(shape, 100)

    return (context.measureText(text).width * shape.fontSize) / 100
  }
}
