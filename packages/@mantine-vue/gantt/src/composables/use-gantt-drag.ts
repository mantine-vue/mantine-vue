import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { formatDate, HOUR, MINUTE, startOfDay } from '../core/date'
import { getScrollSpeed } from '../core/interaction/auto-scroll'
import {
  startPointerSession,
  type GanttActivation,
  type PointerSession,
} from '../core/interaction/pointer-session'
import type { GanttState } from '../core/operations'
import type { GanttTaskRow } from '../core/query'
import type { GanttPoint } from '../core/routing'
import { getSubtreeIds, getTopmostIds } from '../core/tree'
import { clamp, createGanttId } from '../core/utils'
import type { GanttDependencyType, GanttOperation, GanttScheduledTask } from '../types'
import type { GanttController, GanttPlacement } from './use-gantt'
import type { GanttViewport } from './use-gantt-viewport'

export type GanttBarSide = 'start' | 'end'

export type GanttDragMode =
  | 'move'
  | 'resize-start'
  | 'resize-end'
  | 'progress'
  | 'segment'
  | 'draw'
  | 'link'
  | 'row'

export interface GanttDragSpan {
  start: number
  end: number
}

export interface GanttDragState {
  mode: GanttDragMode

  /** Task that was grabbed. */
  taskId: string

  /** All tasks that are changed by the pointer. */
  ids: ReadonlySet<string>

  /** Dates the pointer asks for. The plan may lead to others. */
  spans: ReadonlyMap<string, GanttDragSpan>
  progress: number | null
  segment: number | null

  /** Side the new dependency starts at, and where the pointer is on the timeline. */
  link: {
    side: GanttBarSide
    x: number
    y: number
    target: { id: string; side: GanttBarSide; isValid: boolean } | null
  } | null

  /** Where rows would go. */
  drop: { of: string; placement: GanttPlacement; row: number; isValid: boolean } | null

  /** Plan after the change. `null` when it would be rejected, or when calculating it is too slow. */
  preview: GanttState | null
  isRejected: boolean

  /** Place of the pointer in the window, for the tooltip. */
  point: GanttPoint
}

export interface GanttDragOptions {
  enabled: () => boolean
  activation: () => GanttActivation | undefined

  /** Minutes that dates are rounded to. Depends on the zoom by default. */
  snap: () => number | 'auto' | false
  rowHeight: () => number
  isRtl: () => boolean
  canMoveRows: () => boolean
  onEnd: (state: GanttDragState, result: { ok: boolean } | null) => void
}

/** Longest calculation in ms that still lets the dependent tasks follow the pointer. */
const PREVIEW_BUDGET = 40

/** Distance to a bar in px at which a new dependency snaps to it. */
const LINK_TOLERANCE = 24

/** Smallest width of a bar while it is resized, in minutes. */
const MIN_DURATION = 15 * MINUTE

/** Pointer interactions with bars and rows. */
export function useGanttDrag(
  controller: GanttController<any>,
  viewport: GanttViewport,
  options: GanttDragOptions,
) {
  const state = shallowRef<GanttDragState | null>(null)
  const isPanning = shallowRef(false)
  let session: PointerSession | null = null
  let frame = 0
  let isSlow = false

  onBeforeUnmount(() => session?.cancel())

  /** Minutes to round to, `null` when whole days are moved. */
  function getSnap() {
    const snap = options.snap()

    if (snap === false) {
      return 1
    }

    if (snap !== 'auto') {
      return snap >= 1440 ? null : Math.max(1, snap)
    }

    return !viewport.isHourScale.value ? null : viewport.dayWidth.value >= 1440 ? 15 : 60
  }

  const roundTime = (time: number, minutes: number) =>
    Math.round(time / (minutes * MINUTE)) * minutes * MINUTE

  /** Start of a bar at a position. Whole days start with the working time of the day. */
  function getStartAt(x: number) {
    const snap = getSnap()
    const { axis } = viewport

    return snap === null
      ? axis.value.toTime(Math.round(x / axis.value.dayWidth) * axis.value.dayWidth)
      : roundTime(axis.value.toTime(x), snap)
  }

  /** End of a bar at a position. It belongs to the day in front of the position. */
  function getEndAt(x: number) {
    const snap = getSnap()
    const { axis } = viewport

    if (snap !== null) {
      return roundTime(axis.value.toTime(x), snap)
    }

    const edge = Math.round(x / axis.value.dayWidth) * axis.value.dayWidth

    return roundTime(axis.value.toTime(Math.max(0, edge - 0.001)), 1)
  }

  /** Date after moving something by a distance in px. */
  function shift(time: number, distance: number) {
    const snap = getSnap()
    const { axis } = viewport

    if (snap === null) {
      const days = Math.round(distance / axis.value.dayWidth)

      return days === 0
        ? time
        : axis.value.toTime(axis.value.toX(time) + days * axis.value.dayWidth + 0.0001)
    }

    const target = axis.value.toTime(axis.value.toX(time) + distance)

    return Math.abs(distance) < 1 ? time : roundTime(target, snap)
  }

  const moveSpan = ({ start, end }: GanttScheduledTask, distance: number): GanttDragSpan => {
    const next = roundTime(shift(start, distance), 1)

    // The real end follows from the working time. The bar keeps its width under the pointer.
    return {
      start: next,
      end: Math.max(
        next,
        viewport.axis.value.toTime(
          viewport.axis.value.toX(next) +
            viewport.axis.value.toX(end) -
            viewport.axis.value.toX(start),
        ),
      ),
    }
  }

  const getOperation = (current: GanttDragState): GanttOperation | null => {
    const { mode, taskId, spans, progress, segment, link, drop, ids } = current
    const span = spans.get(taskId)

    switch (mode) {
      case 'move':
        return {
          type: 'task:update',
          updates: [...spans].map(([id, { start }]) => ({
            id,
            changes: { start: formatDate(start) },
          })),
        }
      case 'resize-start':
      case 'resize-end':
      case 'draw':
        return {
          type: 'task:update',
          updates: [
            {
              id: taskId,
              changes: {
                ...(mode === 'resize-end' ? {} : { start: formatDate(span!.start) }),
                end: formatDate(span!.end),
              },
            },
          ],
        }
      case 'segment': {
        const scheduled = controller.getScheduled(taskId)!

        return {
          type: 'task:update',
          updates: [
            {
              id: taskId,
              changes: {
                segments: scheduled.segments!.map((item, index) => {
                  const { start, end } = index === segment ? span! : item

                  return { start: formatDate(start), end: formatDate(end) }
                }),
              },
            },
          ],
        }
      }
      case 'progress':
        return progress === null
          ? null
          : { type: 'task:update', updates: [{ id: taskId, changes: { progress } }] }
      case 'link':
        return link?.target ? createLink(taskId, link.side, link.target.id, link.target.side) : null
      case 'row':
        return drop ? getRowOperation([...ids], drop) : null
    }
  }

  function getRowOperation(
    ids: string[],
    { of, placement }: { of: string; placement: GanttPlacement },
  ): GanttOperation {
    const { tree } = controller.state.value
    const parentId = placement === 'child' ? of : (tree.parents.get(of) ?? null)
    const siblings = tree.children.get(parentId) ?? []
    const index = siblings.findIndex(({ id }) => id === of)
    const beforeId =
      placement === 'child'
        ? null
        : placement === 'before'
          ? of
          : (siblings.slice(index + 1).find(({ id }) => !ids.includes(id))?.id ?? null)

    return { type: 'task:move', ids, position: { parentId, beforeId } }
  }

  function createLink(
    from: string,
    fromSide: GanttBarSide,
    to: string,
    toSide: GanttBarSide,
  ): GanttOperation {
    const type =
      `${fromSide === 'end' ? 'F' : 'S'}${toSide === 'end' ? 'F' : 'S'}` as GanttDependencyType

    return { type: 'dependency:create', dependencies: [{ id: createGanttId(), from, to, type }] }
  }

  /** Adds the plan after the change, unless it takes too long. */
  function withPreview(next: GanttDragState): GanttDragState {
    const operation = getOperation(next)

    if (!operation || isSlow || next.mode === 'link' || next.mode === 'row') {
      return next
    }

    const startedAt = performance.now()
    const preview = controller.preview(operation)

    isSlow = performance.now() - startedAt > PREVIEW_BUDGET

    return { ...next, preview, isRejected: preview === null }
  }

  /**
   * Runs one drag. `update` returns the next state for a distance in px on the timeline, or `null`
   * when nothing changed.
   */
  function start(
    event: PointerEvent,
    initial: Pick<GanttDragState, 'mode' | 'taskId'> & Partial<GanttDragState>,
    update: (context: {
      current: GanttDragState
      distance: number
      x: number
      y: number
    }) => Partial<GanttDragState> | null,
    activation?: GanttActivation,
  ) {
    if (event.button !== 0 || !options.enabled() || state.value) {
      return
    }

    let point: GanttPoint = { x: event.clientX, y: event.clientY }
    let origin = 0

    const tick = () => {
      frame = requestAnimationFrame(tick)

      const { value: current } = state
      const { value: element } = viewport.element

      if (!current || !element) {
        return
      }

      scrollAtEdges(element, point, current.mode)

      const x = viewport.getX(point.x)
      const changes = update({
        current,
        distance: x - origin,
        x,
        y: viewport.getY(point.y),
      })
      const isPointerMoved = current.point.x !== point.x || current.point.y !== point.y

      if (changes) {
        state.value = withPreview({ ...current, ...changes, point })
      } else if (isPointerMoved) {
        state.value = { ...current, point }
      }
    }

    session = startPointerSession(event, {
      ...options.activation(),
      ...activation,
      onStart(from) {
        isSlow = false
        point = from
        origin = viewport.getX(from.x)
        state.value = {
          ids: new Set([initial.taskId]),
          spans: new Map(),
          progress: null,
          segment: null,
          link: null,
          drop: null,
          preview: null,
          isRejected: false,
          point: from,
          ...initial,
        }
        frame = requestAnimationFrame(tick)
      },
      onMove(next) {
        point = next
      },
      onEnd(cancelled) {
        cancelAnimationFrame(frame)
        session = null

        const { value: last } = state

        if (!last) {
          return
        }

        // The last movement may not have been handled by a frame yet.
        const x = viewport.getX(point.x)
        const changes = update({
          current: last,
          distance: x - origin,
          x,
          y: viewport.getY(point.y),
        })
        const current = changes ? { ...last, ...changes } : last
        const isAllowed =
          (current.mode !== 'link' || current.link?.target?.isValid) &&
          (current.mode !== 'row' || current.drop?.isValid)
        const operation = cancelled || !isAllowed ? null : getOperation(current)

        state.value = null

        if (operation && !isUnchanged(current)) {
          void controller.execute(operation).then((result) => options.onEnd(current, result))
        } else {
          options.onEnd(current, null)
        }
      },
    })
  }

  function isUnchanged({ mode, taskId, spans, progress, segment }: GanttDragState) {
    const scheduled = controller.getScheduled(taskId)

    if (mode === 'progress') {
      return progress === null || progress === scheduled?.progress
    }

    if (mode === 'link' || mode === 'row' || mode === 'draw') {
      return false
    }

    const old = mode === 'segment' ? scheduled?.segments?.[segment!] : scheduled
    const span = spans.get(taskId)

    return !span || !old || (span.start === old.start && span.end === old.end)
  }

  function scrollAtEdges(element: HTMLElement, { x, y }: GanttPoint, mode: GanttDragMode) {
    const rect = element.getBoundingClientRect()
    const isRtl = options.isRtl()
    const gridWidth = rect.width - viewport.timelineWidth.value
    const left = isRtl ? rect.left : rect.left + gridWidth
    const right = isRtl ? rect.right - gridWidth : rect.right

    if (mode === 'link' || mode === 'row') {
      const speed = getScrollSpeed(
        y,
        rect.top + (rect.height - viewport.bodyHeight.value),
        rect.bottom,
      )

      if (speed !== 0) {
        viewport.setScrollTop(viewport.scrollTop.value + speed)
      }
    }

    if (mode !== 'row') {
      const speed = getScrollSpeed(x, left, right, { threshold: 40 })

      if (speed !== 0) {
        viewport.setScrollLeft(viewport.scrollLeft.value + (isRtl ? -speed : speed))
      }
    }
  }

  const isSameSpan = (a: GanttDragSpan | undefined, b: GanttDragSpan) =>
    a?.start === b.start && a.end === b.end

  /** Tasks that move together with one: the whole selection when it is part of it. */
  function getMovedIds(taskId: string) {
    const { selectedIds, state: plan } = controller

    return selectedIds.value.has(taskId)
      ? getTopmostIds(plan.value.tree, [...selectedIds.value]).filter(
          (id) => controller.getScheduled(id)?.scheduled && controller.can('task:schedule', id),
        )
      : [taskId]
  }

  function startMove(event: PointerEvent, taskId: string) {
    const ids = getMovedIds(taskId)
    const originals = new Map(ids.map((id) => [id, controller.getScheduled(id)!]))

    // Recurring and split tasks are moved as a whole.
    start(event, { mode: 'move', taskId, ids: new Set(ids) }, ({ current, distance }) => {
      const next = moveSpan(originals.get(taskId)!, distance)

      if (isSameSpan(current.spans.get(taskId), next)) {
        return null
      }

      return {
        spans: new Map([...originals].map(([id, original]) => [id, moveSpan(original, distance)])),
      }
    })
  }

  function startResize(event: PointerEvent, taskId: string, side: GanttBarSide) {
    const original = controller.getScheduled(taskId)!

    start(
      event,
      { mode: side === 'start' ? 'resize-start' : 'resize-end', taskId },
      ({ current, distance }) => {
        const { axis } = viewport
        // The axis may have grown to the left while scrolling.
        const x = axis.value.toX(original[side]) + distance
        const isBack = Math.abs(distance) < 1
        const next =
          side === 'start'
            ? {
                start: isBack
                  ? original.start
                  : Math.min(getStartAt(x), original.end - MIN_DURATION),
                end: original.end,
              }
            : {
                start: original.start,
                end: isBack ? original.end : Math.max(getEndAt(x), original.start + MIN_DURATION),
              }

        return isSameSpan(current.spans.get(taskId), next)
          ? null
          : { spans: new Map([[taskId, next]]) }
      },
      { distance: 2, touchDelay: 0 },
    )
  }

  function startSegment(event: PointerEvent, taskId: string, segment: number) {
    const { segments } = controller.getScheduled(taskId)!
    const original = segments![segment]
    const min = segments![segment - 1]?.end ?? -Infinity
    const max = segments![segment + 1]?.start ?? Infinity

    start(event, { mode: 'segment', taskId, segment }, ({ current, distance }) => {
      const { calendar } = viewport
      const work = calendar.value.between(original.start, original.end)
      const from = Math.max(min, shift(original.start, distance))
      const next = { start: from, end: calendar.value.add(from, work) }

      return next.end > max || isSameSpan(current.spans.get(taskId), next)
        ? null
        : { spans: new Map([[taskId, next]]) }
    })
  }

  function startProgress(event: PointerEvent, taskId: string) {
    const { start: from, end } = controller.getScheduled(taskId)!

    start(
      event,
      { mode: 'progress', taskId },
      ({ current, x }) => {
        const left = viewport.axis.value.toX(from)
        const width = viewport.axis.value.toX(end) - left
        const progress = clamp(Math.round(((x - left) / Math.max(1, width)) * 20) * 5, 0, 100)

        return progress === current.progress ? null : { progress }
      },
      { distance: 2, touchDelay: 0 },
    )
  }

  /** Bar below a position, with the side of it that is closer. */
  function findTarget(x: number, y: number, from: string, side: GanttBarSide) {
    const row = controller.rows.value[Math.floor(y / options.rowHeight())]

    if (row?.type !== 'task' || !row.scheduled.scheduled || row.id === from) {
      return null
    }

    const left = viewport.axis.value.toX(row.scheduled.start)
    const right = viewport.axis.value.toX(row.scheduled.end)

    if (x < left - LINK_TOLERANCE || x > right + LINK_TOLERANCE) {
      return null
    }

    const targetSide: GanttBarSide = x <= (left + right) / 2 ? 'start' : 'end'

    return {
      id: row.id,
      side: targetSide,
      isValid: controller.check(createLink(from, side, row.id, targetSide)) === null,
    }
  }

  function startLink(event: PointerEvent, taskId: string, side: GanttBarSide) {
    start(
      event,
      { mode: 'link', taskId },
      ({ current, x, y }) => {
        const { link } = current

        if (link && Math.abs(link.x - x) < 0.5 && Math.abs(link.y - y) < 0.5) {
          return null
        }

        const target = findTarget(x, y, taskId, side)
        const isSame = target?.id === link?.target?.id && target?.side === link?.target?.side

        return { link: { side, x, y, target: isSame ? (link?.target ?? null) : target } }
      },
      { distance: 2, touchDelay: 0 },
    )
  }

  /** Draws the bar of a task without dates. */
  function startDraw(event: PointerEvent, taskId: string) {
    const from = viewport.getX(event.clientX)
    const { dayWidth } = viewport.axis.value

    start(event, { mode: 'draw', taskId }, ({ current, x }) => {
      const isWide = getSnap() === null
      const left = isWide ? Math.floor(Math.min(from, x) / dayWidth) * dayWidth : Math.min(from, x)
      const right = isWide ? Math.ceil(Math.max(from, x) / dayWidth) * dayWidth : Math.max(from, x)
      const first = getStartAt(left)
      const next = { start: first, end: Math.max(getEndAt(right), first + HOUR) }

      return isSameSpan(current.spans.get(taskId), next)
        ? null
        : { spans: new Map([[taskId, next]]) }
    })
  }

  function startRow(event: PointerEvent, row: GanttTaskRow) {
    if (!options.canMoveRows()) {
      return
    }

    const { tree } = controller.state.value
    const ids = getTopmostIds(
      tree,
      controller.selectedIds.value.has(row.id) ? [...controller.selectedIds.value] : [row.id],
    )
    const inside = getSubtreeIds(tree, ids)

    start(
      event,
      { mode: 'row', taskId: row.id, ids: new Set(ids) },
      ({ current, y }) => {
        const { value: rows } = controller.rows
        const height = options.rowHeight()
        const index = clamp(Math.floor(y / height), 0, rows.length - 1)
        const target = rows[index]
        const share = clamp(y / height - index, 0, 1)

        if (target?.type !== 'task') {
          return current.drop ? { drop: null } : null
        }

        let of = target.id
        let line = index
        let placement: GanttPlacement = share < 0.3 ? 'before' : share > 0.7 ? 'after' : 'child'
        const next = rows[index + 1]

        // Below an expanded task comes its first child.
        if (placement === 'after' && target.expanded && next?.type === 'task') {
          of = next.id
          line = index + 1
          placement = 'before'
        }

        if (
          current.drop?.of === of &&
          current.drop.placement === placement &&
          current.drop.row === line
        ) {
          return null
        }

        const isValid =
          !inside.has(of) && controller.check(getRowOperation(ids, { of, placement })) === null

        return { drop: { of, placement, row: line, isValid } }
      },
      { distance: 4, touchDelay: 0 },
    )
  }

  /** Moves the timeline with the pointer. */
  function startPan(event: PointerEvent) {
    if (event.button !== 0 || event.pointerType === 'touch') {
      return
    }

    const from = { left: viewport.scrollLeft.value, top: viewport.scrollTop.value }
    let last = from.left

    startPointerSession(event, {
      distance: 3,
      onStart: () => {
        isPanning.value = true
      },
      onMove: ({ x, y }) => {
        const distance = (x - event.clientX) * (options.isRtl() ? -1 : 1)

        // Time that is added in front while panning moves the position.
        from.left += viewport.scrollLeft.value - last
        viewport.setScrollLeft(from.left - distance)
        last = viewport.scrollLeft.value
        viewport.setScrollTop(from.top - (y - event.clientY))
      },
      onEnd: () => {
        isPanning.value = false
      },
    })
  }

  /** Scheduled values of a task as they are shown right now. */
  function getShown(id: string): GanttScheduledTask | undefined {
    const current = state.value
    const scheduled = current?.preview?.schedule.tasks.get(id) ?? controller.getScheduled(id)
    const span = current?.preview ? undefined : current?.spans.get(id)

    // Without a preview at least the dragged tasks follow the pointer.
    return scheduled && span && current?.segment === null
      ? { ...scheduled, ...span, scheduled: true, segments: null }
      : scheduled
  }

  /** Dates the pointer asks for, when the plan leads to different ones. */
  const ghost = computed(() => {
    const current = state.value

    if (!current || (!current.preview && !current.isRejected) || current.mode === 'segment') {
      return null
    }

    const span = current.spans.get(current.taskId)
    const shown = current.preview?.schedule.tasks.get(current.taskId)

    if (
      !span ||
      (shown && startOfDay(shown.start) === startOfDay(span.start) && shown.end === span.end)
    ) {
      return null
    }

    const { axis } = viewport
    const isClose =
      shown &&
      Math.abs(axis.value.toX(shown.start) - axis.value.toX(span.start)) < 2 &&
      Math.abs(axis.value.toX(shown.end) - axis.value.toX(span.end)) < 2

    return isClose ? null : { taskId: current.taskId, ...span }
  })

  /** Changes dates of tasks by steps of the timeline. */
  async function nudge(taskId: string, mode: 'move' | 'resize-end', direction: -1 | 1) {
    const { axis } = viewport
    const scheduled = controller.getScheduled(taskId)
    const snap = getSnap()

    if (!scheduled?.scheduled || !options.enabled()) {
      return null
    }

    const step =
      snap === null ? axis.value.dayWidth : (axis.value.dayWidth * Math.max(snap, 15)) / 1440
    const ids = mode === 'move' ? getMovedIds(taskId) : [taskId]

    return controller.execute({
      type: 'task:update',
      updates: ids.map((id) => {
        const task = controller.getScheduled(id)!

        return {
          id,
          changes:
            mode === 'move'
              ? { start: formatDate(roundTime(shift(task.start, step * direction), 1)) }
              : {
                  end: formatDate(
                    Math.max(
                      getEndAt(axis.value.toX(task.end) + step * direction),
                      task.start + HOUR,
                    ),
                  ),
                },
        }
      }),
    })
  }

  return {
    state,
    isPanning,
    ghost,
    getShown,
    startMove,
    startResize,
    startSegment,
    startProgress,
    startLink,
    startDraw,
    startRow,
    startPan,
    nudge,
    cancel: () => session?.cancel(),
  }
}

export type GanttDrag = ReturnType<typeof useGanttDrag>
