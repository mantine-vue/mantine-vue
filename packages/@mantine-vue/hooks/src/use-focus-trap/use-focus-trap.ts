import {
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import { FOCUS_SELECTOR, focusable, tabbable } from './tabbable'
import { scopeTab } from './scope-tab'

interface FocusTrapEntry {
  target: Ref<HTMLElement | null>
  isActive: () => boolean
}

const mountedTraps = new Set<FocusTrapEntry>()

function hasNestedActiveTrap(entry: FocusTrapEntry, node: HTMLElement) {
  const activeElement = (node.getRootNode() as unknown as DocumentOrShadowRoot).activeElement

  if (!activeElement) {
    return false
  }

  for (const trap of mountedTraps) {
    const nested = trap.target.value

    if (
      trap !== entry &&
      trap.isActive() &&
      nested &&
      nested !== node &&
      node.contains(nested) &&
      nested.contains(activeElement)
    ) {
      return true
    }
  }

  return false
}

function getElement(node: any): HTMLElement | null {
  return (node?.$el ?? node) || null
}

function focusNode(node: HTMLElement) {
  let focusElement: HTMLElement | null = node.querySelector('[data-autofocus]')

  if (!focusElement) {
    const children = Array.from<HTMLElement>(node.querySelectorAll(FOCUS_SELECTOR))
    focusElement = children.find(tabbable) || children.find(focusable) || null

    if (!focusElement && focusable(node)) {
      focusElement = node
    }
  }

  focusElement?.focus({ preventScroll: true })
}

export function useFocusTrap(active: MaybeRefOrGetter<boolean> = true) {
  const refTarget = ref<HTMLElement | null>(null)
  const isActive = () => toValue(active)
  const entry: FocusTrapEntry = { target: refTarget, isActive }

  const timeouts = new Set<ReturnType<typeof setTimeout>>()

  /** Focus is applied a tick later, and only if the node is still the connected trap target. */
  const scheduleFocus = (node: HTMLElement) => {
    const timeout = setTimeout(() => {
      timeouts.delete(timeout)
      if (refTarget.value === node && node.isConnected) {
        focusNode(node)
      }
    })

    timeouts.add(timeout)
  }

  const cancelPendingFocus = () => {
    timeouts.forEach((timeout) => clearTimeout(timeout))
    timeouts.clear()
  }

  const setRef = (node: any) => {
    const element = getElement(node)

    if (refTarget.value === element) {
      return
    }

    cancelPendingFocus()
    refTarget.value = element

    if (element && isActive()) {
      scheduleFocus(element)
    }
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (
      event.key !== 'Tab' ||
      event.defaultPrevented ||
      !refTarget.value ||
      !isActive() ||
      hasNestedActiveTrap(entry, refTarget.value)
    ) {
      return
    }

    scopeTab(refTarget.value, event)
  }

  onMounted(() => {
    if (typeof document === 'undefined') {
      return
    }

    mountedTraps.add(entry)
    document.addEventListener('keydown', handleKeyDown)

    if (isActive() && refTarget.value) {
      scheduleFocus(refTarget.value)
    }
  })

  onBeforeUnmount(() => {
    cancelPendingFocus()
    mountedTraps.delete(entry)

    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', handleKeyDown)
    }
  })

  watch(
    () => isActive(),
    (value) => {
      cancelPendingFocus()

      if (value && refTarget.value) {
        scheduleFocus(refTarget.value)
      }
    },
  )

  return setRef
}

export { scopeTab }
export { FOCUS_SELECTOR, findTabbableDescendants, focusable, tabbable } from './tabbable'
