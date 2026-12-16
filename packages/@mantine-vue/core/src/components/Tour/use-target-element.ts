import { shallowRef, watch, type ShallowRef } from 'vue'
import type { TourTarget } from './Tour.types'

type ResolvedTarget = string | HTMLElement | null | undefined

function unwrapTarget(target: TourTarget | undefined): ResolvedTarget {
  return typeof target === 'string' || !target ? target : target.value
}

function resolveValue(value: ResolvedTarget): HTMLElement | null {
  if (!value || typeof document === 'undefined') return null
  return typeof value === 'string' ? document.querySelector<HTMLElement>(value) : value
}

export function resolveTarget(target: TourTarget | undefined): HTMLElement | null {
  return resolveValue(unwrapTarget(target))
}

/**
 * Resolves a step target (selector or element ref) to an element. A selector that does not match
 * yet is observed until the element is added to the document.
 */
export function useTargetElement(
  target: () => TourTarget | undefined,
): ShallowRef<HTMLElement | null> {
  const element = shallowRef<HTMLElement | null>(null)

  watch(
    () => unwrapTarget(target()),
    (value, _, onCleanup) => {
      element.value = resolveValue(value)
      if (element.value || typeof value !== 'string' || typeof document === 'undefined') return

      const observer = new MutationObserver(() => {
        const found = resolveValue(value)
        if (found) {
          observer.disconnect()
          element.value = found
        }
      })
      observer.observe(document.body, { childList: true, subtree: true })
      onCleanup(() => observer.disconnect())
    },
    { immediate: true },
  )

  return element
}
