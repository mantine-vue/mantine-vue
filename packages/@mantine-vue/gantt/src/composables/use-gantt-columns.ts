import { computed, onBeforeUnmount, ref, shallowRef, watch, type ComputedRef } from 'vue'
import { getScrollSpeed } from '../core/interaction/auto-scroll'
import { startPointerSession, type PointerSession } from '../core/interaction/pointer-session'
import { clamp } from '../core/utils'
import type { ResolvedGanttColumn } from '../columns'
import type { GanttController } from './use-gantt'

export interface GanttGridColumnsOptions {
  columns: ComputedRef<ResolvedGanttColumn[]>
  gridWidth: ComputedRef<number>

  /** Width of what comes in front of the first column. */
  controlWidth: () => number
  minWidth: () => number
  maxWidth: () => number
  isRtl: () => boolean
}

/** Widths, order and horizontal scroll position of the columns. */
export function useGanttColumns(
  controller: GanttController<any>,
  options: GanttGridColumnsOptions,
) {
  /** Width of a column that is being resized. */
  const resizing = shallowRef<{ id: string; width: number } | null>(null)

  /** Column that is being moved, and the one it would go in front of. */
  const moving = shallowRef<{ id: string; offset: number; beforeId: string | null } | null>(null)
  const scrollX = ref(0)
  let session: PointerSession | null = null

  onBeforeUnmount(() => session?.cancel())

  const layout = computed(() => {
    const columns = options.columns.value
    const available = options.gridWidth.value - options.controlWidth()
    const widths = columns.map(({ id, width }) =>
      resizing.value?.id === id ? resizing.value.width : width,
    )
    const total = widths.reduce((sum, width) => sum + width, 0)
    // The names take the space that is left.
    const flexible = columns.findIndex(({ id }) => id === 'name')

    if (total < available && columns.length > 0) {
      widths[flexible === -1 ? columns.length - 1 : flexible] += available - total
    }

    const items = columns.map((column, index) => ({ column, width: widths[index] }))
    const pinned = items.filter(({ column }) => column.pinned)
    const scrolling = items.filter(({ column }) => !column.pinned)
    const sum = (list: typeof items) => list.reduce((result, { width }) => result + width, 0)

    return {
      pinned,
      scrolling,
      pinnedWidth: sum(pinned),
      scrollingWidth: sum(scrolling),
      maxScroll: Math.max(0, Math.max(total, available) - available),
    }
  })

  /** `aria-colindex` by column. The controls of a row are the first one. */
  const colIndexes = computed(() => {
    const first = options.controlWidth() > 0 ? 2 : 1

    return new Map(options.columns.value.map(({ id }, index) => [id, index + first]))
  })

  watch(
    () => layout.value.maxScroll,
    (max) => {
      scrollX.value = Math.min(scrollX.value, max)
    },
  )

  function setScrollX(value: number) {
    scrollX.value = clamp(value, 0, layout.value.maxScroll)
  }

  function scrollToColumn(id: string) {
    let left = 0

    for (const { column, width } of layout.value.scrolling) {
      if (column.id === id) {
        const visible = options.gridWidth.value - options.controlWidth() - layout.value.pinnedWidth

        if (left < scrollX.value) {
          setScrollX(left)
        } else if (left + width > scrollX.value + visible) {
          setScrollX(Math.min(left, left + width - visible))
        }

        return
      }

      left += width
    }
  }

  function getLimits(column: ResolvedGanttColumn) {
    return [Math.max(column.minWidth ?? 0, options.minWidth()), options.maxWidth()] as const
  }

  function setWidth(column: ResolvedGanttColumn, width: number) {
    controller.view.columnWidths = {
      ...controller.view.columnWidths,
      [column.id]: Math.round(clamp(width, ...getLimits(column))),
    }
  }

  const getWidth = (id: string) =>
    [...layout.value.pinned, ...layout.value.scrolling].find(({ column }) => column.id === id)
      ?.width ?? 0

  function startResize(event: PointerEvent, column: ResolvedGanttColumn) {
    if (event.button !== 0) {
      return
    }

    event.stopPropagation()

    const width = getWidth(column.id)

    session = startPointerSession(event, {
      distance: 1,
      touchDelay: 0,
      onStart: () => {
        resizing.value = { id: column.id, width }
      },
      onMove: ({ x }) => {
        const distance = (x - event.clientX) * (options.isRtl() ? -1 : 1)

        resizing.value = {
          id: column.id,
          width: clamp(width + distance, ...getLimits(column)),
        }
      },
      onEnd: (cancelled) => {
        const { value } = resizing

        resizing.value = null
        session = null

        if (!cancelled && value) {
          setWidth(column, value.width)
        }
      },
    })
  }

  function startMove(event: PointerEvent, column: ResolvedGanttColumn) {
    const header = (event.currentTarget as HTMLElement).closest('[role="row"]')

    if (event.button !== 0 || !header) {
      return
    }

    session = startPointerSession(event, {
      distance: 6,
      onStart: () => {
        moving.value = { id: column.id, offset: 0, beforeId: column.id }
      },
      onMove: ({ x }) => {
        const cells = [...header.querySelectorAll<HTMLElement>('[data-column]')].filter(
          (cell) => (cell.dataset.pinned !== undefined) === !!column.pinned,
        )
        const rect = header.getBoundingClientRect()
        const isRtl = options.isRtl()
        const speed = getScrollSpeed(x, rect.left, rect.right, { threshold: 32, maxSpeed: 8 })

        if (!column.pinned && speed !== 0) {
          setScrollX(scrollX.value + (isRtl ? -speed : speed))
        }

        const next = cells.find((cell) => {
          const { left, width } = cell.getBoundingClientRect()

          return isRtl ? x > left + width / 2 : x < left + width / 2
        })

        moving.value = {
          id: column.id,
          offset: x - event.clientX,
          beforeId: next?.dataset.column ?? null,
        }
      },
      onEnd: (cancelled) => {
        const { value } = moving

        moving.value = null
        session = null

        if (cancelled || !value || value.beforeId === column.id) {
          return
        }

        const list = (column.pinned ? layout.value.pinned : layout.value.scrolling).map(
          (item) => item.column.id,
        )

        // In front of the next column is where it is already.
        if (value.beforeId !== (list[list.indexOf(column.id) + 1] ?? null)) {
          controller.moveColumn(column.id, value.beforeId)
        }
      },
    })
  }

  return {
    layout,
    colIndexes,
    controlWidth: options.controlWidth,
    scrollX,
    resizing,
    moving,
    setScrollX,
    scrollToColumn,
    setWidth,
    getWidth,
    startResize,
    startMove,
  }
}

export type GanttGridColumns = ReturnType<typeof useGanttColumns>
