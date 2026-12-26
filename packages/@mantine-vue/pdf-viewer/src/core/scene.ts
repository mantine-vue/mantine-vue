import type {
  PdfAnnotation,
  PdfAnnotationStyle,
  PdfLineEnding,
  PdfMeasurementKind,
  PdfMeasurementScale,
  PdfPoint,
  PdfRect,
} from '../types'
import { distance, getBounds, getCenter, inflate } from './geometry'

/** Step of a path in the coordinates of a page. */
export type PdfPathSegment =
  | ['M', number, number]
  | ['L', number, number]
  | ['C', number, number, number, number, number, number]
  | ['Z']

export interface PdfPathShape {
  kind: 'path'
  segments: PdfPathSegment[]
  stroke: string | null
  fill: string | null
  strokeWidth: number
  dash: number[] | null
  opacity: number

  /** Whether the text below stays readable. */
  multiply?: boolean
}

export interface PdfTextShape {
  kind: 'text'
  rect: PdfRect
  text: string
  color: string
  fontSize: number
  fontFamily: PdfAnnotationStyle['fontFamily']
  bold: boolean
  italic: boolean
  align: PdfAnnotationStyle['align']
  verticalAlign: 'top' | 'middle'

  /** Whether long lines are wrapped. */
  wrap: boolean
  opacity: number
  padding: number
}

export interface PdfImageShape {
  kind: 'image'
  rect: PdfRect
  image: string
  opacity: number
}

export type PdfShape = PdfPathShape | PdfTextShape | PdfImageShape

export const DEFAULT_ANNOTATION_STYLE: PdfAnnotationStyle = {
  color: '#e03131',
  fill: null,
  opacity: 1,
  strokeWidth: 2,
  dash: null,
  cloudy: false,
  lineEndings: ['none', 'none'],
  fontSize: 14,
  fontFamily: 'sans',
  bold: false,
  italic: false,
  align: 'left',
}

/** Height of a line of text, relative to the size of the font. */
export const LINE_HEIGHT = 1.25

/** Size of the icon of a note in points. */
export const NOTE_SIZE = 20

/** Control points of a circle made of four curves. */
const KAPPA = 0.5522847498

export function rectSegments({ x, y, width, height }: PdfRect): PdfPathSegment[] {
  return [
    ['M', x, y],
    ['L', x + width, y],
    ['L', x + width, y + height],
    ['L', x, y + height],
    ['Z'],
  ]
}

export function ellipseSegments({ x, y, width, height }: PdfRect): PdfPathSegment[] {
  const rx = width / 2
  const ry = height / 2
  const cx = x + rx
  const cy = y + ry
  const kx = rx * KAPPA
  const ky = ry * KAPPA

  return [
    ['M', cx + rx, cy],
    ['C', cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry],
    ['C', cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy],
    ['C', cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry],
    ['C', cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy],
    ['Z'],
  ]
}

const lineSegments = (points: PdfPoint[], closed = false): PdfPathSegment[] => [
  ...points.map(({ x, y }, index): PdfPathSegment => [index === 0 ? 'M' : 'L', x, y]),
  ...(closed ? ([['Z']] as PdfPathSegment[]) : []),
]

/** Smooth line through the points of a pen. */
export function smoothSegments(points: PdfPoint[]): PdfPathSegment[] {
  if (points.length === 1) {
    const [{ x, y }] = points as [PdfPoint]

    return [
      ['M', x, y],
      ['L', x + 0.01, y],
    ]
  }

  if (points.length < 3) {
    return lineSegments(points)
  }

  const segments: PdfPathSegment[] = [['M', points[0]!.x, points[0]!.y]]

  for (let index = 0; index < points.length - 1; index += 1) {
    const before = points[Math.max(0, index - 1)]!
    const start = points[index]!
    const end = points[index + 1]!
    const after = points[Math.min(points.length - 1, index + 2)]!

    segments.push([
      'C',
      start.x + (end.x - before.x) / 6,
      start.y + (end.y - before.y) / 6,
      end.x - (after.x - start.x) / 6,
      end.y - (after.y - start.y) / 6,
      end.x,
      end.y,
    ])
  }

  return segments
}

/** Outline of a closed shape drawn as a cloud, with bumps that point to the outside. */
export function cloudSegments(points: PdfPoint[], strokeWidth: number): PdfPathSegment[] {
  const size = 6 + strokeWidth * 2
  const area = points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length]!

    return sum + point.x * next.y - next.x * point.y
  }, 0)
  const side = area >= 0 ? 1 : -1
  const segments: PdfPathSegment[] = []

  points.forEach((start, index) => {
    const end = points[(index + 1) % points.length]!
    const length = distance(start, end)
    const count = Math.max(1, Math.round(length / size))
    const dx = (end.x - start.x) / count
    const dy = (end.y - start.y) / count

    if (segments.length === 0) {
      segments.push(['M', start.x, start.y])
    }

    for (let step = 0; step < count; step += 1) {
      const from = { x: start.x + dx * step, y: start.y + dy * step }
      const to = { x: from.x + dx, y: from.y + dy }
      const bump = { x: dy * 0.65 * side, y: -dx * 0.65 * side }

      segments.push([
        'C',
        from.x + bump.x,
        from.y + bump.y,
        to.x + bump.x,
        to.y + bump.y,
        to.x,
        to.y,
      ])
    }
  })

  return segments
}

function endingShape(
  ending: PdfLineEnding,
  tip: PdfPoint,
  from: PdfPoint,
  style: PdfAnnotationStyle,
): PdfPathShape | null {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x)
  const size = 4 + style.strokeWidth * 3
  const at = (along: number, across: number) => ({
    x: tip.x + along * Math.cos(angle) - across * Math.sin(angle),
    y: tip.y + along * Math.sin(angle) + across * Math.cos(angle),
  })
  const base = {
    kind: 'path' as const,
    stroke: style.color,
    fill: style.color,
    strokeWidth: style.strokeWidth,
    dash: null,
    opacity: style.opacity,
  }
  const half = size / 2

  switch (ending) {
    case 'arrow':
      return {
        ...base,
        fill: null,
        segments: lineSegments([at(-size, half), tip, at(-size, -half)]),
      }
    case 'closedArrow':
      return { ...base, segments: lineSegments([at(-size, half), tip, at(-size, -half)], true) }
    case 'circle':
      return {
        ...base,
        segments: ellipseSegments({ x: tip.x - half, y: tip.y - half, width: size, height: size }),
      }
    case 'square':
      return {
        ...base,
        segments: lineSegments(
          [at(-half, half), at(half, half), at(half, -half), at(-half, -half)],
          true,
        ),
      }
    case 'diamond':
      return {
        ...base,
        segments: lineSegments([at(-half, 0), at(0, half), at(half, 0), at(0, -half)], true),
      }
    case 'butt':
      return { ...base, fill: null, segments: lineSegments([at(0, half), at(0, -half)]) }
    default:
      return null
  }
}

/* Measurements */

export function getMeasuredValue(
  kind: PdfMeasurementKind,
  points: PdfPoint[],
  scale: PdfMeasurementScale,
) {
  if (kind === 'area') {
    const area = Math.abs(
      points.reduce((sum, point, index) => {
        const next = points[(index + 1) % points.length]!

        return sum + point.x * next.y - next.x * point.y
      }, 0) / 2,
    )

    return area * scale.factor ** 2
  }

  return (
    points.slice(1).reduce((sum, point, index) => sum + distance(points[index]!, point), 0) *
    scale.factor
  )
}

export const formatMeasurement = (
  kind: PdfMeasurementKind,
  value: number,
  scale: PdfMeasurementScale,
) => `${value.toFixed(scale.precision)} ${scale.unit}${kind === 'area' ? '²' : ''}`

/** Text of a measurement, such as `12.50 m`. */
export function getMeasurementText({ measurement, paths }: PdfAnnotation) {
  return measurement && paths?.[0]
    ? formatMeasurement(
        measurement.kind,
        getMeasuredValue(measurement.kind, paths[0], measurement.scale),
        measurement.scale,
      )
    : ''
}

/* Shapes of annotations */

function markupShapes({ type, rects = [], style }: PdfAnnotation): PdfShape[] {
  const base = {
    kind: 'path' as const,
    dash: null,
    opacity: style.opacity,
  }

  if (type === 'highlight') {
    return [
      {
        ...base,
        segments: rects.flatMap(rectSegments),
        stroke: null,
        fill: style.color,
        strokeWidth: 0,
        multiply: true,
      },
    ]
  }

  return rects.map((rect) => {
    const strokeWidth = Math.max(0.75, Math.min(rect.height * 0.07, 3))
    const y = type === 'strikeout' ? rect.y + rect.height * 0.42 : rect.y + strokeWidth

    if (type === 'squiggly') {
      const step = Math.max(2, rect.height * 0.12)
      const points: PdfPoint[] = []

      for (let x = rect.x, index = 0; x <= rect.x + rect.width; x += step, index += 1) {
        points.push({ x, y: y + (index % 2 === 0 ? 0 : step) })
      }

      return {
        ...base,
        segments: lineSegments(points),
        stroke: style.color,
        fill: null,
        strokeWidth: strokeWidth * 0.75,
      }
    }

    return {
      ...base,
      segments: lineSegments([
        { x: rect.x, y },
        { x: rect.x + rect.width, y },
      ]),
      stroke: style.color,
      fill: null,
      strokeWidth,
    }
  })
}

function noteShapes({ rect, style }: PdfAnnotation): PdfShape[] {
  const { x, y } = rect
  const s = rect.width / 20
  const point = (px: number, py: number) => [x + px * s, y + py * s] as const
  const lines = [14, 11, 8].map((py, index): PdfPathSegment[] => [
    ['M', ...point(5, py)],
    ['L', ...point(index === 2 ? 11 : 15, py)],
  ])

  return [
    {
      kind: 'path',
      segments: [
        ['M', ...point(2, 18)],
        ['L', ...point(18, 18)],
        ['L', ...point(18, 5)],
        ['L', ...point(10, 5)],
        ['L', ...point(6, 1)],
        ['L', ...point(6, 5)],
        ['L', ...point(2, 5)],
        ['Z'],
      ],
      stroke: '#343a40',
      fill: style.color,
      strokeWidth: 0.8 * s,
      dash: null,
      opacity: style.opacity,
    },
    {
      kind: 'path',
      segments: lines.flat(),
      stroke: '#343a40',
      fill: null,
      strokeWidth: 0.9 * s,
      dash: null,
      opacity: style.opacity,
    },
  ]
}

function textShape(annotation: PdfAnnotation, overrides: Partial<PdfTextShape> = {}): PdfTextShape {
  const { rect, text = '', style } = annotation

  return {
    kind: 'text',
    rect,
    text,
    color: style.color,
    fontSize: style.fontSize,
    fontFamily: style.fontFamily,
    bold: style.bold,
    italic: style.italic,
    align: style.align,
    verticalAlign: 'top',
    wrap: true,
    opacity: style.opacity,
    padding: 2 + (style.fill ? 2 : 0),
    ...overrides,
  }
}

/**
 * Everything an annotation consists of, before its rotation. The screen and the saved document
 * are drawn from the same shapes, so that both look alike.
 */
export function getAnnotationShapes(annotation: PdfAnnotation): PdfShape[] {
  const { type, rect, style, paths = [], image } = annotation
  const stroke = {
    kind: 'path' as const,
    stroke: style.strokeWidth > 0 ? style.color : null,
    fill: style.fill,
    strokeWidth: style.strokeWidth,
    dash: style.dash,
    opacity: style.opacity,
  }
  // Lines are centered on the outline. It is moved inwards to stay within the bounds.
  const inner = inflate(rect, -style.strokeWidth / 2)

  switch (type) {
    case 'highlight':
    case 'underline':
    case 'strikeout':
    case 'squiggly':
      return markupShapes(annotation)
    case 'ink':
      return [{ ...stroke, fill: null, segments: paths.flatMap(smoothSegments) }]
    case 'rectangle':
      return [
        {
          ...stroke,
          segments: style.cloudy
            ? cloudSegments(
                [
                  { x: inner.x + 4, y: inner.y + 4 },
                  { x: inner.x + inner.width - 4, y: inner.y + 4 },
                  { x: inner.x + inner.width - 4, y: inner.y + inner.height - 4 },
                  { x: inner.x + 4, y: inner.y + inner.height - 4 },
                ],
                style.strokeWidth,
              )
            : rectSegments(inner),
        },
      ]
    case 'ellipse':
      return [{ ...stroke, segments: ellipseSegments(inner) }]
    case 'line':
    case 'polyline':
    case 'polygon': {
      const points = paths[0] ?? []

      if (points.length < 2) {
        return []
      }

      const isClosed = type === 'polygon'
      const shapes: (PdfShape | null)[] = [
        {
          ...stroke,
          fill: isClosed ? style.fill : null,
          segments:
            isClosed && style.cloudy
              ? cloudSegments(points, style.strokeWidth)
              : lineSegments(points, isClosed),
        },
      ]

      if (!isClosed) {
        shapes.push(
          endingShape(style.lineEndings[0], points[0]!, points[1]!, style),
          endingShape(style.lineEndings[1], points.at(-1)!, points.at(-2)!, style),
        )
      }

      if (annotation.measurement) {
        shapes.push(...measurementLabel(annotation, points))
      }

      return shapes.filter((shape) => shape !== null)
    }
    case 'note':
      return noteShapes(annotation)
    case 'text':
      return [
        ...(style.fill
          ? [
              {
                ...stroke,
                stroke: null,
                strokeWidth: 0,
                dash: null,
                segments: rectSegments(rect),
              } satisfies PdfShape,
            ]
          : []),
        textShape(annotation),
      ]
    case 'stamp':
      return image
        ? [{ kind: 'image', rect, image, opacity: style.opacity }]
        : [
            {
              ...stroke,
              segments: rectSegments(inflate(rect, -Math.max(1, style.strokeWidth))),
            },
            textShape(annotation, {
              align: 'center',
              verticalAlign: 'middle',
              wrap: false,
              fontSize: getStampFontSize(annotation),
              bold: true,
            }),
          ]
    case 'image':
    case 'signature':
      return image ? [{ kind: 'image', rect, image, opacity: style.opacity }] : []
    case 'redaction':
      return (annotation.rects ?? [rect]).map((area) => ({
        ...stroke,
        stroke: style.color,
        strokeWidth: 1,
        dash: null,
        fill: null,
        segments: rectSegments(area),
      }))
    default:
      return []
  }
}

/** Largest size of the text that fits a stamp. Capitals of a bold font are about 0.7 em wide. */
function getStampFontSize({ rect, text = '' }: PdfAnnotation) {
  return Math.max(
    4,
    Math.min(rect.height * 0.5, ((rect.width - 12) / Math.max(1, text.length)) * 1.35),
  )
}

function measurementLabel(annotation: PdfAnnotation, points: PdfPoint[]): PdfShape[] {
  const text = getMeasurementText(annotation)
  const { fontSize } = annotation.style
  const width = text.length * fontSize * 0.56 + 6
  const height = fontSize * LINE_HEIGHT + 2
  const anchor =
    annotation.measurement!.kind === 'area'
      ? getCenter(getBounds(points))
      : {
          x:
            (points[Math.floor((points.length - 1) / 2)]!.x +
              points[Math.ceil((points.length - 1) / 2)]!.x) /
            2,
          y:
            (points[Math.floor((points.length - 1) / 2)]!.y +
              points[Math.ceil((points.length - 1) / 2)]!.y) /
            2,
        }
  const rect = { x: anchor.x - width / 2, y: anchor.y - height / 2, width, height }

  return [
    {
      kind: 'path',
      segments: rectSegments(rect),
      stroke: null,
      fill: '#ffffff',
      strokeWidth: 0,
      dash: null,
      opacity: 0.85,
    },
    textShape(annotation, {
      rect,
      text,
      align: 'center',
      verticalAlign: 'middle',
      wrap: false,
      padding: 0,
      opacity: 1,
    }),
  ]
}

/** `d` attribute of an SVG path. */
export const toSvgPath = (segments: PdfPathSegment[]) =>
  segments
    .map(([command, ...values]) => command + values.map((v) => +v.toFixed(3)).join(' '))
    .join('')

/** Bounds of an annotation that is defined by points, including its line and line endings. */
export function getPathBounds(paths: PdfPoint[][], style: PdfAnnotationStyle): PdfRect {
  const hasEndings = style.lineEndings.some((ending) => ending !== 'none')
  const margin =
    style.strokeWidth / 2 + (hasEndings ? 4 + style.strokeWidth * 3 : 0) + (style.cloudy ? 8 : 0)

  return inflate(getBounds(paths.flat()), margin)
}
