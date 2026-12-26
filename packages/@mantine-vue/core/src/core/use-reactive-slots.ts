import { onBeforeUpdate, shallowRef, useSlots, type Slots } from 'vue'

function hasSlotsChanged(previous: Record<string, unknown>, next: Record<string, unknown>) {
  const keys = Object.keys(next)
  return (
    keys.length !== Object.keys(previous).length || keys.some((key) => previous[key] !== next[key])
  )
}

/**
 * `useSlots` that can be read outside of the component's own render function.
 *
 * Vue updates the slots object in place and does not track it, unlike props and attrs.
 * A `computed`, a provided context or a nested functional component that reads `useSlots()`
 * keeps the slots of its first run, so `<template v-if="visible" #name>` never shows up.
 * The returned object is the same slots object with tracked reads: its dependents
 * are invalidated whenever the parent adds, removes or replaces a slot.
 *
 * Slots used only in the component's template do not need it.
 */
export function useReactiveSlots<T extends object = Slots>(): T {
  const slots = useSlots() as Record<string, unknown>
  const version = shallowRef(0)
  let current = { ...slots }

  // Runs after Vue has patched the slots and before the component renders. Like prop updates,
  // this does not schedule another render of the component itself.
  onBeforeUpdate(() => {
    if (hasSlotsChanged(current, slots)) {
      current = { ...slots }
      version.value += 1
    }
  })

  const track = () => version.value

  return new Proxy(slots, {
    get(target, key) {
      track()
      return Reflect.get(target, key)
    },
    has(target, key) {
      track()
      return Reflect.has(target, key)
    },
    ownKeys(target) {
      track()
      return Reflect.ownKeys(target)
    },
  }) as T
}
