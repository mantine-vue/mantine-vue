export interface KanbanPoint {
  x: number
  y: number
}

/** When a press turns into a drag. */
export interface KanbanActivation {
  /** Distance in px a mouse or pen has to move. @default 5 */
  distance?: number

  /** Time in ms a finger has to rest before it drags instead of scrolling. @default 220 */
  touchDelay?: number

  /** Distance in px a finger may move while it rests. @default 8 */
  touchTolerance?: number
}

export interface PointerSessionOptions extends KanbanActivation {
  onStart: (point: KanbanPoint) => void
  onMove: (point: KanbanPoint) => void

  /** Called once. `cancelled` after Escape, a lost pointer or `cancel`. */
  onEnd: (cancelled: boolean) => void
}

export interface PointerSession {
  cancel: () => void
}

const preventDefault = (event: Event) => {
  if (event.cancelable) {
    event.preventDefault()
  }
}

/**
 * Follows one pointer from press to release.
 *
 * Listeners exist only for as long as the pointer is down, and they are on the window, so the
 * element that was pressed may be re-rendered or removed meanwhile.
 */
export function startPointerSession(
  event: PointerEvent,
  options: PointerSessionOptions,
): PointerSession {
  const { distance = 5, touchDelay = 220, touchTolerance = 8, onStart, onMove, onEnd } = options
  const { pointerId, target } = event
  const isTouch = event.pointerType === 'touch'
  const origin: KanbanPoint = { x: event.clientX, y: event.clientY }
  const doc = (target as Element | null)?.ownerDocument ?? document
  const view = doc.defaultView ?? window
  let active = false
  let finished = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function activate(point: KanbanPoint) {
    active = true
    clearTimeout(timer)
    view.getSelection()?.removeAllRanges()
    onStart(point)
  }

  function finish(cancelled: boolean) {
    if (finished) {
      return
    }

    finished = true
    clearTimeout(timer)
    view.removeEventListener('pointermove', handleMove)
    view.removeEventListener('pointerup', handleUp)
    view.removeEventListener('pointercancel', handleCancel)
    view.removeEventListener('keydown', handleKeydown, true)
    view.removeEventListener('blur', handleCancel)
    doc.removeEventListener('contextmenu', handleContextMenu, true)
    doc.removeEventListener('selectstart', preventDefault, true)
    target?.removeEventListener('touchmove', handleTouchMove)

    if (active) {
      // The browser fires a click right after the release, which would open the dragged card.
      const stopClick = (click: MouseEvent) => {
        click.stopPropagation()
        click.preventDefault()
      }

      doc.addEventListener('click', stopClick, { capture: true, once: true })
      setTimeout(() => doc.removeEventListener('click', stopClick, true), 0)
      onEnd(cancelled)
    }
  }

  function handleMove(move: PointerEvent) {
    if (move.pointerId !== pointerId) {
      return
    }

    const point = { x: move.clientX, y: move.clientY }

    if (active) {
      onMove(point)
      return
    }

    const moved = Math.hypot(point.x - origin.x, point.y - origin.y)

    if (!isTouch) {
      if (moved >= distance) {
        activate(origin)
        onMove(point)
      }
    } else if (moved > touchTolerance) {
      finish(true)
    }
  }

  function handleUp(up: PointerEvent) {
    if (up.pointerId === pointerId) {
      finish(false)
    }
  }

  function handleCancel() {
    finish(true)
  }

  function handleKeydown(keydown: KeyboardEvent) {
    if (active && keydown.key === 'Escape') {
      keydown.preventDefault()
      keydown.stopPropagation()
      finish(true)
    }
  }

  /** A long press opens the context menu on touch screens, which would end the drag. */
  function handleContextMenu(menu: Event) {
    if (active || isTouch) {
      menu.preventDefault()
      menu.stopPropagation()
    }
  }

  function handleTouchMove(move: Event) {
    if (active) {
      preventDefault(move)
    }
  }

  view.addEventListener('pointermove', handleMove)
  view.addEventListener('pointerup', handleUp)
  view.addEventListener('pointercancel', handleCancel)
  view.addEventListener('keydown', handleKeydown, true)
  view.addEventListener('blur', handleCancel)
  doc.addEventListener('contextmenu', handleContextMenu, true)
  doc.addEventListener('selectstart', preventDefault, true)

  if (isTouch) {
    // Touch events keep going to the pressed element, even after it is removed from the document.
    target?.addEventListener('touchmove', handleTouchMove, { passive: false })
    timer = setTimeout(() => activate(origin), touchDelay)
  }

  return { cancel: handleCancel }
}
