import { inject, onBeforeUnmount, ref, watch } from 'vue'
import { HoverCardGroupKey } from './HoverCardGroup/HoverCardGroup'

export function useHoverCard(settings: {
  openDelay?: number
  closeDelay?: number
  defaultOpened?: boolean
  onOpen?: () => void
  onClose?: () => void
  onDismiss?: () => void
  closeOnEscape?: () => boolean
}) {
  const group = inject(HoverCardGroupKey, { withinGroup: false, openDelay: 0, closeDelay: 0 })
  const opened = ref(!!settings.defaultOpened)
  const targetRef = ref<HTMLElement | null>(null)
  const assignTarget = (node: HTMLElement | null) => {
    targetRef.value = node
  }
  const dropdownRef = ref<HTMLElement | null>(null)
  const assignDropdown = (node: HTMLElement | null) => {
    dropdownRef.value = node
  }
  let openTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  const clear = () => {
    clearTimeout(openTimer)
    clearTimeout(closeTimer)
  }
  const change = (value: boolean) => {
    if (opened.value === value) return
    opened.value = value
    if (value) settings.onOpen?.()
    else settings.onClose?.()
  }
  const openDropdown = () => {
    clear()
    const delay = group.withinGroup ? group.openDelay : (settings.openDelay ?? 0)
    if (delay) openTimer = setTimeout(() => change(true), delay)
    else change(true)
  }
  const closeDropdown = () => {
    clear()
    const delay = group.withinGroup ? group.closeDelay : (settings.closeDelay ?? 150)
    if (delay) closeTimer = setTimeout(() => change(false), delay)
    else change(false)
  }
  /** Focus opens the card without `openDelay`. */
  const openImmediately = () => {
    clear()
    change(true)
  }
  const closeImmediately = () => {
    clear()
    change(false)
  }
  const dismiss = () => {
    const wasOpened = opened.value
    closeImmediately()
    if (wasOpened) settings.onDismiss?.()
  }
  // When the hovercard is open, watch the target element: if it becomes
  // disconnected from the DOM or is hidden (no client rects), close the
  // dropdown so it does not linger without a visible anchor.
  let observer: IntersectionObserver | undefined
  const stopObserver = () => {
    observer?.disconnect()
    observer = undefined
  }
  watch(
    [opened, targetRef],
    ([isOpened, node]) => {
      stopObserver()
      if (!isOpened || group.withinGroup || typeof IntersectionObserver === 'undefined' || !node) {
        return
      }
      observer = new IntersectionObserver(() => {
        if (!node.isConnected || node.getClientRects().length === 0) {
          clear()
          change(false)
        }
      })
      observer.observe(node)
    },
    { flush: 'post' },
  )

  // `Escape` anywhere in the document dismisses an opened card.
  const onDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && opened.value && (settings.closeOnEscape?.() ?? true)) {
      dismiss()
    }
  }
  watch(
    opened,
    (isOpened) => {
      if (typeof document === 'undefined') return
      if (isOpened) document.addEventListener('keydown', onDocumentKeydown)
      else document.removeEventListener('keydown', onDocumentKeydown)
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    clear()
    stopObserver()
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', onDocumentKeydown)
    }
  })
  return {
    opened,
    openDropdown,
    openImmediately,
    closeDropdown,
    closeImmediately,
    dismiss,
    assignTarget,
    assignDropdown,
    targetRef,
    dropdownRef,
  }
}
