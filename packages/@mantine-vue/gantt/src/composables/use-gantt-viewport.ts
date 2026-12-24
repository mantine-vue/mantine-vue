import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import {
  DEFAULT_ZOOM_LEVELS,
  getFittingDayWidth,
  getZoomLevel,
  TimeAxis,
  type GanttZoomLevel,
} from '../core/axis'
import { DAY, parseDate, parseEndDate, startOfDay } from '../core/date'
import type { GanttRow } from '../core/query'
import { clamp } from '../core/utils'
import type { GanttDate } from '../types'
import type { GanttController } from './use-gantt'

export interface GanttViewportOptions {
  /** Scrolling element. */
  element: Ref<HTMLElement | null>

  /** Size of the scrolling element, `0` until it is known. */
  size: Ref<{ width: number; height: number }>
  rowHeight: () => number
  headerHeight: () => number
  gridWidth: () => number
  zoomLevels: () => GanttZoomLevel[] | undefined

  /** Fixed ends of the timeline. */
  startDate: () => GanttDate | undefined
  endDate: () => GanttDate | undefined

  /** Date that is shown first. */
  initialDate: () => GanttDate | undefined
  infiniteScroll: () => boolean
  firstWeekday: () => number
  isRtl: () => boolean
}

/** Width of a day from which hours are readable. Below it, a task of one day fills the day. */
export const HOUR_SCALE_WIDTH = 200

export const MIN_DAY_WIDTH = 0.2
export const MAX_DAY_WIDTH = 4800

const ZOOM_FACTOR = 1.5
const START_INSET = 24

/** Firefox does not lay out elements that are wider than this. */
const MAX_TIMELINE_WIDTH = 15_000_000

/** Rows rendered above and below the visible area. The window moves in steps of the same size. */
const ROW_STEP = 6

/** Size of the first render, before anything was measured. Also what a server renders. */
const FALLBACK_SIZE = { width: 1200, height: 640 }

interface TimeSpan {
  start: number
  end: number
}

/** Scroll position, time axis and what is visible of a chart. */
export function useGanttViewport(controller: GanttController<any>, options: GanttViewportOptions) {
  const { element } = options
  const scrollLeft = ref(0)
  const scrollTop = ref(0)

  /** Part of the time axis added by scrolling. */
  const extension = shallowRef<{ before: number; after: number }>({ before: 0, after: 0 })

  /** Point that stays where it is when the zoom changes, in px from the start of the timeline. */
  let zoomOffset: number | null = null
  let isPositioned = false

  /** Position to scroll to once the changed axis is in the document. */
  let pendingScroll: (() => void) | null = null

  const size = computed(() => ({
    width: options.size.value.width || FALLBACK_SIZE.width,
    height: options.size.value.height || FALLBACK_SIZE.height,
  }))
  const timelineWidth = computed(() => Math.max(0, size.value.width - options.gridWidth()))
  const bodyHeight = computed(() => Math.max(0, size.value.height - options.headerHeight()))

  const zoomLevels = computed(() => options.zoomLevels() ?? DEFAULT_ZOOM_LEVELS)
  const dayWidth = computed(() => clamp(controller.view.dayWidth, MIN_DAY_WIDTH, MAX_DAY_WIDTH))
  const zoomLevel = computed(() => getZoomLevel(zoomLevels.value, dayWidth.value))
  const isHourScale = computed(() => dayWidth.value >= HOUR_SCALE_WIDTH)

  /** Days that have to be covered, before anything is added for scrolling. */
  const planned = computed<TimeSpan>((previous) => {
    const { start, end } = controller.schedule.value
    const project = controller.project.value
    const today = startOfDay(controller.now.value ?? parseDate(project.start) ?? 0)
    const first = startOfDay(start ?? parseDate(project.start) ?? today)
    const last = startOfDay(Math.max(end ?? 0, first + DAY) + DAY - 1)

    // Moving a task inwards must not move everything else on the screen.
    if (previous && first < previous.end && last > previous.start) {
      const span = {
        start: Math.min(first, previous.start),
        end: Math.max(last, previous.end),
      }

      return span.start === previous.start && span.end === previous.end ? previous : span
    }

    return { start: first, end: last }
  })

  const range = computed<TimeSpan>(() => {
    const fixedStart = parseDate(options.startDate())
    const fixedEnd = parseEndDate(options.endDate())
    const padding = Math.max(2, Math.ceil(160 / dayWidth.value)) * DAY
    const start = fixedStart ?? planned.value.start - padding - extension.value.before
    // The timeline fills its place, also when free days are left out.
    const visibleDays =
      Math.ceil(timelineWidth.value / dayWidth.value) *
        (controller.view.hideNonWorkingTime ? 2 : 1) +
      1
    const end = Math.max(
      fixedEnd ?? planned.value.end + padding + extension.value.after,
      start + visibleDays * DAY,
    )

    return { start, end }
  })

  const calendar = computed(() =>
    controller.state.value.registry.get(controller.project.value.calendarId),
  )

  const axis = computed(
    () =>
      new TimeAxis({
        ...range.value,
        dayWidth: dayWidth.value,
        calendar: calendar.value,
        stretchWorkingHours: !isHourScale.value,
        hideNonWorkingTime: controller.view.hideNonWorkingTime,
        firstWeekday: options.firstWeekday(),
      }),
  )

  const maxScrollLeft = computed(() => Math.max(0, axis.value.width - timelineWidth.value))

  function setScrollLeft(value: number) {
    const target = clamp(value, 0, maxScrollLeft.value)

    scrollLeft.value = target

    if (element.value) {
      element.value.scrollLeft = options.isRtl() ? -target : target
    }
  }

  function setScrollTop(value: number) {
    const total = controller.rows.value.length * options.rowHeight()
    const target = clamp(value, 0, Math.max(0, total + options.rowHeight() - bodyHeight.value))

    if (element.value) {
      element.value.scrollTop = target
      scrollTop.value = element.value.scrollTop
    } else {
      scrollTop.value = target
    }
  }

  // Runs after the new width is in the document, otherwise the browser would limit the position.
  watch(
    axis,
    (next, previous) => {
      const offset =
        zoomOffset ?? (next.dayWidth === previous.dayWidth ? 0 : timelineWidth.value / 2)
      const time = previous.toTime(scrollLeft.value + offset)

      zoomOffset = null
      setScrollLeft(next.toX(time) - offset)
    },
    { flush: 'post' },
  )

  /** Adds time where the user is about to run out of it. */
  function extend() {
    if (!options.infiniteScroll() || !isPositioned || axis.value.width > MAX_TIMELINE_WIDTH) {
      return
    }

    const margin = timelineWidth.value / 2
    const days = Math.max(14, Math.ceil(timelineWidth.value / dayWidth.value)) * DAY
    const isStart = scrollLeft.value < margin && !options.startDate()
    const isEnd = scrollLeft.value > maxScrollLeft.value - margin && !options.endDate()

    if (isStart || isEnd) {
      extension.value = {
        before: extension.value.before + (isStart ? days : 0),
        after: extension.value.after + (isEnd ? days : 0),
      }
    }
  }

  function onScroll() {
    const node = element.value

    if (!node) {
      return
    }

    const left = Math.abs(node.scrollLeft)
    const isHorizontal = Math.abs(left - scrollLeft.value) > 0.5

    scrollTop.value = Math.max(0, node.scrollTop)

    if (isHorizontal) {
      scrollLeft.value = left
      extend()
    }
  }

  const rowCount = computed(() => controller.rows.value.length)
  const firstRow = computed(() =>
    clamp(
      Math.floor(scrollTop.value / options.rowHeight() / ROW_STEP - 1) * ROW_STEP,
      0,
      Math.max(0, rowCount.value - 1),
    ),
  )
  const lastRow = computed(() =>
    Math.min(
      rowCount.value,
      Math.ceil((scrollTop.value + bodyHeight.value) / options.rowHeight() / ROW_STEP + 1) *
        ROW_STEP,
    ),
  )
  const visibleRows = computed<GanttRow[]>(() =>
    controller.rows.value.slice(firstRow.value, lastRow.value),
  )

  /** Rendered part of the timeline in px. It moves in large steps, to render less often. */
  const step = computed(() => Math.max(200, Math.round(timelineWidth.value / 2)))
  const visibleStart = computed(
    () => Math.max(0, Math.floor(scrollLeft.value / step.value) - 1) * step.value,
  )
  const visibleEnd = computed(() =>
    Math.min(
      axis.value.width,
      (Math.ceil((scrollLeft.value + timelineWidth.value) / step.value) + 1) * step.value,
    ),
  )

  const rowIndexes = computed(
    () => new Map(controller.rows.value.map((row, index) => [row.key, index])),
  )

  /** First row of every task. In groups a task may have more than one. */
  const taskRows = computed(() => {
    const result = new Map<string, number>()

    controller.rows.value.forEach((row, index) => {
      if (row.type === 'task' && !result.has(row.id)) {
        result.set(row.id, index)
      }
    })

    return result
  })

  /** Scrolls as little as possible to show a row. */
  function scrollToRow(index: number, isCentered = false) {
    const top = index * options.rowHeight()
    const bottom = top + options.rowHeight()

    if (isCentered) {
      setScrollTop(top - (bodyHeight.value - options.rowHeight()) / 2)
    } else if (top < scrollTop.value) {
      setScrollTop(top)
    } else if (bottom > scrollTop.value + bodyHeight.value) {
      setScrollTop(bottom - bodyHeight.value)
    }
  }

  /** Scrolls the timeline to a date, adding time to it when needed. */
  function scrollToTime(time: number, align: 'start' | 'center' = 'center') {
    const { start, end } = axis.value
    const margin = Math.ceil(timelineWidth.value / dayWidth.value) * DAY
    // Time needed on both sides to be able to scroll there.
    const before = align === 'start' ? Math.ceil(START_INSET / dayWidth.value) * DAY : margin / 2
    const after = align === 'start' ? margin : margin / 2

    const scroll = () =>
      setScrollLeft(
        axis.value.toX(time) - (align === 'center' ? timelineWidth.value / 2 : START_INSET),
      )

    isPositioned = true

    if (time - start >= before && end - time >= after) {
      scroll()
      return
    }

    extension.value = {
      before:
        extension.value.before + (time < start + before ? Math.max(0, start - time) + margin : 0),
      after: extension.value.after + (time > end - after ? Math.max(0, time - end) + margin : 0),
    }
    pendingScroll = scroll
  }

  watch(
    [axis, extension],
    () => {
      pendingScroll?.()
      pendingScroll = null
    },
    { flush: 'post' },
  )

  /** Scrolls the timeline so that a span is visible, unless it is already. */
  function scrollToSpan(start: number, end: number) {
    const from = axis.value.toX(start)
    const to = axis.value.toX(end)
    const left = scrollLeft.value
    const right = left + timelineWidth.value

    if (start < axis.value.start || end > axis.value.end || to < left + 40 || from > right - 40) {
      scrollToTime(start + Math.min(end - start, (timelineWidth.value / dayWidth.value) * DAY) / 2)
    }
  }

  /** `offset` is the point in px that keeps its place, the center by default. */
  function setDayWidth(value: number, offset?: number) {
    zoomOffset = offset ?? null
    controller.view.dayWidth = clamp(value, MIN_DAY_WIDTH, MAX_DAY_WIDTH)
  }

  function fit() {
    const { start, end } = controller.schedule.value

    if (start === null || end === null) {
      return
    }

    // Keep the final milestone inside the viewport even on a narrow split screen.
    const inset = clamp(timelineWidth.value * 0.1, 20, 120)
    const width = Math.max(1, timelineWidth.value - START_INSET - inset)
    const next = clamp(
      getFittingDayWidth(startOfDay(start), startOfDay(end + DAY - 1), width),
      MIN_DAY_WIDTH,
      MAX_DAY_WIDTH,
    )

    if (Math.abs(next - dayWidth.value) < 0.001) {
      scrollToTime(start, 'start')
      return
    }

    setDayWidth(next)
    pendingScroll = () => scrollToTime(start, 'start')
  }

  // The first position waits for the plan and for the size of the chart.
  watch(
    [
      () => options.size.value.width > 0 && !!element.value && timelineWidth.value > 0,
      () => controller.schedule.value.start,
      () => controller.now.value,
    ],
    ([isMeasured, start, now]) => {
      if (isPositioned || !isMeasured || now === null) {
        return
      }

      const initial = parseDate(options.initialDate())
      const { end } = controller.schedule.value

      if (initial !== null) {
        scrollToTime(initial, 'start')
      } else if (start !== null) {
        const isRunning = now > start && now < end!

        scrollToTime(isRunning ? now : start, isRunning ? 'center' : 'start')
      } else if (controller.status.value === 'ready') {
        scrollToTime(now)
        // A plan that arrives later decides again.
        isPositioned = false
      }
    },
    { immediate: true, flush: 'post' },
  )

  /** Position on the timeline of a pointer, in px. */
  function getX(clientX: number) {
    const node = element.value

    if (!node) {
      return 0
    }

    const left = node.getBoundingClientRect().left + node.clientLeft
    const distance = options.isRtl() ? left + node.clientWidth - clientX : clientX - left

    return distance - options.gridWidth() + scrollLeft.value
  }

  /** Position within the rows of a pointer, in px. */
  function getY(clientY: number) {
    const node = element.value

    return node
      ? clientY - node.getBoundingClientRect().top - options.headerHeight() + scrollTop.value
      : 0
  }

  /** Zooms at the pointer with the wheel and Ctrl, which is also what a trackpad pinch sends. */
  function onWheel(event: WheelEvent) {
    const offset = getX(event.clientX) - scrollLeft.value

    if (!(event.ctrlKey || event.metaKey) || offset < 0) {
      return false
    }

    event.preventDefault()

    const delta = clamp(event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY, -60, 60)

    setDayWidth(dayWidth.value * Math.exp(-delta / 150), offset)

    return true
  }

  return {
    element,
    size,
    scrollLeft,
    scrollTop,
    axis,
    calendar,
    dayWidth,
    zoomLevel,
    zoomLevels,
    isHourScale,
    timelineWidth,
    bodyHeight,
    firstRow,
    lastRow,
    visibleRows,
    visibleStart,
    visibleEnd,
    rowIndexes,
    taskRows,
    isRtl: options.isRtl,
    onScroll,
    onWheel,
    getX,
    getY,
    setScrollLeft,
    setScrollTop,
    scrollToRow,
    scrollToTime,
    scrollToSpan,
    setDayWidth,
    zoomIn: () => setDayWidth(dayWidth.value * ZOOM_FACTOR),
    zoomOut: () => setDayWidth(dayWidth.value / ZOOM_FACTOR),
    fit,
  }
}

export type GanttViewport = ReturnType<typeof useGanttViewport>
