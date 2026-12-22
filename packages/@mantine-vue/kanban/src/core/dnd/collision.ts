import type { KanbanPoint } from './pointer-session'

export interface KanbanRect {
  left: number
  top: number
  width: number
  height: number
}

/** Cell of a board that cards may be dropped into. */
export interface KanbanDropCell {
  laneId: string
  columnId: string

  /** Visible part of the cell in viewport coordinates. */
  rect: KanbanRect
  element: HTMLElement
}

export interface KanbanCollisionInput {
  pointer: KanbanPoint

  /** Rectangle of the dragged card at its current position. */
  dragRect: KanbanRect
  cells: KanbanDropCell[]
}

/** Decides which cell a dragged card is over. */
export type KanbanCollisionDetector = (input: KanbanCollisionInput) => KanbanDropCell | null

/**
 * - `pointer`: the cell under the pointer, otherwise the closest one
 * - `center`: the cell whose center is closest to the center of the card
 * - `overlap`: the cell that the card covers most
 */
export type KanbanCollisionDetection = 'pointer' | 'center' | 'overlap' | KanbanCollisionDetector

/** Part of a rectangle inside of another one, `null` when they do not touch. */
export function intersectRects(a: KanbanRect, b: KanbanRect): KanbanRect | null {
  const left = Math.max(a.left, b.left)
  const top = Math.max(a.top, b.top)
  const width = Math.min(a.left + a.width, b.left + b.width) - left
  const height = Math.min(a.top + a.height, b.top + b.height) - top

  return width > 0 && height > 0 ? { left, top, width, height } : null
}

export const containsPoint = (rect: KanbanRect, { x, y }: KanbanPoint) =>
  x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height

function getDistance(rect: KanbanRect, { x, y }: KanbanPoint) {
  const dx = Math.max(rect.left - x, 0, x - rect.left - rect.width)
  const dy = Math.max(rect.top - y, 0, y - rect.top - rect.height)

  return Math.hypot(dx, dy)
}

function findBest(
  cells: KanbanDropCell[],
  getScore: (cell: KanbanDropCell) => number,
): KanbanDropCell | null {
  let best: KanbanDropCell | null = null
  let bestScore = Number.NEGATIVE_INFINITY

  cells.forEach((cell) => {
    const score = getScore(cell)

    if (score > bestScore) {
      best = cell
      bestScore = score
    }
  })

  return best
}

const getCenter = (rect: KanbanRect): KanbanPoint => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
})

const detectors: Record<'pointer' | 'center' | 'overlap', KanbanCollisionDetector> = {
  pointer: ({ cells, pointer }) =>
    cells.find((cell) => containsPoint(cell.rect, pointer)) ??
    findBest(cells, (cell) => -getDistance(cell.rect, pointer)),

  center: ({ cells, dragRect }) => {
    const center = getCenter(dragRect)

    return findBest(cells, (cell) => {
      const target = getCenter(cell.rect)

      return -Math.hypot(target.x - center.x, target.y - center.y)
    })
  },

  overlap: (input) =>
    findBest(
      input.cells.filter((cell) => intersectRects(cell.rect, input.dragRect)),
      (cell) => {
        const area = intersectRects(cell.rect, input.dragRect)!

        return area.width * area.height
      },
    ) ?? detectors.pointer(input),
}

export const getCollisionDetector = (
  detection: KanbanCollisionDetection = 'pointer',
): KanbanCollisionDetector => (typeof detection === 'function' ? detection : detectors[detection])
