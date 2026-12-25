export interface GanttShapeStyle {
  fill?: string
  stroke?: string
  strokeWidth?: number
  dash?: readonly number[]
  opacity?: number
}

/** `M`, `L`, `Q` and `Z` with absolute coordinates. */
export type GanttPathCommand = readonly ['M' | 'L' | 'Q' | 'Z', ...number[]]

export type GanttShape =
  | ({ type: 'path'; commands: readonly GanttPathCommand[] } & GanttShapeStyle)
  | {
      type: 'text'
      x: number

      /** Baseline of the text. */
      y: number
      text: string
      size: number
      color: string
      bold?: boolean
      anchor?: 'start' | 'middle' | 'end'
    }

/** Drawing of a chart, independent of the format it is written in. */
export interface GanttScene {
  width: number

  /** Repeated on every page. */
  header: GanttShape[]
  headerHeight: number

  /** Drawn from `y = 0` below the header. */
  body: GanttShape[]
  bodyHeight: number

  /** Pages are only split between rows. */
  rowHeight: number
  title?: string
}

/** Widths of the characters from space to `~` in Helvetica, in thousandths of the size. */
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

/** Width of a text in Helvetica. Characters outside of ASCII count like a similar letter. */
export function measureText(text: string, size: number, bold = false): number {
  let width = 0

  for (const char of text.normalize('NFD')) {
    const code = char.codePointAt(0)!

    // Accents take no space of their own.
    width += code >= 0x300 && code < 0x370 ? 0 : (WIDTHS[code - 32] ?? (code > 0x2e80 ? 1000 : 556))
  }

  return (width / 1000) * size * (bold ? 1.06 : 1)
}

/** Shortens a text to a width. */
export function fitText(text: string, width: number, size: number, bold = false): string {
  if (measureText(text, size, bold) <= width) {
    return text
  }

  const chars = [...text]

  while (chars.length > 0 && measureText(`${chars.join('')}…`, size, bold) > width) {
    chars.pop()
  }

  return chars.length > 0 ? `${chars.join('').trimEnd()}…` : ''
}

export function rect(
  x: number,
  y: number,
  width: number,
  height: number,
  style: GanttShapeStyle,
  radius = 0,
): GanttShape {
  const r = Math.min(radius, width / 2, height / 2)
  const [right, bottom] = [x + width, y + height]

  return {
    type: 'path',
    ...style,
    commands:
      r <= 0
        ? [['M', x, y], ['L', right, y], ['L', right, bottom], ['L', x, bottom], ['Z']]
        : [
            ['M', x + r, y],
            ['L', right - r, y],
            ['Q', right, y, right, y + r],
            ['L', right, bottom - r],
            ['Q', right, bottom, right - r, bottom],
            ['L', x + r, bottom],
            ['Q', x, bottom, x, bottom - r],
            ['L', x, y + r],
            ['Q', x, y, x + r, y],
            ['Z'],
          ],
  }
}

export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: GanttShapeStyle,
): GanttShape => ({
  type: 'path',
  commands: [
    ['M', x1, y1],
    ['L', x2, y2],
  ],
  ...style,
})

/** Reads the path of an SVG element with absolute `M`, `L`, `Q` and `Z`. */
export const parsePath = (path: string): GanttPathCommand[] =>
  [...path.matchAll(/([MLQZ])([^MLQZ]*)/g)].map(
    ([, name, values]) =>
      [
        name,
        ...(values.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number),
      ] as unknown as GanttPathCommand,
  )

/** Mirrors shapes for languages that are written from right to left. */
export const mirrorShapes = (shapes: readonly GanttShape[], width: number): GanttShape[] =>
  shapes.map((shape) =>
    shape.type === 'text'
      ? {
          ...shape,
          x: width - shape.x,
          anchor: shape.anchor === 'middle' ? 'middle' : shape.anchor === 'end' ? 'start' : 'end',
        }
      : {
          ...shape,
          commands: shape.commands.map(
            ([name, ...values]) =>
              [
                name,
                ...values.map((value, index) => (index % 2 === 0 ? width - value : value)),
              ] as unknown as GanttPathCommand,
          ),
        },
  )

/** Vertical space a shape takes. */
export function getShapeRange(shape: GanttShape): [top: number, bottom: number] {
  if (shape.type === 'text') {
    return [shape.y - shape.size, shape.y + shape.size * 0.3]
  }

  let top = Infinity
  let bottom = -Infinity

  shape.commands.forEach(([, ...values]) =>
    values.forEach((value, index) => {
      if (index % 2 === 1) {
        top = Math.min(top, value)
        bottom = Math.max(bottom, value)
      }
    }),
  )

  return [top, bottom]
}
