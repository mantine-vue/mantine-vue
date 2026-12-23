import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'

export interface UseVirtualCardsOptions {
  /** Ids of all items, in order. */
  ids: () => readonly string[]

  /** Element whose children are the items. */
  container: Ref<HTMLElement | null>

  /** Element that clips the items. */
  scroller: () => HTMLElement | null

  /** Whether items outside of the visible area are skipped. */
  enabled: () => boolean

  /** Height assumed for items that were not measured yet, in px. */
  estimate: (id: string) => number

  /** Space between two items in px. */
  gap: () => number

  /** Items rendered above and below the visible area. @default 4 */
  overscan?: number

  /** Calls back whenever anything around the list scrolled or changed its size. */
  subscribe: (update: () => void) => () => void
}

const INITIAL_COUNT = 20

/**
 * Renders the items of a list that are near the visible area. Heights may differ, they are measured
 * as items appear.
 */
export function useVirtualCards(options: UseVirtualCardsOptions) {
  const overscan = options.overscan ?? 4
  const heights = new Map<string, number>()
  const elements = new Map<string, HTMLElement>()
  const version = ref(0)

  /** Visible part of the list, relative to its start. `null` until measured. */
  const visible = shallowRef<{ start: number; end: number } | null>(null)

  /** Start of every item, and the end of the last one. */
  const offsets = computed(() => {
    void version.value

    const ids = options.ids()
    const gap = options.gap()
    const result = new Float64Array(ids.length + 1)

    ids.forEach((id, index) => {
      result[index + 1] = result[index] + (heights.get(id) ?? options.estimate(id)) + gap
    })

    return result
  })

  /** Last item that starts at or before a position. */
  function findIndex(position: number) {
    const list = offsets.value
    let low = 0
    let high = Math.max(0, list.length - 2)

    while (low < high) {
      const middle = Math.ceil((low + high) / 2)

      if (list[middle] <= position) {
        low = middle
      } else {
        high = middle - 1
      }
    }

    return low
  }

  const count = computed(() => options.ids().length)

  const start = computed(() =>
    options.enabled() && visible.value ? Math.max(0, findIndex(visible.value.start) - overscan) : 0,
  )

  const end = computed(() => {
    if (!options.enabled()) {
      return count.value
    }

    return visible.value
      ? Math.min(count.value, findIndex(visible.value.end) + 1 + overscan)
      : Math.min(count.value, INITIAL_COUNT)
  })

  const paddingTop = computed(() => offsets.value[Math.min(start.value, count.value)] ?? 0)
  const paddingBottom = computed(() =>
    Math.max(0, offsets.value[count.value] - offsets.value[Math.min(end.value, count.value)]),
  )

  function update() {
    const container = options.container.value

    if (!container || !options.enabled()) {
      return
    }

    const list = container.getBoundingClientRect()
    const clip = options.scroller()?.getBoundingClientRect()
    const top = Math.max(clip?.top ?? 0, 0)
    const bottom = Math.min(clip?.bottom ?? window.innerHeight, window.innerHeight)

    // Nothing has a size without layout, for example in tests or a hidden tab.
    visible.value =
      bottom > top && (clip?.height ?? 1) > 0
        ? { start: top - list.top, end: bottom - list.top }
        : null
  }

  let observer: ResizeObserver | undefined
  let unsubscribe: (() => void) | undefined

  function handleResize(entries: ResizeObserverEntry[]) {
    let changed = false
    let shift = 0

    entries.forEach((entry) => {
      const element = entry.target as HTMLElement
      const id = element.dataset.virtualId
      const height = element.offsetHeight

      // A card that is being dragged or was removed reports no height.
      if (!id || height === 0 || heights.get(id) === height) {
        return
      }

      const index = options.ids().indexOf(id)
      const previous = heights.get(id) ?? options.estimate(id)

      if (visible.value && offsets.value[index + 1] < visible.value.start) {
        shift += height - previous
      }

      heights.set(id, height)
      changed = true
    })

    if (!changed) {
      return
    }

    version.value += 1

    const scroller = options.scroller()

    // Most browsers keep what is visible in place on their own.
    if (shift !== 0 && scroller && !CSS.supports?.('overflow-anchor', 'auto')) {
      scroller.scrollTop += shift
    }
  }

  /** Has to be the `ref` of every rendered item. */
  function setElement(id: string, element: HTMLElement | null) {
    const current = elements.get(id)

    if (current === element) {
      return
    }

    if (current) {
      observer?.unobserve(current)
      elements.delete(id)
    }

    if (element) {
      element.dataset.virtualId = id
      elements.set(id, element)
      observer?.observe(element)
    }
  }

  function disconnect() {
    observer?.disconnect()
    observer = undefined
    unsubscribe?.()
    unsubscribe = undefined
  }

  watch(
    [options.container, options.enabled] as const,
    ([container, enabled]) => {
      disconnect()

      if (!container || !enabled) {
        visible.value = null
        return
      }

      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(handleResize)
        elements.forEach((element) => observer!.observe(element))
      }

      unsubscribe = options.subscribe(update)
      update()
    },
    { flush: 'post', immediate: true },
  )

  onBeforeUnmount(disconnect)

  /** Scrolls until an item is in the visible area. */
  function scrollToIndex(index: number) {
    const scroller = options.scroller()
    const container = options.container.value

    if (!scroller || !container || index < 0 || index >= count.value) {
      return
    }

    const clip = scroller.getBoundingClientRect()
    const listTop = container.getBoundingClientRect().top - clip.top + scroller.scrollTop
    const top = listTop + offsets.value[index]
    const bottom = listTop + offsets.value[index + 1]

    if (top < scroller.scrollTop) {
      scroller.scrollTop = top
    } else if (bottom > scroller.scrollTop + scroller.clientHeight) {
      scroller.scrollTop = bottom - scroller.clientHeight
    }

    update()
  }

  return { start, end, paddingTop, paddingBottom, setElement, scrollToIndex }
}
