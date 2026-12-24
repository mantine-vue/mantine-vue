interface GanttAutoScrollOptions {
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
  { threshold = 56, maxSpeed = 18 }: GanttAutoScrollOptions = {},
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
