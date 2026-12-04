import { computed, readonly, ref, toValue, type MaybeRefOrGetter, type Ref } from 'vue'

export interface UseQueueOptions<T> {
  /** Initial values to be added to the queue */
  initialValues?: T[]

  /** Maximum number of items in the state, items are redistributed when it changes */
  limit: MaybeRefOrGetter<number>
}

export interface UseQueueReturnValue<T> {
  /** Array of items in the queue */
  queue: Readonly<Ref<T[]>>

  /** Array of items in the state */
  state: Readonly<Ref<T[]>>

  /** Function to add items to state or queue */
  add: (...items: T[]) => void

  /** Function to apply updates to current items */
  update: (fn: (state: T[]) => T[]) => void

  /** Function to clear the queue */
  cleanQueue: () => void
}

export function useQueue<T>({
  initialValues = [],
  limit,
}: UseQueueOptions<T>): UseQueueReturnValue<T> {
  const items = ref<T[]>([...initialValues]) as Ref<T[]>
  const stateRef = computed(() => items.value.slice(0, toValue(limit)))
  const queueRef = computed(() => items.value.slice(toValue(limit)))

  const add = (...newItems: T[]) => {
    items.value = [...items.value, ...newItems]
  }

  const update = (fn: (state: T[]) => T[]) => {
    items.value = [...fn([...items.value])]
  }

  const cleanQueue = () => {
    items.value = items.value.slice(0, toValue(limit))
  }

  return {
    state: readonly(stateRef) as Readonly<Ref<T[]>>,
    queue: readonly(queueRef) as Readonly<Ref<T[]>>,
    add,
    update,
    cleanQueue,
  }
}
