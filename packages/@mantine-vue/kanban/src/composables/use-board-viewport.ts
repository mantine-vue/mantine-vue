import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'

export interface UseBoardViewportOptions {
  viewport: Ref<HTMLElement | null>

  /** Whether lanes and columns far from the visible area are skipped. */
  enabled: () => boolean

  /** Distance in px at which lanes and columns are rendered ahead. @default 400 */
  margin?: number
}

/**
 * Knows which lanes and columns of a board are near the visible area.
 *
 * Every scroll container of the board shares one listener and one frame.
 */
export function useBoardViewport({ viewport, enabled, margin = 400 }: UseBoardViewportOptions) {
  const farLanes = shallowRef<ReadonlySet<string>>(new Set())
  const farColumns = shallowRef<ReadonlySet<string>>(new Set())

  const measured = ref(false)

  /** Until positions are known, only the first lanes of a large board should be rendered. */
  const isWaiting = computed(() => enabled() && !measured.value)
  const subscribers = new Set<() => void>()
  let frame = 0
  let observer: ResizeObserver | undefined

  function findFar(attribute: 'lane' | 'column', isFar: (rect: DOMRect) => boolean) {
    const far = new Set<string>()

    viewport.value
      ?.querySelectorAll<HTMLElement>(`[data-kanban-track-${attribute}]`)
      .forEach((element) => {
        if (isFar(element.getBoundingClientRect())) {
          far.add(
            (attribute === 'lane'
              ? element.dataset.kanbanTrackLane
              : element.dataset.kanbanTrackColumn)!,
          )
        }
      })

    return far
  }

  const setIfChanged = (target: typeof farLanes, next: ReadonlySet<string>) => {
    if (target.value.size !== next.size || [...next].some((id) => !target.value.has(id))) {
      target.value = next
    }
  }

  function update() {
    const element = viewport.value

    if (!element) {
      return
    }

    if (enabled()) {
      const clip = element.getBoundingClientRect()
      const top = Math.max(clip.top, 0) - margin
      const bottom = Math.min(clip.bottom, window.innerHeight) + margin
      const left = Math.max(clip.left, 0) - margin
      const right = Math.min(clip.right, window.innerWidth) + margin

      setIfChanged(
        farLanes,
        findFar('lane', (rect) => rect.bottom < top || rect.top > bottom),
      )
      setIfChanged(
        farColumns,
        findFar('column', (rect) => rect.right < left || rect.left > right),
      )
    } else {
      setIfChanged(farLanes, new Set())
      setIfChanged(farColumns, new Set())
    }

    measured.value = true
    subscribers.forEach((subscriber) => subscriber())
  }

  function schedule() {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }
  }

  function handleScroll(event: Event) {
    const target = event.target as Node | null
    const element = viewport.value

    // Scrolling something unrelated on the page does not move the board.
    if (element && target && (target.contains(element) || element.contains(target))) {
      schedule()
    }
  }

  onMounted(() => {
    // Scroll events do not bubble, but they can be captured from everywhere.
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
  })

  watch(
    viewport,
    (element) => {
      observer?.disconnect()
      observer = undefined

      if (element && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(schedule)
        observer.observe(element)

        // Lanes appear, collapse and grow without the viewport changing its size.
        if (element.firstElementChild) {
          observer.observe(element.firstElementChild)
        }
      }

      update()
    },
    { flush: 'post' },
  )
  watch(enabled, schedule, { flush: 'post' })

  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    observer?.disconnect()
    window.removeEventListener('scroll', handleScroll, { capture: true })
    window.removeEventListener('resize', schedule)
    subscribers.clear()
  })

  return {
    farLanes,
    farColumns,
    isWaiting,
    update,
    schedule,
    subscribe(subscriber: () => void) {
      subscribers.add(subscriber)

      return () => {
        subscribers.delete(subscriber)
      }
    },
  }
}

export type KanbanBoardViewport = ReturnType<typeof useBoardViewport>
