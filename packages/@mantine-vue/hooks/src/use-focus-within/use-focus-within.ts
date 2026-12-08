import { nextTick, ref, watch, type Ref } from 'vue'

export interface UseFocusWithinOptions {
  onFocus?: (event: FocusEvent) => void
  onBlur?: (event: FocusEvent) => void
}

export interface UseFocusWithinReturnValue<T extends HTMLElement = HTMLElement> {
  ref: Ref<T | null>
  focused: Ref<boolean>
}

/** Checks whether focus is inside `node`, following shadow roots and slots. */
function containsFocus(node: HTMLElement) {
  let root = node.getRootNode() as Document | ShadowRoot
  while (!root.activeElement && 'host' in root) {
    root = root.host.getRootNode() as Document | ShadowRoot
  }
  let activeElement = root.activeElement
  if (activeElement === node.ownerDocument.body && !activeElement.matches(':focus')) {
    return false
  }

  while (activeElement) {
    if (node.contains(activeElement)) {
      return true
    }
    activeElement =
      activeElement.assignedSlot ||
      activeElement.parentElement ||
      (activeElement.getRootNode() as ShadowRoot).host ||
      null
  }

  return false
}

export function useFocusWithin<T extends HTMLElement = HTMLElement>(
  options: UseFocusWithinOptions = {},
): UseFocusWithinReturnValue<T> {
  const refTarget = ref<T | null>(null) as Ref<T | null>
  const focused = ref(false)

  watch(
    refTarget,
    (node, _, onCleanup) => {
      if (!node) {
        focused.value = false
        return
      }

      // A target that already contains focus when it is attached is reported as focused.
      focused.value = containsFocus(node)

      let active = true

      const onFocusIn = (event: FocusEvent) => {
        if (!focused.value) {
          focused.value = true
          options.onFocus?.(event)
        }
      }

      const onFocusOut = (event: FocusEvent) => {
        nextTick(() => {
          if (!active) return

          const isFocused = node.matches(':focus-within')

          if (!isFocused && focused.value) {
            options.onBlur?.(event)
          }

          focused.value = isFocused
        })
      }

      node.addEventListener('focusin', onFocusIn)
      node.addEventListener('focusout', onFocusOut)

      onCleanup(() => {
        active = false
        node.removeEventListener('focusin', onFocusIn)
        node.removeEventListener('focusout', onFocusOut)
      })
    },
    { immediate: true, flush: 'sync' },
  )

  return { ref: refTarget, focused }
}
