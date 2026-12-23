import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  watch,
  type Ref,
  type ShallowRef,
} from 'vue'
import {
  getScrollParents,
  scrollAtEdges,
  type KanbanAutoScrollOptions,
} from '../core/dnd/auto-scroll'
import {
  containsPoint,
  getCollisionDetector,
  intersectRects,
  type KanbanCollisionDetection,
  type KanbanDropCell,
  type KanbanRect,
} from '../core/dnd/collision'
import {
  startPointerSession,
  type KanbanActivation,
  type KanbanPoint,
  type PointerSession,
} from '../core/dnd/pointer-session'
import { prepareTransfer, transferCards } from '../core/dnd/transfer-cards'
import { getRejectionMessage } from '../labels'
import type { KanbanCard, KanbanRejection } from '../types'
import type { KanbanCardInput, KanbanController } from './use-kanban'

/** Place where dragged cards would land. */
export interface KanbanDropTarget {
  laneId: string
  columnId: string

  /** Card the dragged ones would be in front of, `null` for the end. */
  beforeId: string | null

  /** Why the cards cannot be dropped here. */
  rejection: KanbanRejection | null

  /** Height of the dragged card in px, for the placeholder. */
  height: number
}

export interface KanbanDragState {
  type: 'card' | 'column' | 'swimlane'
  ids: string[]

  /** Entity under the pointer. */
  activeId: string
  mode: 'pointer' | 'keyboard'

  /** Size of the dragged element. */
  width: number
  height: number

  /** Whether the preview is on its way to where the card was dropped. */
  settling: boolean
}

/** Position of a dragged column or swimlane among its siblings. */
export interface KanbanEntityDropTarget {
  type: 'column' | 'swimlane'
  beforeId: string | null

  /** Last sibling, which shows the indicator behind it when `beforeId` is `null`. */
  lastId: string
}

/** Turns something dragged from outside of the board into cards. */
export interface KanbanExternalDrop {
  /** Whether the board takes what is dragged. Only `types` can be read before the drop. */
  accept: (event: DragEvent) => boolean

  /** Cards to create. */
  getCards: (
    event: DragEvent,
    location: { columnId: string; laneId: string },
  ) => Omit<KanbanCardInput<any>, 'columnId'>[] | null | undefined
}

export type KanbanDropAnimation = { duration?: number; easing?: string } | false

export interface UseKanbanDndOptions {
  /** Root of the board. */
  root: Ref<HTMLElement | null>

  /** Scrolling element that contains the cells. */
  viewport: Ref<HTMLElement | null>
  enabled: () => boolean

  /** Boards with the same group exchange cards. */
  group: () => string | undefined
  withHandle: () => boolean
  isCardDraggable: () => ((card: KanbanCard<any>) => boolean) | undefined
  collisionDetection: () => KanbanCollisionDetection | undefined
  autoScroll: () => boolean | KanbanAutoScrollOptions | undefined
  activation: () => KanbanActivation | undefined
  dropAnimation: () => KanbanDropAnimation | undefined
  externalDrop: () => KanbanExternalDrop | undefined

  /** Adapts cards that come from another board. */
  mapIncomingCard: () => ((card: KanbanCard<any>) => KanbanCard<any>) | undefined
  isRtl: () => boolean

  /** Reads a message to users of a screen reader. */
  announce: (message: string) => void

  /** Moves the focus to a card, and the card into view. */
  focusCard: (id: string) => void
}

interface Board {
  controller: KanbanController<any>
  root: Ref<HTMLElement | null>
  target: ShallowRef<KanbanDropTarget | null>
  getCells: () => KanbanDropCell[]
  mapIncomingCard: () => ((card: KanbanCard<any>) => KanbanCard<any>) | undefined
  focusCard: (id: string) => void
}

/** Mounted boards by group. Filled in the browser only, so it is not shared by server requests. */
const boardsByGroup = new Map<string, Set<Board>>()

const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, [contenteditable="true"], [data-kanban-no-drag]'

const DEFAULT_DROP_DURATION = 180

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const toRect = ({ left, top, width, height }: DOMRect): KanbanRect => ({ left, top, width, height })

const isSameTarget = (a: KanbanDropTarget | null, b: KanbanDropTarget | null) =>
  a === b ||
  (!!a &&
    !!b &&
    a.laneId === b.laneId &&
    a.columnId === b.columnId &&
    a.beforeId === b.beforeId &&
    a.rejection === b.rejection)

/** Finds an element by a data attribute. Ids are opaque, so they are not put into a selector. */
export function findByData(
  root: Element | null | undefined,
  selector: string,
  key: string,
  id: string,
): HTMLElement | null {
  return (
    [...(root?.querySelectorAll<HTMLElement>(selector) ?? [])].find(
      (element) => element.dataset[key] === id,
    ) ?? null
  )
}

/** Pointer dragging for cards, columns and swimlanes, plus keyboard movement for cards. */
export function useKanbanDnd(controller: KanbanController<any>, options: UseKanbanDndOptions) {
  const { labels } = controller
  const drag = shallowRef<KanbanDragState | null>(null)

  /** Where cards would land on this board, which may come from another one. */
  const target = shallowRef<KanbanDropTarget | null>(null)
  const entityTarget = shallowRef<KanbanEntityDropTarget | null>(null)
  const draggedIds = computed<ReadonlySet<string>>(() =>
    drag.value?.type === 'card' ? new Set(drag.value.ids) : new Set(),
  )
  const draggedCards = computed(() =>
    drag.value?.type === 'card' ? drag.value.ids.flatMap((id) => controller.getCard(id) ?? []) : [],
  )

  /** Element that follows the pointer. Moved directly, rendering on every move would be wasteful. */
  const overlay = shallowRef<HTMLElement | null>(null)

  let session: PointerSession | null = null
  let pointer: KanbanPoint = { x: 0, y: 0 }
  let grabOffset: KanbanPoint = { x: 0, y: 0 }
  let frame = 0
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  let targetBoard: Board | null = null
  let rejections = new Map<string, KanbanRejection | null>()

  const board: Board = {
    controller,
    root: options.root,
    target,
    mapIncomingCard: options.mapIncomingCard,
    focusCard: options.focusCard,
    getCells() {
      const viewport = options.viewport.value

      if (!viewport) {
        return []
      }

      const clip = toRect(viewport.getBoundingClientRect())

      return [...viewport.querySelectorAll<HTMLElement>('[data-kanban-cell]')].flatMap(
        (element) => {
          const rect = intersectRects(toRect(element.getBoundingClientRect()), clip)

          return rect
            ? [
                {
                  laneId: element.dataset.laneId!,
                  columnId: element.dataset.columnId!,
                  rect,
                  element,
                },
              ]
            : []
        },
      )
    },
  }

  let registeredGroup: string | undefined

  function unregister() {
    if (registeredGroup !== undefined) {
      const boards = boardsByGroup.get(registeredGroup)

      boards?.delete(board)

      if (boards?.size === 0) {
        boardsByGroup.delete(registeredGroup)
      }
    }

    registeredGroup = undefined
  }

  function register(group: string | undefined) {
    unregister()

    if (group !== undefined) {
      const boards = boardsByGroup.get(group) ?? new Set()

      boards.add(board)
      boardsByGroup.set(group, boards)
      registeredGroup = group
    }
  }

  onMounted(() => register(options.group()))
  watch(options.group, register)

  const getBoards = () =>
    registeredGroup === undefined ? [board] : [...boardsByGroup.get(registeredGroup)!]

  function setTarget(nextBoard: Board | null, next: KanbanDropTarget | null) {
    if (targetBoard && targetBoard !== nextBoard) {
      targetBoard.target.value = null
    }

    targetBoard = nextBoard

    if (nextBoard && !isSameTarget(nextBoard.target.value, next)) {
      nextBoard.target.value = next
    }
  }

  /** Rules look at the whole board, so their answer is kept for as long as the drag lasts. */
  function getRejection(where: Board, laneId: string, columnId: string): KanbanRejection | null {
    const key = JSON.stringify([getBoards().indexOf(where), laneId, columnId])
    const known = rejections.get(key)

    if (known !== undefined) {
      return known
    }

    const to = { columnId, swimlaneId: laneId }
    const ids = drag.value?.ids ?? []
    const rejection =
      where === board
        ? controller.checkMove(ids, to)
        : (controller.check({ type: 'card:delete', cardIds: ids }) ??
          where.controller.check({
            type: 'card:add',
            ...prepareTransfer(where.controller, draggedCards.value, to, {
              mapCard: where.mapIncomingCard(),
            }),
          }))

    rejections.set(key, rejection)

    return rejection
  }

  /** Cards of a cell without the ones that are being dragged. */
  const getRestingCards = (where: Board, laneId: string, columnId: string) =>
    where.controller
      .getCellCards(laneId, columnId)
      .filter((card) => where !== board || !draggedIds.value.has(card.id))

  const createTarget = (
    where: Board,
    laneId: string,
    columnId: string,
    beforeId: string | null,
  ): KanbanDropTarget => ({
    laneId,
    columnId,
    beforeId,
    rejection: getRejection(where, laneId, columnId),
    height: drag.value?.height ?? 0,
  })

  function canDragCard(card: KanbanCard<any>) {
    return (
      options.enabled() &&
      !controller.readOnly.value &&
      !card.locked &&
      controller.can('card:move', { card, column: controller.getColumn(card.columnId) }) &&
      (options.isCardDraggable()?.(card) ?? true)
    )
  }

  function start(state: Omit<KanbanDragState, 'settling'>) {
    clearTimeout(settleTimer)
    rejections = new Map()
    drag.value = { ...state, settling: false }
    controller.emit('dragStart', { type: state.type, ids: state.ids })
  }

  function reset() {
    cancelAnimationFrame(frame)
    clearTimeout(settleTimer)
    frame = 0
    session = null
    setTarget(null, null)
    entityTarget.value = null
    drag.value = null
  }

  function finish(dropped: boolean) {
    const state = drag.value

    if (state) {
      controller.emit('dragEnd', { type: state.type, ids: state.ids, dropped })
    }
  }

  const getPosition = (where: Board, { laneId, columnId, beforeId }: KanbanDropTarget) => {
    const list = getRestingCards(where, laneId, columnId)
    const index = beforeId ? list.findIndex((card) => card.id === beforeId) : list.length

    return {
      position: index + 1,
      total: list.length + 1,
      column: where.controller.getColumn(columnId)?.title ?? columnId,
    }
  }

  const getTitle = () => controller.getCard(drag.value?.activeId ?? '')?.title ?? ''

  /** Moves the dragged cards to the current target. Returns whether they were moved. */
  function dropCards(): boolean {
    const where = targetBoard
    const to = where?.target.value
    const state = drag.value

    if (!where || !to || !state) {
      return false
    }

    const { ids, activeId } = state
    const location = { columnId: to.columnId, swimlaneId: to.laneId, beforeId: to.beforeId }

    if (to.rejection) {
      options.announce(
        labels.value.announceRejected(getRejectionMessage(labels.value, to.rejection)),
      )
    } else {
      const { position, total, column } = getPosition(where, to)

      options.announce(labels.value.announceDrop(getTitle(), position, total, column))
    }

    if (where !== board) {
      void transferCards(controller, where.controller, ids, location, {
        mapCard: where.mapIncomingCard(),
      })

      return !to.rejection
    }

    // With a sort the position is decided by the sort. Only another cell makes a difference.
    const source = controller.getCard(activeId)
    const isSameCell =
      !!source &&
      controller.getCellCards(to.laneId, to.columnId).some((card) => card.id === activeId)

    if (!controller.isManualOrder.value && isSameCell && ids.length === 1) {
      return false
    }

    void controller.moveCards(ids, location)

    return !to.rejection
  }

  function getDragRect(): KanbanRect {
    return {
      left: pointer.x - grabOffset.x,
      top: pointer.y - grabOffset.y,
      width: drag.value?.width ?? 0,
      height: drag.value?.height ?? 0,
    }
  }

  function placeOverlay() {
    const { left, top } = getDragRect()

    if (overlay.value) {
      overlay.value.style.transform = `translate3d(${left}px, ${top}px, 0)`
    }
  }

  watch(overlay, placeOverlay, { flush: 'post' })

  function findCardTarget() {
    const boards = getBoards()
    const inside = boards.filter((item) => {
      const rect = item.root.value?.getBoundingClientRect()

      return !!rect && containsPoint(toRect(rect), pointer)
    })

    const where = inside.includes(board) ? board : inside[0]

    if (!where || where.controller.readOnly.value) {
      setTarget(null, null)
      return
    }

    const cell = getCollisionDetector(options.collisionDetection())({
      pointer,
      dragRect: getDragRect(),
      cells: where.getCells(),
    })

    if (!cell) {
      setTarget(null, null)
      return
    }

    const list = getRestingCards(where, cell.laneId, cell.columnId)
    let beforeId: string | null = null

    if (where.controller.isManualOrder.value) {
      // Measured by the pointer, or by the card when it is the card that decides about the cell.
      const y =
        options.collisionDetection() === undefined || options.collisionDetection() === 'pointer'
          ? pointer.y
          : getDragRect().top + getDragRect().height / 2
      const elements = [...cell.element.querySelectorAll<HTMLElement>('[data-card-id]')].filter(
        (element) =>
          (where !== board || !draggedIds.value.has(element.dataset.cardId!)) &&
          element.getBoundingClientRect().height > 0,
      )
      const next = elements.find((element) => {
        const rect = element.getBoundingClientRect()

        return y < rect.top + rect.height / 2
      })

      if (next) {
        beforeId = next.dataset.cardId!
      } else if (elements.length > 0) {
        // The last rendered card is not the last one of a virtualized column.
        const last = list.findIndex((card) => card.id === elements.at(-1)!.dataset.cardId)

        beforeId = list[last + 1]?.id ?? null
      }
    }

    setTarget(where, createTarget(where, cell.laneId, cell.columnId, beforeId))
  }

  function findEntityTarget(type: 'column' | 'swimlane', id: string) {
    const isColumn = type === 'column'
    const siblingIds = isColumn
      ? controller.columnLayout.value.header.find((cell) => cell.column.id === id)?.siblingIds
      : controller.laneLayout.value.byId
          .get(id)
          ?.siblingIds.filter((item) => controller.laneLayout.value.byId.get(item)?.swimlane)
    const siblings = (siblingIds ?? []).flatMap((item) => {
      const element = isColumn
        ? findByData(options.root.value, '[data-kanban-column]', 'kanbanColumn', item)
        : findByData(options.root.value, '[data-kanban-lane]', 'kanbanLane', item)

      return element ? [{ id: item, rect: element.getBoundingClientRect() }] : []
    })

    if (siblings.length === 0) {
      return
    }

    const next = siblings.find(({ rect }) => {
      if (!isColumn) {
        return pointer.y < rect.top + rect.height / 2
      }

      const middle = rect.left + rect.width / 2

      return options.isRtl() ? pointer.x > middle : pointer.x < middle
    })
    const beforeId = next?.id ?? null

    if (entityTarget.value?.beforeId !== beforeId || entityTarget.value.type !== type) {
      entityTarget.value = { type, beforeId, lastId: siblings.at(-1)!.id }
    }
  }

  function tick() {
    frame = 0

    const state = drag.value

    if (!state || state.mode !== 'pointer' || state.settling) {
      return
    }

    placeOverlay()

    if (state.type === 'card') {
      findCardTarget()
    } else {
      findEntityTarget(state.type, state.activeId)
    }

    const autoScroll = options.autoScroll() ?? true

    if (autoScroll) {
      const where = targetBoard ?? board
      const cell = where.target.value
      const element = cell
        ? where
            .getCells()
            .find((item) => item.laneId === cell.laneId && item.columnId === cell.columnId)?.element
        : options.viewport.value

      const scrolled = scrollAtEdges(
        // A column may scroll on its own, inside of its cell.
        getScrollParents(
          element?.querySelector('[data-kanban-scroller]') ?? element ?? options.viewport.value,
        ),
        pointer,
        autoScroll === true ? undefined : autoScroll,
      )

      // What is under the pointer changes while the content moves below it.
      if (scrolled) {
        schedule()
      }
    }
  }

  function schedule() {
    if (!frame) {
      frame = requestAnimationFrame(tick)
    }
  }

  /** Lets the preview glide to where the card is now. */
  async function settle(id: string, where: Board) {
    const animation = options.dropAnimation() ?? {}
    const element = overlay.value
    const state = drag.value

    if (animation === false || !element || !state || prefersReducedMotion()) {
      reset()
      return
    }

    const { duration = DEFAULT_DROP_DURATION, easing = 'ease' } = animation

    drag.value = { ...state, settling: true }
    setTarget(null, null)
    await nextTick()

    const card = findByData(where.root.value, '[data-card-id]', 'cardId', id)
    const rect = card?.getBoundingClientRect()

    // The card may be outside of what a virtualized column renders.
    if (!rect || rect.width === 0 || drag.value?.activeId !== id) {
      reset()
      return
    }

    element.style.transition = `transform ${duration}ms ${easing}`
    element.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`
    settleTimer = setTimeout(reset, duration)
  }

  function beginPointer(
    event: PointerEvent,
    element: HTMLElement,
    type: KanbanDragState['type'],
    id: string,
  ) {
    const rect = element.getBoundingClientRect()

    grabOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top }

    session = startPointerSession(event, {
      ...options.activation(),
      onStart: (point) => {
        const isSelected = type === 'card' && controller.selectedIds.value.has(id)
        const selected = isSelected
          ? controller.selectedCards.value.filter(canDragCard).map((card) => card.id)
          : []

        pointer = point
        start({
          type,
          ids: selected.length > 1 ? selected : [id],
          activeId: id,
          mode: 'pointer',
          width: rect.width,
          height: rect.height,
        })
        schedule()
      },
      onMove: (point) => {
        pointer = point
        placeOverlay()
        schedule()
      },
      onEnd: (cancelled) => {
        const where = targetBoard ?? board

        if (cancelled) {
          options.announce(labels.value.announceCancel(getTitle()))
          finish(false)
          reset()
          return
        }

        // The last move may not have been looked at yet.
        cancelAnimationFrame(frame)
        tick()

        if (type === 'card') {
          const dropped = dropCards()

          finish(dropped)
          void settle(id, dropped ? where : board)
          return
        }

        const to = entityTarget.value

        if (to && to.beforeId !== id) {
          void (type === 'column'
            ? controller.moveColumn(id, to.beforeId)
            : controller.moveSwimlane(id, to.beforeId))
        }

        finish(!!to)
        reset()
      },
    })
  }

  /** The only listener of the board. Thousands of cards do not need one each. */
  function onPointerdown(event: PointerEvent) {
    const element = event.target as HTMLElement

    if (
      event.button !== 0 ||
      !event.isPrimary ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !options.enabled() ||
      (drag.value && !drag.value.settling)
    ) {
      return
    }

    const handle = element.closest<HTMLElement>('[data-kanban-handle]')
    const interactive = element.closest(INTERACTIVE_SELECTOR)

    // Handles are buttons themselves. Everything else that can be used keeps its behavior.
    if (interactive && interactive !== handle) {
      return
    }

    const card = element.closest<HTMLElement>('[data-card-id]')

    if (card) {
      const data = controller.getCard(card.dataset.cardId!)

      if (data && canDragCard(data) && (handle || !options.withHandle())) {
        beginPointer(event, card, 'card', data.id)
      }

      return
    }

    const column = element.closest<HTMLElement>('[data-kanban-column]')

    if (column) {
      const data = controller.getColumn(column.dataset.kanbanColumn!)

      if (data && !data.locked && controller.can('column:move', { column: data })) {
        beginPointer(event, column, 'column', data.id)
      }

      return
    }

    const lane = element.closest<HTMLElement>('[data-kanban-lane]')
    const swimlane =
      lane && controller.laneLayout.value.byId.get(lane.dataset.kanbanLane!)?.swimlane

    if (lane && swimlane && !swimlane.locked && controller.can('swimlane:move', { swimlane })) {
      beginPointer(event, lane, 'swimlane', swimlane.id)
    }
  }

  /**
   * Keeps the browser from scrolling with the finger that drags.
   *
   * The listener has to exist before the finger touches the screen: Safari on iOS does not let
   * listeners that are added later prevent anything.
   */
  function onTouchmove(event: TouchEvent) {
    if (session && drag.value && !drag.value.settling && event.cancelable) {
      event.preventDefault()
    }
  }

  /** Starts to move a card with the keyboard. Returns whether that is possible. */
  function pickUp(id: string): boolean {
    const card = controller.getCard(id)

    if (!card || drag.value || !canDragCard(card)) {
      return false
    }

    const selected = controller.selectedIds.value.has(id)
      ? controller.selectedCards.value.filter(canDragCard).map((item) => item.id)
      : []
    const columnId = controller.columnLayout.value.trackByKey.get(card.columnId)

    if (!columnId) {
      return false
    }

    const laneId = controller.laneLayout.value.getLaneId(card)
    const list = controller.getCellCards(laneId, columnId)
    const rect = findByData(
      options.root.value,
      '[data-card-id]',
      'cardId',
      id,
    )?.getBoundingClientRect()

    start({
      type: 'card',
      ids: selected.length > 1 ? selected : [id],
      activeId: id,
      mode: 'keyboard',
      width: rect?.width ?? 0,
      height: rect?.height ?? 0,
    })

    const following = list
      .slice(list.findIndex((item) => item.id === id) + 1)
      .find((item) => !draggedIds.value.has(item.id))
    const to = createTarget(board, laneId, columnId, following?.id ?? null)

    setTarget(board, to)

    const { position, total, column } = getPosition(board, to)

    options.announce(labels.value.announcePickUp(card.title, position, total, column))

    return true
  }

  /** Moves the drop target. `left` and `right` follow the direction of the text. */
  function moveTarget(direction: 'up' | 'down' | 'left' | 'right' | 'start' | 'end') {
    const current = target.value

    if (drag.value?.mode !== 'keyboard' || !current) {
      return
    }

    const tracks = controller.columnLayout.value.tracks
    const lanes = controller.visibleLanes.value.filter((lane) => lane.isLeaf && !lane.collapsed)
    let { laneId, columnId } = current
    const list = getRestingCards(board, laneId, columnId)
    const index = current.beforeId
      ? list.findIndex((card) => card.id === current.beforeId)
      : list.length
    const laneIndex = lanes.findIndex((lane) => lane.id === laneId)
    const isManual = controller.isManualOrder.value
    let next = index

    if (direction === 'start') {
      next = 0
    } else if (direction === 'end') {
      next = list.length
    } else if (direction === 'up') {
      if (index > 0 && isManual) {
        next = index - 1
      } else if (laneIndex > 0) {
        laneId = lanes[laneIndex - 1].id
        next = Number.POSITIVE_INFINITY
      }
    } else if (direction === 'down') {
      if (index < list.length && isManual) {
        next = index + 1
      } else if (laneIndex >= 0 && laneIndex < lanes.length - 1) {
        laneId = lanes[laneIndex + 1].id
        next = 0
      }
    } else {
      const step = (direction === 'right') === !options.isRtl() ? 1 : -1
      const position = tracks.findIndex((track) => track.id === columnId)

      columnId = tracks[position + step]?.id ?? columnId
    }

    const destination = getRestingCards(board, laneId, columnId)
    const beforeId = isManual ? (destination[next]?.id ?? null) : null
    const to = createTarget(board, laneId, columnId, beforeId)

    setTarget(board, to)

    const { position, total, column } = getPosition(board, to)
    const message = labels.value.announceMove(getTitle(), position, total, column)

    options.announce(
      to.rejection ? `${message} ${getRejectionMessage(labels.value, to.rejection)}` : message,
    )
    void nextTick(() => {
      options.root.value
        ?.querySelector('[data-kanban-placeholder]')
        ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    })
  }

  /** Drops a card that was picked up with the keyboard. */
  function dropWithKeyboard() {
    const state = drag.value

    if (state?.mode !== 'keyboard') {
      return
    }

    finish(dropCards())
    reset()
    options.focusCard(state.activeId)
  }

  function cancel() {
    if (session) {
      session.cancel()
      return
    }

    const state = drag.value

    if (state) {
      options.announce(labels.value.announceCancel(getTitle()))
      finish(false)
      reset()
      options.focusCard(state.activeId)
    }
  }

  // A dragged card can be deleted by somebody else.
  watch(draggedCards, (cards) => {
    const state = drag.value

    if (
      state?.type === 'card' &&
      !state.settling &&
      !cards.some((card) => card.id === state.activeId)
    ) {
      cancel()
    }
  })

  const externalTarget = shallowRef<{
    laneId: string
    columnId: string
    cardId: string | null
  } | null>(null)

  const hasFiles = (event: DragEvent) => [...(event.dataTransfer?.types ?? [])].includes('Files')

  function getExternalTarget(event: DragEvent) {
    const element = event.target as HTMLElement
    const cell = element.closest<HTMLElement>('[data-kanban-cell]')

    if (!cell || controller.readOnly.value) {
      return null
    }

    const location = { laneId: cell.dataset.laneId!, columnId: cell.dataset.columnId! }

    if (options.externalDrop()?.accept(event)) {
      const column = controller.getColumn(location.columnId)

      return controller.can('card:create', { column }) && column?.allowAdd !== false
        ? { ...location, cardId: null }
        : null
    }

    // Files dropped on a card become attachments.
    const id = element.closest<HTMLElement>('[data-card-id]')?.dataset.cardId
    const card = id ? controller.getCard(id) : undefined

    return hasFiles(event) && card && !card.locked && controller.can('card:attach', { card })
      ? { ...location, cardId: card.id }
      : null
  }

  function onDragover(event: DragEvent) {
    const next = getExternalTarget(event)

    if (next) {
      event.preventDefault()
    }

    const current = externalTarget.value

    if (
      current?.laneId !== next?.laneId ||
      current?.columnId !== next?.columnId ||
      current?.cardId !== next?.cardId
    ) {
      externalTarget.value = next
    }
  }

  function onDragleave(event: DragEvent) {
    if (!options.root.value?.contains(event.relatedTarget as Node | null)) {
      externalTarget.value = null
    }
  }

  function onDrop(event: DragEvent) {
    const to = getExternalTarget(event)

    externalTarget.value = null

    if (!to) {
      return
    }

    event.preventDefault()

    if (to.cardId) {
      void controller.addAttachments(to.cardId, [...(event.dataTransfer?.files ?? [])])
      return
    }

    const cards = options.externalDrop()?.getCards(event, to) ?? []

    controller.batch(() =>
      cards.forEach((card) => {
        void controller.addCard(
          { ...card, columnId: to.columnId },
          { columnId: to.columnId, swimlaneId: to.laneId },
        )
      }),
    )
  }

  onBeforeUnmount(() => {
    session?.cancel()
    reset()
    unregister()
  })

  return {
    drag,
    draggedIds,
    draggedCards,
    target,
    entityTarget,
    externalTarget,
    overlay,
    canDragCard,
    pickUp,
    moveTarget,
    dropWithKeyboard,
    cancel,
    listeners: {
      onPointerdown,
      onTouchmove,
      onDragover,
      onDragleave,
      onDrop,
    },
  }
}

export type KanbanDnd = ReturnType<typeof useKanbanDnd>
