import type { PdfPoint, PdfRect, PdfRotation } from '../types'

/** Affine transformation `[a, b, c, d, e, f]`, as in PDF, SVG and canvas. */
export type PdfMatrix = [number, number, number, number, number, number]

export const IDENTITY: PdfMatrix = [1, 0, 0, 1, 0, 0]

/** Applies `b` first and `a` after it. */
export const multiply = (a: PdfMatrix, b: PdfMatrix): PdfMatrix => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
]

export const applyMatrix = (m: PdfMatrix, { x, y }: PdfPoint): PdfPoint => ({
  x: m[0] * x + m[2] * y + m[4],
  y: m[1] * x + m[3] * y + m[5],
})

export function invertMatrix(m: PdfMatrix): PdfMatrix {
  const determinant = m[0] * m[3] - m[1] * m[2] || 1

  return [
    m[3] / determinant,
    -m[1] / determinant,
    -m[2] / determinant,
    m[0] / determinant,
    (m[2] * m[5] - m[3] * m[4]) / determinant,
    (m[1] * m[4] - m[0] * m[5]) / determinant,
  ]
}

export const normalizeRotation = (degrees: number): PdfRotation =>
  ((((Math.round(degrees / 90) * 90) % 360) + 360) % 360) as PdfRotation

export const normalizeAngle = (degrees: number) => ((degrees % 360) + 360) % 360

/** Size of a page on the screen at a scale of 1. */
export const getRotatedSize = (box: { width: number; height: number }, rotation: number) =>
  normalizeRotation(rotation) % 180 === 0
    ? { width: box.width, height: box.height }
    : { width: box.height, height: box.width }

/**
 * Transformation from the coordinates of a page to pixels, with the origin at the top left of the
 * visible box.
 */
export function getPageMatrix(box: PdfRect, rotation: number, scale: number): PdfMatrix {
  const { x, y, width, height } = box

  switch (normalizeRotation(rotation)) {
    case 90:
      return [0, scale, scale, 0, -y * scale, -x * scale]
    case 180:
      return [-scale, 0, 0, scale, (x + width) * scale, -y * scale]
    case 270:
      return [0, -scale, -scale, 0, (y + height) * scale, (x + width) * scale]
    default:
      return [scale, 0, 0, -scale, -x * scale, (y + height) * scale]
  }
}

export function getBounds(points: Iterable<PdfPoint>): PdfRect {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const { x, y } of points) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }

  return minX > maxX
    ? { x: 0, y: 0, width: 0, height: 0 }
    : { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export const getCorners = ({ x, y, width, height }: PdfRect): PdfPoint[] => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
]

export const getCenter = ({ x, y, width, height }: PdfRect): PdfPoint => ({
  x: x + width / 2,
  y: y + height / 2,
})

export const transformRect = (matrix: PdfMatrix, rect: PdfRect): PdfRect =>
  getBounds(getCorners(rect).map((point) => applyMatrix(matrix, point)))

export const unionRects = (rects: PdfRect[]): PdfRect =>
  getBounds(rects.flatMap((rect) => getCorners(rect)))

export const intersects = (a: PdfRect, b: PdfRect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

export const containsRect = (outer: PdfRect, inner: PdfRect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height

export const containsPoint = ({ x, y, width, height }: PdfRect, point: PdfPoint) =>
  point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height

export const inflate = ({ x, y, width, height }: PdfRect, by: number): PdfRect => ({
  x: x - by,
  y: y - by,
  width: Math.max(0, width + by * 2),
  height: Math.max(0, height + by * 2),
})

/** Clockwise rotation around a point, as seen on an upright page. */
export function rotatePoint(point: PdfPoint, center: PdfPoint, degrees: number): PdfPoint {
  const angle = (-degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const dx = point.x - center.x
  const dy = point.y - center.y

  return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos }
}

/** Matrix of a clockwise rotation around a point. */
export function getRotationMatrix(center: PdfPoint, degrees: number): PdfMatrix {
  const angle = (-degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return [
    cos,
    sin,
    -sin,
    cos,
    center.x - center.x * cos + center.y * sin,
    center.y - center.x * sin - center.y * cos,
  ]
}

/** Bounds of a rotated rectangle. */
export const getRotatedBounds = (rect: PdfRect, degrees = 0) =>
  degrees % 360 === 0
    ? rect
    : getBounds(getCorners(rect).map((corner) => rotatePoint(corner, getCenter(rect), degrees)))

export const distance = (a: PdfPoint, b: PdfPoint) => Math.hypot(b.x - a.x, b.y - a.y)

/** Distance of a point to a line between two others. */
export function distanceToSegment(point: PdfPoint, a: PdfPoint, b: PdfPoint) {
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  const t =
    length === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / length),
        )

  return distance(point, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) })
}

/** Moves the end of a line so that it is horizontal, vertical or diagonal. */
export function snapToAngle(start: PdfPoint, end: PdfPoint, step = 45): PdfPoint {
  const length = distance(start, end)
  const angle = Math.atan2(end.y - start.y, end.x - start.x)
  const snapped = (Math.round((angle * 180) / Math.PI / step) * step * Math.PI) / 180

  return { x: start.x + length * Math.cos(snapped), y: start.y + length * Math.sin(snapped) }
}

/**
 * Joins the rectangles of a selection into one for each line. Browsers report one for every piece
 * of text, and pieces overlap.
 */
export function mergeLineRects(rects: PdfRect[], vertical = false): PdfRect[] {
  const start = (rect: PdfRect) => (vertical ? rect.x : rect.y)
  const size = (rect: PdfRect) => (vertical ? rect.width : rect.height)
  const lines: PdfRect[] = []

  rects
    .filter(({ width, height }) => width > 0.1 && height > 0.1)
    .forEach((rect) => {
      const line = lines.find((other) => {
        const overlap =
          Math.min(start(rect) + size(rect), start(other) + size(other)) -
          Math.max(start(rect), start(other))
        const gap = vertical
          ? Math.max(rect.y - (other.y + other.height), other.y - (rect.y + rect.height))
          : Math.max(rect.x - (other.x + other.width), other.x - (rect.x + rect.width))

        return overlap > Math.min(size(rect), size(other)) * 0.6 && gap < size(rect) * 1.5
      })

      if (line) {
        Object.assign(line, unionRects([line, rect]))
      } else {
        lines.push({ ...rect })
      }
    })

  return lines
}

/** Largest rectangle of the same shape in the middle of another one. */
export function fitInto(
  size: { width: number; height: number },
  rect: PdfRect,
  margin = 0,
): PdfRect {
  const scale = Math.min(
    Math.max(1, rect.width - margin * 2) / Math.max(1, size.width),
    Math.max(1, rect.height - margin * 2) / Math.max(1, size.height),
  )
  const width = size.width * scale
  const height = size.height * scale

  return {
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + (rect.height - height) / 2,
    width,
    height,
  }
}

/**
 * Style of a layer with HTML elements on top of a page. It has the size of the whole page as it is
 * stored, and is moved and rotated to the visible part.
 */
export function getLayerStyle(visible: PdfRect, rotation: number, scale: number, full: PdfRect) {
  const toPage: PdfMatrix = [1 / scale, 0, 0, -1 / scale, full.x, full.y + full.height]
  const matrix = multiply(getPageMatrix(visible, rotation, scale), toPage)

  return {
    width: `${full.width * scale}px`,
    height: `${full.height * scale}px`,
    transform: `matrix(${matrix.map((value) => +value.toFixed(5)).join(', ')})`,
    '--total-scale-factor': String(scale),
  }
}
