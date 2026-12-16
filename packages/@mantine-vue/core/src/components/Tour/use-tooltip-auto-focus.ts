import { watch } from 'vue'

interface UseTooltipAutoFocusInput {
  /** Whether the tooltip should take focus when it mounts (focus is not trapped in it) */
  autoFocus: () => boolean
  opened: () => boolean
  step: () => number
}

function isFocusLost() {
  return document.activeElement === null || document.activeElement === document.body
}

/**
 * Returns a ref setter for the tooltip element: focuses the tooltip after it mounts when
 * `autoFocus` is set, and when the step changes after the focused control unmounted.
 */
export function useTooltipAutoFocus({ autoFocus, opened, step }: UseTooltipAutoFocusInput) {
  let node: HTMLElement | null = null
  let timeout: ReturnType<typeof setTimeout> | undefined

  watch(
    step,
    () => {
      if (opened() && node?.isConnected && isFocusLost()) {
        node.focus({ preventScroll: true })
      }
    },
    { flush: 'post' },
  )

  return (element: HTMLElement | null) => {
    // Function refs run on every render, only a new element schedules focus
    if (element === node) return
    clearTimeout(timeout)
    node = element
    if (!element) return

    timeout = setTimeout(() => {
      if (!autoFocus() || !element.isConnected || element.contains(document.activeElement)) {
        return
      }
      element.focus({ preventScroll: true })
    })
  }
}
