import type { KanbanPoint } from './pointer-session'

export interface KanbanAutoScrollOptions {
  /** Distance to the edge in px at which scrolling starts. @default 56 */
  threshold?: number

  /** Speed at the edge in px per frame. @default 18 */
  maxSpeed?: number
}

/** Speed along one axis. It grows from the threshold towards the edge. */
export function getScrollSpeed(
  position: number,
  start: number,
  end: number,
  { threshold = 56, maxSpeed = 18 }: KanbanAutoScrollOptions = {},
): number {
  // Small containers would otherwise scroll wherever the pointer is.
  const size = Math.min(threshold, (end - start) / 4)

  if (size <= 0) {
    return 0
  }

  if (position < start + size) {
    return -maxSpeed * Math.min(1, (start + size - position) / size)
  }

  return position > end - size ? maxSpeed * Math.min(1, (position - end + size) / size) : 0
}

const isScrollable = (overflow: string) => overflow === 'auto' || overflow === 'scroll'

/** Scrolling ancestors of an element, innermost first, ending with the page. */
export function getScrollParents(element: Element | null): Element[] {
  const parents: Element[] = []
  let current = element

  while (current && current !== document.body && current !== document.documentElement) {
    const { overflowX, overflowY } = getComputedStyle(current)

    if (isScrollable(overflowX) || isScrollable(overflowY)) {
      parents.push(current)
    }

    current = current.parentElement
  }

  if (document.scrollingElement) {
    parents.push(document.scrollingElement)
  }

  return parents
}

/** Scrolls whatever the pointer is at the edge of. Returns whether anything moved. */
export function scrollAtEdges(
  elements: readonly Element[],
  point: KanbanPoint,
  options?: KanbanAutoScrollOptions,
): boolean {
  let remainingX = true
  let remainingY = true

  elements.forEach((element) => {
    const isPage = element === document.scrollingElement
    const rect = isPage
      ? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
      : element.getBoundingClientRect()

    const scroll = (axis: 'scrollLeft' | 'scrollTop', speed: number) => {
      if (speed === 0) {
        return false
      }

      const before = element[axis]

      element[axis] = before + speed

      return element[axis] !== before
    }

    // The innermost container that can still move takes the axis.
    if (
      remainingY &&
      scroll('scrollTop', getScrollSpeed(point.y, rect.top, rect.bottom, options))
    ) {
      remainingY = false
    }

    if (
      remainingX &&
      scroll('scrollLeft', getScrollSpeed(point.x, rect.left, rect.right, options))
    ) {
      remainingX = false
    }
  })

  return !remainingX || !remainingY
}
