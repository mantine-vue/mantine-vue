import type {
  PdfAnnotation,
  PdfAnnotationInput,
  PdfAnnotationType,
  PdfPoint,
  PdfRect,
} from '../types'
import {
  containsPoint,
  distanceToSegment,
  getCenter,
  getRotatedBounds,
  inflate,
  rotatePoint,
  unionRects,
} from './geometry'
import { DEFAULT_ANNOTATION_STYLE, getPathBounds } from './scene'
import { createId } from './utils'

export const MARKUP_TYPES: readonly PdfAnnotationType[] = [
  'highlight',
  'underline',
  'strikeout',
  'squiggly',
]
const PATH_TYPES: readonly PdfAnnotationType[] = ['ink', 'line', 'polyline', 'polygon']
const RESIZABLE_TYPES: readonly PdfAnnotationType[] = [
  'rectangle',
  'ellipse',
  'ink',
  'text',
  'stamp',
  'image',
  'signature',
  'link',
]

export const isMarkup = (type: PdfAnnotationType) => MARKUP_TYPES.includes(type)
export const isPath = (type: PdfAnnotationType) => PATH_TYPES.includes(type)
export const isMovable = ({ type, locked }: PdfAnnotation) =>
  !locked && !isMarkup(type) && type !== 'other'
export const isResizable = (annotation: PdfAnnotation) =>
  !annotation.locked && RESIZABLE_TYPES.includes(annotation.type)
export const isRotatable = ({ type, locked }: PdfAnnotation) =>
  !locked && ['text', 'stamp', 'image', 'signature'].includes(type)

/** Bounds of what an annotation consists of. */
function getAnnotationRect(
  { paths, rects, rect, type }: PdfAnnotation,
  style = DEFAULT_ANNOTATION_STYLE,
) {
  if (isPath(type) && paths?.length) {
    return getPathBounds(paths, style)
  }

  return rects?.length ? unionRects(rects) : rect
}

/** Completes the values of a new annotation. */
export function createAnnotation(
  input: PdfAnnotationInput,
  defaults: Partial<PdfAnnotation['style']> = {},
): PdfAnnotation {
  const now = new Date().toISOString()
  const style = { ...DEFAULT_ANNOTATION_STYLE, ...defaults, ...input.style }
  const annotation: PdfAnnotation = {
    id: createId('annotation'),
    rect: { x: 0, y: 0, width: 0, height: 0 },
    createdAt: now,
    modifiedAt: now,
    ...input,
    style,
  }

  return { ...annotation, rect: getAnnotationRect(annotation, style) }
}

export function updateAnnotation(
  annotation: PdfAnnotation,
  {
    style,
    ...changes
  }: Partial<Omit<PdfAnnotation, 'style'>> & {
    style?: Partial<PdfAnnotation['style']>
  },
): PdfAnnotation {
  const next: PdfAnnotation = {
    ...annotation,
    ...changes,
    modifiedAt: new Date().toISOString(),
    style: { ...annotation.style, ...style },
  }

  return { ...next, rect: getAnnotationRect(next, next.style) }
}

export function moveAnnotation(annotation: PdfAnnotation, dx: number, dy: number): PdfAnnotation {
  const move = <T extends PdfPoint>(point: T): T => ({ ...point, x: point.x + dx, y: point.y + dy })

  return updateAnnotation(annotation, {
    rect: move(annotation.rect),
    ...(annotation.paths ? { paths: annotation.paths.map((path) => path.map(move)) } : undefined),
    ...(annotation.rects ? { rects: annotation.rects.map(move) } : undefined),
  })
}

/** Fits an annotation into other bounds. */
export function resizeAnnotation(annotation: PdfAnnotation, rect: PdfRect): PdfAnnotation {
  const from = annotation.rect
  const scaleX = from.width === 0 ? 1 : rect.width / from.width
  const scaleY = from.height === 0 ? 1 : rect.height / from.height

  return updateAnnotation(annotation, {
    rect,
    ...(annotation.paths
      ? {
          paths: annotation.paths.map((path) =>
            path.map(({ x, y }) => ({
              x: rect.x + (x - from.x) * scaleX,
              y: rect.y + (y - from.y) * scaleY,
            })),
          ),
        }
      : undefined),
  })
}

/** Whether a point is on an annotation. Outlines without a fill can be clicked through. */
export function hitTest(annotation: PdfAnnotation, target: PdfPoint, tolerance = 3) {
  const { rect, rotation = 0, paths, rects, style, type } = annotation
  const point = rotation ? rotatePoint(target, getCenter(rect), -rotation) : target

  if (rects?.length) {
    return rects.some((item) => containsPoint(inflate(item, 1), point))
  }

  if (!containsPoint(inflate(rect, tolerance), point)) {
    return false
  }

  const reach = tolerance + style.strokeWidth / 2

  if (paths?.length) {
    const isNear = paths.some((path) =>
      path.length === 1
        ? distanceToSegment(point, path[0]!, path[0]!) <= reach
        : path.some((start, index) => {
            const end = path[index + 1] ?? (type === 'polygon' ? path[0] : undefined)

            return !!end && distanceToSegment(point, start, end) <= reach
          }),
    )

    return (
      isNear ||
      (type === 'polygon' && !!(style.fill || annotation.measurement) && isInside(paths[0]!, point))
    )
  }

  if ((type === 'rectangle' || type === 'ellipse') && !style.fill) {
    if (type === 'ellipse') {
      const center = getCenter(rect)
      const radius = Math.hypot(
        (point.x - center.x) / (rect.width / 2 || 1),
        (point.y - center.y) / (rect.height / 2 || 1),
      )

      return Math.abs(radius - 1) * Math.min(rect.width, rect.height) * 0.5 <= reach + 2
    }

    return !containsPoint(inflate(rect, -reach - 2), point)
  }

  return true
}

function isInside(polygon: PdfPoint[], { x, y }: PdfPoint) {
  let inside = false

  for (
    let index = 0, previous = polygon.length - 1;
    index < polygon.length;
    previous = index, index += 1
  ) {
    const a = polygon[index]!
    const b = polygon[previous]!

    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside
    }
  }

  return inside
}

/** Bounds on the page, including the rotation. */
export const getVisibleBounds = ({ rect, rotation }: PdfAnnotation) =>
  getRotatedBounds(rect, rotation)

/**
 * Removes the parts of ink lines below an eraser. Returns `null` when nothing was hit, and an
 * empty list when nothing is left.
 */
export function eraseInk(
  paths: PdfPoint[][],
  point: PdfPoint,
  radius: number,
): PdfPoint[][] | null {
  let hit = false
  const result: PdfPoint[][] = []

  for (const path of paths) {
    let current: PdfPoint[] = []

    path.forEach((item, index) => {
      const next = path[index + 1]
      const isErased =
        Math.hypot(item.x - point.x, item.y - point.y) <= radius ||
        (!!next && distanceToSegment(point, item, next) <= radius)

      if (isErased) {
        hit = true

        if (current.length > 1) {
          result.push(current)
        }

        current = []
      } else {
        current.push(item)
      }
    })

    if (current.length > 1) {
      result.push(current)
    }
  }

  return hit ? result : null
}

/** Removes points that do not change a line, which makes ink a fraction of its size. */
export function simplifyPath(points: PdfPoint[], tolerance = 0.3): PdfPoint[] {
  if (points.length < 3) {
    return points
  }

  const keep = new Set([0, points.length - 1])
  const stack: [number, number][] = [[0, points.length - 1]]

  while (stack.length > 0) {
    const [first, last] = stack.pop()!
    let furthest = 0
    let position = 0

    for (let index = first + 1; index < last; index += 1) {
      const away = distanceToSegment(points[index]!, points[first]!, points[last]!)

      if (away > furthest) {
        furthest = away
        position = index
      }
    }

    if (furthest > tolerance) {
      keep.add(position)
      stack.push([first, position], [position, last])
    }
  }

  return points.filter((_, index) => keep.has(index))
}

export interface PdfAnnotationFilter {
  types?: PdfAnnotationType[]
  authors?: string[]
  statuses?: NonNullable<PdfAnnotation['status']>[]
  text?: string

  /** Colors as `#rrggbb`. */
  colors?: string[]
}

export function matchesFilter(annotation: PdfAnnotation, filter: PdfAnnotationFilter) {
  const query = filter.text?.trim().toLowerCase()

  return (
    (!filter.types?.length || filter.types.includes(annotation.type)) &&
    (!filter.authors?.length || filter.authors.includes(annotation.author ?? '')) &&
    (!filter.statuses?.length || filter.statuses.includes(annotation.status ?? 'none')) &&
    (!filter.colors?.length || filter.colors.includes(annotation.style.color)) &&
    (!query ||
      [
        annotation.text,
        annotation.markedText,
        annotation.author,
        ...(annotation.replies ?? []).flatMap(({ text, author }) => [text, author]),
      ].some((text) => text?.toLowerCase().includes(query)))
  )
}

/** Whether the look of an annotation stays as it is in the file, since it cannot be recreated. */
export const keepsAppearance = ({ type, image, origin, hasAppearance }: PdfAnnotation) =>
  !!origin && !!hasAppearance && !image && ['stamp', 'image', 'signature'].includes(type)
