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

function getActiveElement(node: HTMLElement) {
  return (node.getRootNode() as unknown as DocumentOrShadowRoot).activeElement
}

function hasNestedActiveTrap(entry: FocusTrapEntry, node: HTMLElement) {
  const activeElement = getActiveElement(node)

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
  let focusElement: HTMLElement | null =
    node.hasAttribute('data-autofocus') && focusable(node)
      ? node
      : node.querySelector('[data-autofocus]')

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

  let focusTimeout: ReturnType<typeof setTimeout> | undefined

  const cancelPendingFocus = () => {
    clearTimeout(focusTimeout)
    focusTimeout = undefined
  }

  /**
   * Focus is applied a tick later, and only if the node is still the connected trap target
   * and focus was not moved inside of it in the meantime.
   */
  const scheduleFocus = (node: HTMLElement) => {
    cancelPendingFocus()
    // Function refs are called before the node is inserted, a detached root has no active element
    const focusAtActivation = node.isConnected ? getActiveElement(node) : document.activeElement

    focusTimeout = setTimeout(() => {
      focusTimeout = undefined
      if (refTarget.value !== node || !node.isConnected) {
        return
      }

      const activeElement = getActiveElement(node)
      if (activeElement === focusAtActivation || !node.contains(activeElement)) {
        focusNode(node)
      }
    })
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

    if (isActive() && refTarget.value && focusTimeout === undefined) {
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
