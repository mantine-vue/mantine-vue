import type { GanttDependencyType } from '../types'

export interface GanttPoint {
  x: number
  y: number
}

export interface GanttLinkGeometry {
  type: GanttDependencyType

  /** Edges of the bars. */
  from: { left: number; right: number; y: number }
  to: { left: number; right: number; y: number }

  /** Height of a row, for the detour between two rows. */
  rowHeight: number

  /** Distance a line keeps to a bar before it turns. */
  gap?: number
}

/** Corners of the line between two tasks. All segments are horizontal or vertical. */
export function getLinkPoints({ type, from, to, rowHeight, gap = 10 }: GanttLinkGeometry) {
  const startsRight = type === 'FS' || type === 'FF'
  const endsLeft = type === 'FS' || type === 'SS'
  const start = { x: startsRight ? from.right : from.left, y: from.y }
  const end = { x: endsLeft ? to.left : to.right, y: to.y }
  const exit = start.x + (startsRight ? gap : -gap)
  const entry = end.x + (endsLeft ? -gap : gap)

  if (startsRight === endsLeft) {
    const fits = startsRight ? entry >= exit : entry <= exit

    if (fits) {
      return [start, { x: exit, y: start.y }, { x: exit, y: end.y }, end]
    }

    // There is no room between the bars, so the line goes around between the rows.
    const middle = start.y + ((end.y >= start.y ? 1 : -1) * rowHeight) / 2

    return [
      start,
      { x: exit, y: start.y },
      { x: exit, y: middle },
      { x: entry, y: middle },
      { x: entry, y: end.y },
      end,
    ]
  }

  const outside = startsRight ? Math.max(exit, entry) : Math.min(exit, entry)

  return [start, { x: outside, y: start.y }, { x: outside, y: end.y }, end]
}

/** SVG path through points, with rounded corners. */
export function getLinkPath(points: readonly GanttPoint[], radius = 4): string {
  const round = (value: number) => Math.round(value * 10) / 10
  const parts = [`M${round(points[0].x)} ${round(points[0].y)}`]

  for (let index = 1; index < points.length; index += 1) {
    const current = points[index]
    const next = points[index + 1]

    if (!next) {
      parts.push(`L${round(current.x)} ${round(current.y)}`)
      break
    }

    const previous = points[index - 1]
    const before = Math.hypot(current.x - previous.x, current.y - previous.y)
    const after = Math.hypot(next.x - current.x, next.y - current.y)
    const size = Math.min(radius, before / 2, after / 2)

    if (size < 0.5) {
      parts.push(`L${round(current.x)} ${round(current.y)}`)
      continue
    }

    const toward = (point: GanttPoint, distance: number) => ({
      x: current.x + ((point.x - current.x) / distance) * size,
      y: current.y + ((point.y - current.y) / distance) * size,
    })
    const a = toward(previous, before)
    const b = toward(next, after)

    parts.push(
      `L${round(a.x)} ${round(a.y)}`,
      `Q${round(current.x)} ${round(current.y)} ${round(b.x)} ${round(b.y)}`,
    )
  }

  return parts.join('')
}
