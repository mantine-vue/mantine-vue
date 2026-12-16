import { autoUpdate, type ReferenceElement } from '@floating-ui/vue'

/**
 * `autoUpdate` that holds position updates while the reference element is pressed, so the
 * tooltip, spotlight and beacon do not jump under the pointer; the held update runs after release.
 */
export function pressAwareAutoUpdate(
  reference: ReferenceElement,
  floating: HTMLElement,
  update: () => void,
) {
  const target = reference instanceof Element ? reference : null
  let pressed = false
  let pending = false
  let frame = -1

  const handlePointerDown = () => {
    pressed = true
  }

  const handlePointerUp = () => {
    if (!pressed) {
      return
    }

    pressed = false

    if (pending) {
      pending = false
      frame = requestAnimationFrame(update)
    }
  }

  target?.addEventListener('pointerdown', handlePointerDown)
  window.addEventListener('pointerup', handlePointerUp, true)
  window.addEventListener('pointercancel', handlePointerUp, true)

  const cleanup = autoUpdate(reference, floating, () => {
    if (pressed) {
      pending = true
    } else {
      update()
    }
  })

  return () => {
    cleanup()
    cancelAnimationFrame(frame)
    target?.removeEventListener('pointerdown', handlePointerDown)
    window.removeEventListener('pointerup', handlePointerUp, true)
    window.removeEventListener('pointercancel', handlePointerUp, true)
  }
}
