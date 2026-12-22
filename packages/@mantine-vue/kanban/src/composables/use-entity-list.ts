import {
  isReadonly,
  isRef,
  nextTick,
  shallowRef,
  toRaw,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'

export interface UseEntityListOptions<T> {
  /**
   * Controlled value. A writable ref is updated directly, a getter needs `onChange` to feed the
   * new value back.
   */
  source: MaybeRefOrGetter<T[] | undefined>

  /** Uncontrolled initial value. */
  initial: T[] | undefined
  onChange: (value: T[]) => void
}

/** Keeps a list that may be owned by the caller. Returns the list and its setter. */
export function useEntityList<T>({
  source,
  initial,
  onChange,
}: UseEntityListOptions<T>): [Readonly<ShallowRef<T[]>>, (next: T[], silent?: boolean) => void] {
  const state = shallowRef<T[]>(toValue(source) ?? initial ?? [])

  // `sync`, so that a caller reading the controller right after writing its own ref sees it.
  watch(
    () => toValue(source),
    (value) => {
      if (value !== undefined && value !== state.value) {
        state.value = value
      }
    },
    { flush: 'sync' },
  )

  function set(next: T[], silent = false) {
    if (next === state.value) {
      return
    }

    state.value = next

    if (isRef(source) && !isReadonly(source)) {
      ;(source as Ref<T[] | undefined>).value = next
    }

    if (!silent) {
      onChange(next)
    }

    if (toValue(source) !== undefined) {
      // A controlled list that was not updated keeps its value.
      void nextTick(() => {
        const current = toValue(source)

        if (
          current !== undefined &&
          toRaw(state.value) === toRaw(next) &&
          toRaw(current) !== toRaw(next)
        ) {
          state.value = current
        }
      })
    }
  }

  return [state, set]
}
