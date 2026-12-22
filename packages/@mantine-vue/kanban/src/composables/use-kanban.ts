import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  ref,
  shallowRef,
  toValue,
  unref,
  watch,
  type ComputedRef,
  type MaybeRef,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'
import { aggregateCards, getLimitStatus, measureCards } from '../core/aggregate'
import type { KanbanLimitStatus } from '../core/aggregate'
import { createEmitter } from '../core/emitter'
import { createBuiltInGroupings } from '../core/groupings'
import {
  createCells,
  createColumnLayout,
  createLaneLayout,
  getCellKey,
  getGroupId,
  reuseLanes,
  ROOT_LANE_ID,
  UNASSIGNED_LANE_ID,
  type KanbanCells,
  type KanbanColumnLayout,
  type KanbanLane,
  type KanbanLaneLayout,
} from '../core/layout'
import { getColumnKeyMap, getSubtreeIds, reduceBoard } from '../core/operations'
import {
  applyFields,
  applyPatch,
  createPatch,
  invertPatch,
  isEmptyPatch,
  toActivities,
  toChangeSet,
} from '../core/patch'
import { resolvePermissions } from '../core/permissions'
import {
  countActiveFilters,
  DEFAULT_PRIORITIES,
  createSearchPredicate,
  isOverdue,
  matchesFilters,
  sortCards,
  type KanbanQueryContext,
} from '../core/query'
import { applyEffects, evaluateOperation, toRejection, type KanbanRuleOptions } from '../core/rules'
import { cardsToCsv, parseBoard, serializeBoard, type KanbanCsvColumn } from '../core/transfer'
import { createKanbanId, isPromiseLike, isSameArray, toArray } from '../core/utils'
import { mergeKanbanLabels, type KanbanLabels, type KanbanLabelsOverride } from '../labels'
import type {
  KanbanActivity,
  KanbanAdapter,
  KanbanAggregation,
  KanbanAggregationResult,
  KanbanAttachment,
  KanbanBoardData,
  KanbanCard,
  KanbanCardTemplate,
  KanbanCardUpdate,
  KanbanChangeSet,
  KanbanChangeSource,
  KanbanColumn,
  KanbanData,
  KanbanDependencyType,
  KanbanEntityChange,
  KanbanFilters,
  KanbanGrouping,
  KanbanHistoryEntry,
  KanbanInterceptor,
  KanbanInterceptorResult,
  KanbanLabel,
  KanbanLocation,
  KanbanOperation,
  KanbanOperationType,
  KanbanPatch,
  KanbanPermissionAction,
  KanbanPermissionContext,
  KanbanPermissions,
  KanbanPersistResult,
  KanbanPosition,
  KanbanPriority,
  KanbanRejection,
  KanbanRemoteEvent,
  KanbanResult,
  KanbanRule,
  KanbanSort,
  KanbanSwimlane,
  KanbanTransition,
  KanbanUser,
  KanbanViewState,
} from '../types'
import { useEntityList } from './use-entity-list'

export type KanbanStatus = 'loading' | 'ready' | 'error'

/** Stores the presentation of a board between visits. May be asynchronous. */
export interface KanbanViewStorage {
  load: (key: string) => Partial<KanbanViewState> | null | Promise<Partial<KanbanViewState> | null>
  save: (key: string, state: KanbanViewState) => void | Promise<void>
}

/** Change that was applied to the board. */
export interface KanbanChangeEvent<TData = KanbanData> {
  operation: KanbanOperation<TData>
  patch: KanbanPatch<TData>
  source: KanbanChangeSource
}

export interface KanbanDragInfo {
  type: 'card' | 'column' | 'swimlane'
  ids: string[]
}

export interface KanbanEvents<TData = KanbanData> {
  /** After an operation changed the board. */
  change: KanbanChangeEvent<TData>

  /** An operation did not pass a check. */
  reject: { operation: KanbanOperation<TData>; rejection: KanbanRejection }

  /** Loading or saving failed. `operation` is set when a change was rolled back. */
  error: { error: unknown; operation?: KanbanOperation<TData> }

  /** The adapter delivered the board. */
  load: { cards: KanbanCard<TData>[] }

  /** One record per changed entity. */
  activity: KanbanActivity

  dragStart: KanbanDragInfo
  dragEnd: KanbanDragInfo & { dropped: boolean }
}

export interface UseKanbanOptions<TData = KanbanData> {
  /** Controlled cards. A writable ref is kept in sync both ways. */
  cards?: MaybeRefOrGetter<KanbanCard<TData>[] | undefined>
  defaultCards?: KanbanCard<TData>[]
  onCardsChange?: (cards: KanbanCard<TData>[]) => void

  /** Controlled columns. A writable ref is kept in sync both ways. */
  columns?: MaybeRefOrGetter<KanbanColumn[] | undefined>
  defaultColumns?: KanbanColumn[]
  onColumnsChange?: (columns: KanbanColumn[]) => void

  /** Controlled swimlanes. A writable ref is kept in sync both ways. */
  swimlanes?: MaybeRefOrGetter<KanbanSwimlane[] | undefined>
  defaultSwimlanes?: KanbanSwimlane[]
  onSwimlanesChange?: (swimlanes: KanbanSwimlane[]) => void

  /** Connection to a backend. */
  adapter?: MaybeRefOrGetter<KanbanAdapter<TData> | undefined>

  /** Whether the board is loaded on mount. @default true */
  autoLoad?: boolean

  /**
   * Whether search, filters and sort are left to the adapter.
   *
   * @default false
   */
  serverSide?: MaybeRefOrGetter<boolean | undefined>

  /**
   * Whether changes show before the backend confirms them.
   *
   * @default true
   */
  optimistic?: MaybeRefOrGetter<boolean | undefined>

  users?: MaybeRefOrGetter<KanbanUser[] | undefined>
  labelOptions?: MaybeRefOrGetter<KanbanLabel[] | undefined>
  priorities?: MaybeRefOrGetter<KanbanPriority[] | undefined>
  templates?: MaybeRefOrGetter<KanbanCardTemplate<TData>[] | undefined>
  currentUser?: MaybeRefOrGetter<KanbanUser | null | undefined>
  readOnly?: MaybeRefOrGetter<boolean | undefined>

  /** What the current user may do. A ref rather than a getter, since the value may be a function. */
  permissions?: MaybeRef<KanbanPermissions<TData> | undefined>
  rules?: MaybeRefOrGetter<KanbanRule<TData>[] | undefined>
  transitions?: MaybeRefOrGetter<KanbanTransition<TData>[] | undefined>
  aggregations?: MaybeRefOrGetter<KanbanAggregation<TData>[] | undefined>

  /** Groupings on top of `assignee`, `label`, `priority` and `type`. The same id replaces one. */
  groupings?: MaybeRefOrGetter<KanbanGrouping<TData>[] | undefined>

  /** Whether swimlanes without visible cards are left out. @default false */
  hideEmptySwimlanes?: MaybeRefOrGetter<boolean | undefined>

  /** Additional predicate over the visible cards. A ref rather than a getter, to make it reactive. */
  cardFilter?: MaybeRef<((card: KanbanCard<TData>) => boolean) | undefined>

  /** Additional texts the search looks at. */
  getSearchText?: (card: KanbanCard<TData>) => string | string[]

  /** Comparators by field, used instead of the value of the field. */
  sorters?: Record<string, (a: KanbanCard<TData>, b: KanbanCard<TData>) => number>

  /** Initial presentation. */
  initialView?: Partial<KanbanViewState>

  /** Key under which the presentation is kept between visits. Nothing is kept without one. */
  persistKey?: string

  /** Replaces `localStorage` for `persistKey`. */
  viewStorage?: KanbanViewStorage
  initialSelection?: string[]

  /** Undo steps to keep, `0` turns undo off. @default 100 */
  historyLimit?: number

  /** Activity records to keep in memory. @default 200 */
  activityLimit?: number

  /** Runs before every change, see `controller.intercept`. */
  onBeforeChange?: KanbanInterceptor<TData>

  /** Creates the ids of new records. */
  generateId?: (entity: 'card' | 'column' | 'swimlane' | 'comment' | 'item') => string
  labels?: MaybeRefOrGetter<KanbanLabelsOverride | undefined>
}

export type KanbanCardInput<TData = KanbanData> = Partial<KanbanCard<TData>> & { columnId: string }

export interface KanbanController<TData = KanbanData> {
  cards: Readonly<ShallowRef<KanbanCard<TData>[]>>
  columns: Readonly<ShallowRef<KanbanColumn[]>>
  swimlanes: Readonly<ShallowRef<KanbanSwimlane[]>>
  users: ComputedRef<KanbanUser[]>
  labelOptions: ComputedRef<KanbanLabel[]>
  priorities: ComputedRef<KanbanPriority[]>
  templates: ComputedRef<KanbanCardTemplate<TData>[]>
  currentUser: ComputedRef<KanbanUser | null>
  readOnly: ComputedRef<boolean>
  labels: ComputedRef<KanbanLabels>
  getCard: (id: string) => KanbanCard<TData> | undefined

  /** Column by id, or by any value of `card.columnId`. */
  getColumn: (id: string) => KanbanColumn | undefined
  getUser: (id: string | null | undefined) => KanbanUser | undefined

  columnLayout: ComputedRef<KanbanColumnLayout>
  laneLayout: ComputedRef<KanbanLaneLayout<TData>>

  /** Lanes to draw, without the empty ones when `hideEmptySwimlanes` is set. */
  visibleLanes: ComputedRef<KanbanLane[]>

  /** Cards left after search and filters, in display order. */
  visibleCards: ComputedRef<readonly KanbanCard<TData>[]>
  getCellCards: (laneId: string, columnId: string) => readonly KanbanCard<TData>[]
  getColumnCards: (columnId: string) => readonly KanbanCard<TData>[]
  getLaneCards: (laneId: string) => readonly KanbanCard<TData>[]
  getColumnLimit: (columnId: string, laneId?: string) => KanbanLimitStatus
  getSwimlaneLimit: (laneId: string) => KanbanLimitStatus
  getColumnAggregations: (columnId: string) => KanbanAggregationResult[]
  getSwimlaneAggregations: (laneId: string) => KanbanAggregationResult[]

  /** Whether an unfinished card is waiting for another one. */
  isBlocked: (id: string) => boolean
  isDone: (card: KanbanCard<TData>) => boolean
  isOverdue: (card: KanbanCard<TData>) => boolean

  /** Cards that are waiting for a card. */
  getDependents: (id: string) => KanbanCard<TData>[]
  getChildren: (id: string) => KanbanCard<TData>[]

  search: Ref<string>
  filters: ShallowRef<KanbanFilters>
  sort: ShallowRef<KanbanSort | null>
  groupBy: ShallowRef<string[]>
  groupings: ComputedRef<KanbanGrouping<TData>[]>
  hiddenColumns: ShallowRef<string[]>
  collapsedColumns: ShallowRef<string[]>
  collapsedSwimlanes: ShallowRef<string[]>
  columnWidths: ShallowRef<Record<string, number>>
  swimlaneHeights: ShallowRef<Record<string, number>>
  activeFilterCount: ComputedRef<number>

  /** Whether cards keep the place they are dropped at. Not while a sort is active. */
  isManualOrder: ComputedRef<boolean>
  clearFilters: () => void
  toggleColumn: (id: string, collapsed?: boolean) => void
  toggleSwimlane: (id: string, collapsed?: boolean) => void
  toggleAllSwimlanes: (collapsed: boolean) => void
  toggleColumnVisibility: (id: string, visible?: boolean) => void
  setColumnWidth: (id: string, width: number | null) => void
  setSwimlaneHeight: (id: string, height: number | null) => void
  getViewState: () => KanbanViewState
  setViewState: (state: Partial<KanbanViewState>) => void

  selectedIds: Readonly<ShallowRef<ReadonlySet<string>>>
  selectedCards: ComputedRef<KanbanCard<TData>[]>
  setSelection: (ids: Iterable<string>) => void

  /** `range` extends the selection within a cell, starting at the card selected last. */
  selectCard: (id: string, mode?: 'replace' | 'toggle' | 'range') => void
  selectAll: (columnId?: string) => void
  clearSelection: () => void

  execute: (operation: KanbanOperation<TData>) => Promise<KanbanResult<TData>>

  /** Runs changes as one step of the history. */
  batch: (run: () => void) => void
  addCard: (
    card: KanbanCardInput<TData>,
    location?: Partial<KanbanLocation>,
  ) => Promise<KanbanResult<TData>>
  updateCard: (id: string, changes: Partial<KanbanCard<TData>>) => Promise<KanbanResult<TData>>
  updateCards: (updates: KanbanCardUpdate<TData>[]) => Promise<KanbanResult<TData>>
  moveCards: (ids: string | string[], to: KanbanLocation) => Promise<KanbanResult<TData>>

  /** Moves a card within its cell. */
  shiftCard: (
    id: string,
    direction: 'up' | 'down' | 'top' | 'bottom',
  ) => Promise<KanbanResult<TData>>
  duplicateCards: (ids: string | string[]) => Promise<KanbanResult<TData>>
  deleteCards: (ids: string | string[]) => Promise<KanbanResult<TData>>
  addComment: (cardId: string, body: string) => Promise<KanbanResult<TData>>
  deleteComment: (cardId: string, commentId: string) => Promise<KanbanResult<TData>>
  toggleVote: (cardId: string) => Promise<KanbanResult<TData>>
  addAttachments: (cardId: string, files: File[]) => Promise<KanbanResult<TData>>
  addDependency: (
    cardId: string,
    targetId: string,
    type?: KanbanDependencyType,
  ) => Promise<KanbanResult<TData>>
  removeDependency: (
    cardId: string,
    targetId: string,
    type?: KanbanDependencyType,
  ) => Promise<KanbanResult<TData>>
  addColumn: (
    column: Partial<KanbanColumn> & { title: string },
    beforeId?: string | null,
  ) => Promise<KanbanResult<TData>>
  updateColumn: (id: string, changes: Partial<KanbanColumn>) => Promise<KanbanResult<TData>>
  moveColumn: (
    id: string,
    beforeId: string | null,
    parentId?: string | null,
  ) => Promise<KanbanResult<TData>>

  /** Deletes a column and its cards, unless they are moved to another column. */
  deleteColumn: (
    id: string,
    options?: { moveCardsTo?: string | null },
  ) => Promise<KanbanResult<TData>>
  addSwimlane: (
    swimlane: Partial<KanbanSwimlane> & { title: string },
    beforeId?: string | null,
  ) => Promise<KanbanResult<TData>>
  updateSwimlane: (id: string, changes: Partial<KanbanSwimlane>) => Promise<KanbanResult<TData>>
  moveSwimlane: (
    id: string,
    beforeId: string | null,
    parentId?: string | null,
  ) => Promise<KanbanResult<TData>>

  /** Deletes a swimlane. Its cards move to another one, or stay without a swimlane. */
  deleteSwimlane: (
    id: string,
    options?: { moveCardsTo?: string | null },
  ) => Promise<KanbanResult<TData>>

  can: (
    action: KanbanPermissionAction,
    context?: Partial<KanbanPermissionContext<TData>>,
  ) => boolean

  /** Why an operation would be rejected, without running interceptors. `null` if it would not. */
  check: (operation: KanbanOperation<TData>) => KanbanRejection | null

  /** Why cards cannot be moved to a location. `null` if they can. */
  checkMove: (ids: string[], to: KanbanLocation) => KanbanRejection | null

  /** Adds a check that may be asynchronous. Returns a function that removes it. */
  intercept: (
    interceptor: KanbanInterceptor<TData>,
    types?: KanbanOperationType | KanbanOperationType[],
  ) => () => void
  on: <TName extends keyof KanbanEvents<TData>>(
    name: TName,
    listener: (payload: KanbanEvents<TData>[TName]) => void,
  ) => () => void

  /** Emits an event. Used by the drag and drop layer. */
  emit: <TName extends keyof KanbanEvents<TData>>(
    name: TName,
    payload: KanbanEvents<TData>[TName],
  ) => void

  canUndo: ComputedRef<boolean>
  canRedo: ComputedRef<boolean>
  undoStack: Readonly<ShallowRef<KanbanHistoryEntry<TData>[]>>
  redoStack: Readonly<ShallowRef<KanbanHistoryEntry<TData>[]>>
  undo: () => Promise<boolean>
  redo: () => Promise<boolean>
  clearHistory: () => void

  /** Most recent changes first. */
  activity: Readonly<ShallowRef<KanbanActivity[]>>

  /** Whether an adapter is connected. */
  hasBackend: ComputedRef<boolean>
  status: Readonly<Ref<KanbanStatus>>
  error: Readonly<ShallowRef<unknown>>

  /** Cards with changes that the backend has not confirmed yet. */
  pendingIds: Readonly<ShallowRef<ReadonlySet<string>>>
  load: () => Promise<void>
  loadMore: (columnId: string) => Promise<void>
  loadingColumns: Readonly<ShallowRef<ReadonlySet<string>>>

  /** Cards of a column that are still on the server. */
  getRemainingCount: (columnId: string) => number

  /** Applies a change made by somebody else. It is neither saved nor added to the history. */
  applyRemote: (event: KanbanRemoteEvent<TData>) => void

  exportBoard: (format?: 'json' | 'csv', columns?: KanbanCsvColumn<TData>[]) => string

  /** Replaces the board. Throws when the document is not valid. */
  importBoard: (source: string | KanbanBoardData<TData>) => Promise<KanbanResult<TData>>
}

const EMPTY_LIST: readonly never[] = []

const REMOTE_QUERY_DELAY = 250

const localViewStorage: KanbanViewStorage = {
  load(key) {
    try {
      const value = window.localStorage.getItem(key)
      const state = value ? JSON.parse(value) : null

      return state && typeof state === 'object' ? state : null
    } catch {
      return null
    }
  },
  save(key, state) {
    try {
      window.localStorage.setItem(key, JSON.stringify(state))
    } catch {
      // Storage may be full or turned off. The board works without it.
    }
  },
}

const isSameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((item) => b.has(item))

/**
 * State and logic of a Kanban board without any interface.
 *
 * `Kanban` creates one on its own. Create it yourself to control a board from outside, or to build
 * your own interface on top of it.
 */
export function useKanban<TData = KanbanData>(
  options: UseKanbanOptions<TData> = {},
): KanbanController<TData> {
  const emitter = createEmitter<KanbanEvents<TData>>()
  const generateId = options.generateId ?? createKanbanId

  const [cards, setCards] = useEntityList<KanbanCard<TData>>({
    source: options.cards,
    initial: options.defaultCards,
    onChange: (value) => options.onCardsChange?.(value),
  })
  const [columns, setColumns] = useEntityList<KanbanColumn>({
    source: options.columns,
    initial: options.defaultColumns,
    onChange: (value) => options.onColumnsChange?.(value),
  })
  const [swimlanes, setSwimlanes] = useEntityList<KanbanSwimlane>({
    source: options.swimlanes,
    initial: options.defaultSwimlanes,
    onChange: (value) => options.onSwimlanesChange?.(value),
  })

  const users = computed(() => toValue(options.users) ?? [])
  const labelOptions = computed(() => toValue(options.labelOptions) ?? [])
  const priorities = computed(() => toValue(options.priorities) ?? DEFAULT_PRIORITIES)
  const templates = computed(() => toValue(options.templates) ?? [])
  const currentUser = computed(() => toValue(options.currentUser) ?? null)
  const readOnly = computed(() => toValue(options.readOnly) ?? false)
  const labels = computed(() => mergeKanbanLabels(toValue(options.labels)))
  const adapter = computed(() => toValue(options.adapter))
  const isServerSide = computed(() => !!adapter.value && !!toValue(options.serverSide))

  const cardMap = computed(() => new Map(cards.value.map((card) => [card.id, card])))
  const columnMap = computed(() => getColumnKeyMap(columns.value))
  const userMap = computed(() => new Map(users.value.map((user) => [user.id, user])))
  const labelMap = computed(() => new Map(labelOptions.value.map((label) => [label.id, label])))
  const priorityMap = computed(
    () => new Map(priorities.value.map((priority) => [priority.id, priority])),
  )

  const getBoard = (): KanbanBoardData<TData> => ({
    cards: cards.value,
    columns: columns.value,
    swimlanes: swimlanes.value,
  })

  function setBoard(board: KanbanBoardData<TData>) {
    setColumns(board.columns)
    setSwimlanes(board.swimlanes)
    setCards(board.cards)
  }

  const getCard = (id: string) => cardMap.value.get(id)
  const getColumn = (id: string) => columnMap.value.get(id)
  const getUser = (id: string | null | undefined) => (id ? userMap.value.get(id) : undefined)
  const isDone = (card: KanbanCard<TData>) => !!getColumn(card.columnId)?.done

  const view = options.initialView ?? {}
  const search = ref(view.search ?? '')
  const filters = shallowRef<KanbanFilters>(view.filters ?? {})
  const sort = shallowRef<KanbanSort | null>(view.sort ?? null)
  const groupBy = shallowRef<string[]>(view.groupBy ?? [])
  const collapsedColumns = shallowRef<string[]>(view.collapsedColumns ?? [])
  const collapsedSwimlanes = shallowRef<string[]>(view.collapsedSwimlanes ?? [])
  const hiddenColumns = shallowRef<string[]>(view.hiddenColumns ?? [])
  const columnWidths = shallowRef<Record<string, number>>(view.columnWidths ?? {})
  const swimlaneHeights = shallowRef<Record<string, number>>(view.swimlaneHeights ?? {})

  const activeFilterCount = computed(() => countActiveFilters(filters.value))
  const isManualOrder = computed(() => sort.value === null)

  const getViewState = (): KanbanViewState => ({
    search: search.value,
    filters: filters.value,
    sort: sort.value,
    groupBy: groupBy.value,
    collapsedColumns: collapsedColumns.value,
    collapsedSwimlanes: collapsedSwimlanes.value,
    hiddenColumns: hiddenColumns.value,
    columnWidths: columnWidths.value,
    swimlaneHeights: swimlaneHeights.value,
  })

  function setViewState(state: Partial<KanbanViewState>) {
    search.value = state.search ?? search.value
    filters.value = state.filters ?? filters.value
    sort.value = state.sort === undefined ? sort.value : state.sort
    groupBy.value = state.groupBy ?? groupBy.value
    collapsedColumns.value = state.collapsedColumns ?? collapsedColumns.value
    collapsedSwimlanes.value = state.collapsedSwimlanes ?? collapsedSwimlanes.value
    hiddenColumns.value = state.hiddenColumns ?? hiddenColumns.value
    columnWidths.value = state.columnWidths ?? columnWidths.value
    swimlaneHeights.value = state.swimlaneHeights ?? swimlaneHeights.value
  }

  function toggleIn(list: ShallowRef<string[]>, id: string, included?: boolean) {
    const present = list.value.includes(id)
    const next = included ?? !present

    if (present !== next) {
      list.value = next ? [...list.value, id] : list.value.filter((item) => item !== id)
    }
  }

  function setSize(sizes: ShallowRef<Record<string, number>>, id: string, size: number | null) {
    const { [id]: _current, ...rest } = sizes.value

    sizes.value = size === null ? rest : { ...rest, [id]: Math.round(size) }
  }

  // The identity of these sets only changes with their content, so that cells do not render again
  // after every change to any card.
  const blockedIds = computed<ReadonlySet<string>>((previous) => {
    const next = new Set<string>()

    cards.value.forEach((card) => {
      const isWaiting = card.dependencies?.some(({ type, cardId }) => {
        const blocker = type === 'blocked-by' ? cardMap.value.get(cardId) : undefined

        return !!blocker && !isDone(blocker)
      })

      if (isWaiting && !isDone(card)) {
        next.add(card.id)
      }
    })

    return previous && isSameSet(previous, next) ? previous : next
  })

  const isBlocked = (id: string) => blockedIds.value.has(id)

  const queryContext = computed<KanbanQueryContext<TData>>(() => ({
    users: userMap.value,
    labels: labelMap.value,
    priorities: priorityMap.value,
    isDone,
    isBlocked: (card) => isBlocked(card.id),
    getSearchText: options.getSearchText,
    sorters: options.sorters,
  }))

  // Names of users and labels are part of the text, so the cache starts over when they change.
  const searchCache = computed(() => {
    void userMap.value
    void labelMap.value

    return new WeakMap<object, string>()
  })

  const visibleCards = computed<readonly KanbanCard<TData>[]>((previous) => {
    const context = queryContext.value
    const custom = unref(options.cardFilter)
    let result: readonly KanbanCard<TData>[] = cards.value

    if (!isServerSide.value) {
      const matchesSearch = createSearchPredicate(search.value, context, searchCache.value)

      if (matchesSearch || activeFilterCount.value > 0) {
        result = result.filter(
          (card) => (matchesSearch?.(card) ?? true) && matchesFilters(card, filters.value, context),
        )
      }

      result = sortCards(result, sort.value, context)
    }

    if (custom) {
      result = result.filter(custom)
    }

    return previous && isSameArray(previous, result) ? previous : result
  })

  const groupings = computed<KanbanGrouping<TData>[]>(() => {
    const byId = new Map<string, KanbanGrouping<TData>>(
      Object.entries(
        createBuiltInGroupings(
          { users: users.value, labels: labelOptions.value, priorities: priorities.value },
          (field) => labels.value.noValue[field],
        ),
      ),
    )

    toValue(options.groupings)?.forEach((grouping) => byId.set(grouping.id, grouping))

    return [...byId.values()]
  })

  const activeGroupings = computed(() =>
    groupBy.value.flatMap((id) => groupings.value.find((grouping) => grouping.id === id) ?? []),
  )

  const columnLayout = computed(() =>
    createColumnLayout(
      columns.value,
      new Set(collapsedColumns.value),
      new Set(hiddenColumns.value),
    ),
  )

  const laneLayout = computed<KanbanLaneLayout<TData>>((previous) =>
    reuseLanes(
      createLaneLayout({
        swimlanes: swimlanes.value,
        groupings: activeGroupings.value,
        cards: visibleCards.value,
        collapsed: new Set(collapsedSwimlanes.value),
        unassignedTitle: labels.value.unassigned,
      }),
      previous,
    ),
  )

  const cells = computed<KanbanCells<TData>>((previous) =>
    createCells(
      visibleCards.value,
      columnLayout.value.trackByKey,
      laneLayout.value.getLaneId,
      previous,
    ),
  )

  const getLaneCards = (laneId: string): readonly KanbanCard<TData>[] => {
    const leafIds = laneLayout.value.getLeafIds(laneId)

    return leafIds.length === 1
      ? (cells.value.lanes.get(leafIds[0]) ?? EMPTY_LIST)
      : leafIds.flatMap((id) => cells.value.lanes.get(id) ?? [])
  }

  const visibleLanes = computed<KanbanLane[]>((previous) => {
    const { lanes, hasLanes } = laneLayout.value

    if (!hasLanes || !toValue(options.hideEmptySwimlanes)) {
      return lanes
    }

    const next = lanes.filter((lane) => getLaneCards(lane.id).length > 0)

    return previous && isSameArray(previous, next) ? previous : next
  })

  const getCellCards = (laneId: string, columnId: string) =>
    cells.value.cells.get(getCellKey(laneId, columnId)) ?? EMPTY_LIST

  const getColumnCards = (columnId: string): readonly KanbanCard<TData>[] => {
    const isGroup =
      columnLayout.value.header.some((cell) => cell.column.id === columnId && cell.isGroup) &&
      !collapsedColumns.value.includes(columnId)

    return isGroup
      ? [...getSubtreeIds(columns.value, columnId)].flatMap(
          (id) => cells.value.columns.get(id) ?? [],
        )
      : (cells.value.columns.get(columnId) ?? EMPTY_LIST)
  }

  /** Cards by column regardless of search and filters, which is what limits count. */
  const allByColumn = computed(() => {
    const result = new Map<string, KanbanCard<TData>[]>()

    cards.value.forEach((card) => {
      const id = getColumn(card.columnId)?.id ?? card.columnId
      const list = result.get(id)

      if (list) {
        list.push(card)
      } else {
        result.set(id, [card])
      }
    })

    return result
  })

  /** Cards by leaf lane regardless of search and filters. */
  const allByLane = computed(() => {
    const result = new Map<string, KanbanCard<TData>[]>()

    cards.value.forEach((card) => {
      const id = laneLayout.value.getLaneId(card)
      const list = result.get(id)

      if (list) {
        list.push(card)
      } else {
        result.set(id, [card])
      }
    })

    return result
  })

  /** Lane of a card as used by limits and moves, `null` for no swimlane. */
  const getLaneKey = (card: KanbanCard<TData>) =>
    activeGroupings.value.length > 0
      ? getGroupId(card, activeGroupings.value)
      : swimlanes.value.some((swimlane) => swimlane.id === card.swimlaneId)
        ? card.swimlaneId!
        : null

  const remaining = shallowRef<Record<string, number>>({})
  const getRemainingCount = (columnId: string) => remaining.value[columnId] ?? 0

  /** Like `getRemainingCount`, including the columns of a group. */
  const getUnloadedCount = (columnId: string) =>
    [...getSubtreeIds(columns.value, columnId)].reduce(
      (total, id) => total + getRemainingCount(id),
      0,
    )

  function getColumnLimit(columnId: string, laneId?: string): KanbanLimitStatus {
    const limit = columnMap.value.get(columnId)?.limit
    const isCell = laneId !== undefined && laneId !== ROOT_LANE_ID

    if (isCell && limit?.scope !== 'cell') {
      return getLimitStatus(undefined, 0)
    }

    const all = [...getSubtreeIds(columns.value, columnId)].flatMap(
      (id) => allByColumn.value.get(id) ?? [],
    )

    if (!isCell) {
      const count = measureCards(limit, all) + (limit?.measure ? 0 : getUnloadedCount(columnId))

      return getLimitStatus(limit?.scope === 'cell' && laneId === undefined ? {} : limit, count)
    }

    const key = laneId === UNASSIGNED_LANE_ID ? null : laneId

    return getLimitStatus(
      limit,
      measureCards(
        limit,
        all.filter((card) => getLaneKey(card) === key),
      ),
    )
  }

  function getSwimlaneLimit(laneId: string): KanbanLimitStatus {
    const limit = laneLayout.value.byId.get(laneId)?.swimlane?.limit

    const all = laneLayout.value.getLeafIds(laneId).flatMap((id) => allByLane.value.get(id) ?? [])

    return getLimitStatus(limit, measureCards(limit, all))
  }

  const aggregate = (
    scope: 'column' | 'swimlane',
    list: readonly KanbanCard<TData>[],
    columnIds?: string[],
  ) =>
    (toValue(options.aggregations) ?? [])
      .filter((item) => {
        const itemScope = item.scope ?? 'column'

        return (
          (itemScope === scope || itemScope === 'both') &&
          (!item.columnIds || !columnIds || columnIds.some((id) => item.columnIds!.includes(id)))
        )
      })
      .map((item) =>
        aggregateCards(
          scope === 'swimlane' && item.columnIds
            ? list.filter((card) =>
                item.columnIds!.includes(getColumn(card.columnId)?.id ?? card.columnId),
              )
            : list,
          item,
        ),
      )

  const selectedIds = shallowRef<ReadonlySet<string>>(new Set(options.initialSelection))
  let selectionAnchor: string | null = null

  const selectedCards = computed(() =>
    selectedIds.value.size === 0
      ? []
      : visibleCards.value.filter((card) => selectedIds.value.has(card.id)),
  )

  function setSelection(ids: Iterable<string>) {
    const next = new Set(ids)

    if (!isSameSet(selectedIds.value, next)) {
      selectedIds.value = next
    }
  }

  function selectCard(id: string, mode: 'replace' | 'toggle' | 'range' = 'replace') {
    const card = getCard(id)

    if (!card) {
      return
    }

    if (mode === 'toggle') {
      const next = new Set(selectedIds.value)

      if (!next.delete(id)) {
        next.add(id)
      }

      selectionAnchor = id
      setSelection(next)
      return
    }

    const anchor = mode === 'range' && selectionAnchor ? getCard(selectionAnchor) : undefined

    if (anchor) {
      const { trackByKey } = columnLayout.value
      const trackId = trackByKey.get(card.columnId) ?? ''
      const laneId = laneLayout.value.getLaneId(card)
      const list = getCellCards(laneId, trackId)
      const from = list.findIndex((item) => item.id === anchor.id)
      const to = list.findIndex((item) => item.id === id)

      if (from >= 0) {
        setSelection([
          ...selectedIds.value,
          ...list.slice(Math.min(from, to), Math.max(from, to) + 1).map((item) => item.id),
        ])
      } else {
        setSelection([...selectedIds.value, id])
      }

      return
    }

    selectionAnchor = id
    setSelection([id])
  }

  watch(cardMap, (map) => {
    if ([...selectedIds.value].some((id) => !map.has(id))) {
      setSelection([...selectedIds.value].filter((id) => map.has(id)))
    }
  })

  const permissionCheck = computed(() => resolvePermissions(unref(options.permissions)))

  const can: KanbanController<TData>['can'] = (action, context) =>
    (!readOnly.value || action === 'board:export') &&
    permissionCheck.value(action, { user: currentUser.value, ...context })

  function createRuleOptions(
    operation: KanbanOperation<TData>,
    board: KanbanBoardData<TData>,
  ): KanbanRuleOptions<TData> {
    let reduction: ReturnType<typeof reduceBoard<TData>> | null = null

    return {
      board,
      user: currentUser.value,
      readOnly: readOnly.value,
      can: permissionCheck.value,
      rules: toValue(options.rules) ?? [],
      transitions: toValue(options.transitions),
      getLaneKey,
      getUnloadedCount,
      reduce: () => {
        reduction ??= reduceBoard(board, operation)

        return reduction
      },
    }
  }

  const check = (operation: KanbanOperation<TData>) =>
    evaluateOperation(operation, createRuleOptions(operation, getBoard()))

  /**
   * Translates a place on the board into one in the data. Lanes of a grouping are not stored, moving
   * into one means changing the fields the board is grouped by.
   */
  function resolveMove(
    ids: string[],
    to: KanbanLocation,
  ): KanbanRejection | Extract<KanbanOperation<TData>, { type: 'card:move' }> {
    const moving = new Set(ids)
    const lane = to.swimlaneId ? laneLayout.value.byId.get(to.swimlaneId) : undefined
    let { beforeId } = to
    let swimlaneId: string | null | undefined
    let changes: Record<string, Partial<KanbanCard<TData>>> | undefined

    if (beforeId === undefined && to.index !== undefined) {
      const laneId = to.swimlaneId ?? (laneLayout.value.hasLanes ? undefined : ROOT_LANE_ID)
      const list = (
        laneId === undefined ? getColumnCards(to.columnId) : getCellCards(laneId, to.columnId)
      ).filter((card) => !moving.has(card.id))

      beforeId = list[to.index]?.id ?? null
    }

    if (lane && lane.path.length > 0) {
      changes = {}

      for (const id of ids) {
        const card = getCard(id)

        if (card) {
          let next = card

          for (const { groupingId, key } of lane.path) {
            const grouping = groupings.value.find((item) => item.id === groupingId)

            if ((grouping?.getKey(next) ?? null) !== key) {
              if (!grouping?.setKey) {
                return { code: 'drop-disabled' }
              }

              const update = grouping.setKey(next, key)

              changes[id] = { ...changes[id], ...update }
              next = { ...next, ...update }
            }
          }
        }
      }
    } else if (to.swimlaneId !== undefined && to.swimlaneId !== ROOT_LANE_ID) {
      swimlaneId = to.swimlaneId === UNASSIGNED_LANE_ID ? null : to.swimlaneId
    }

    return {
      type: 'card:move',
      cardIds: ids,
      to: { columnId: to.columnId, swimlaneId, beforeId: beforeId ?? null },
      ...(changes && Object.keys(changes).length > 0 && { changes }),
    }
  }

  const checkMove = (ids: string[], to: KanbanLocation) => {
    const operation = resolveMove(ids, to)

    if ('code' in operation) {
      return operation
    }

    // Changing the group of a card needs the permission for the field behind it.
    const updates = Object.entries(operation.changes ?? {}).map(([id, changes]) => ({
      id,
      changes,
    }))

    return check(operation) ?? (updates.length > 0 ? check({ type: 'card:update', updates }) : null)
  }

  const interceptors = new Set<{
    run: KanbanInterceptor<TData>
    types: KanbanOperationType[] | null
  }>()

  if (options.onBeforeChange) {
    interceptors.add({ run: options.onBeforeChange, types: null })
  }

  const intercept: KanbanController<TData>['intercept'] = (run, types) => {
    const entry = { run, types: types ? toArray(types) : null }

    interceptors.add(entry)

    return () => {
      interceptors.delete(entry)
    }
  }

  type Intercepted = KanbanOperation<TData> | KanbanRejection

  /** Runs the interceptors one after another. Synchronous for as long as they are. */
  function runInterceptors(
    operation: KanbanOperation<TData>,
    queue = [...interceptors],
  ): Intercepted | Promise<Intercepted> {
    const [current, ...rest] = queue

    if (!current) {
      return operation
    }

    if (current.types && !current.types.includes(operation.type)) {
      return runInterceptors(operation, rest)
    }

    const next = (result: KanbanInterceptorResult<TData>) => {
      if (result && typeof result === 'object' && 'type' in result) {
        return runInterceptors(result, rest)
      }

      return (
        toRejection(result as KanbanRejection | string | boolean, 'cancelled') ??
        runInterceptors(operation, rest)
      )
    }

    const fail = (error: unknown): KanbanRejection => {
      emitter.emit('error', { error })

      return { code: 'cancelled' }
    }

    try {
      const result = current.run(operation)

      return isPromiseLike<KanbanInterceptorResult<TData>>(result)
        ? result.then(next, fail)
        : next(result)
    } catch (error) {
      return fail(error)
    }
  }

  const historyLimit = options.historyLimit ?? 100
  const activityLimit = options.activityLimit ?? 200
  const undoStack = shallowRef<KanbanHistoryEntry<TData>[]>([])
  const redoStack = shallowRef<KanbanHistoryEntry<TData>[]>([])
  const activity = shallowRef<KanbanActivity[]>([])
  let openBatch: KanbanHistoryEntry<TData> | null = null

  function recordHistory(operation: KanbanOperation<TData>, patch: KanbanPatch<TData>) {
    if (historyLimit <= 0) {
      return
    }

    redoStack.value = []

    if (openBatch) {
      openBatch.patches.push(patch)
      return
    }

    undoStack.value = [
      ...undoStack.value,
      { id: createKanbanId(), operation, patches: [patch], timestamp: Date.now() },
    ].slice(-historyLimit)
  }

  /** Forgets a change that was rolled back. Undoing it would revert something else. */
  function dropFromHistory(patch: KanbanPatch<TData>) {
    const drop = (entries: KanbanHistoryEntry<TData>[]) =>
      entries.flatMap((entry) => {
        if (!entry.patches.includes(patch)) {
          return [entry]
        }

        const patches = entry.patches.filter((item) => item !== patch)

        return patches.length > 0 ? [{ ...entry, patches }] : []
      })

    undoStack.value = drop(undoStack.value)
    redoStack.value = drop(redoStack.value)
  }

  function clearHistory() {
    undoStack.value = []
    redoStack.value = []
  }

  function recordActivity(patch: KanbanPatch<TData>, source: KanbanChangeSource, userId?: string) {
    const records = toActivities(
      patch,
      source,
      userId ?? (source === 'remote' ? null : (currentUser.value?.id ?? null)),
    )

    activity.value = [...[...records].reverse(), ...activity.value].slice(0, activityLimit)
    records.forEach((record) => emitter.emit('activity', record))
  }

  const pendingIds = shallowRef<ReadonlySet<string>>(new Set())
  const pendingCounts = new Map<string, number>()
  const queuedEdits = new Map<KanbanPatch<TData>, KanbanChangeSet<TData>>()
  const failedCreations = new Set<string>()
  const replacedIds = new Map<string, string>()
  let deferredEvents: KanbanRemoteEvent<TData>[] = []
  let queue: Promise<unknown> = Promise.resolve()
  const abortController = new AbortController()

  function markPending(ids: string[], amount: 1 | -1) {
    ids.forEach((id) => {
      const count = (pendingCounts.get(id) ?? 0) + amount

      if (count > 0) {
        pendingCounts.set(id, count)
      } else {
        pendingCounts.delete(id)
      }
    })
    pendingIds.value = new Set(pendingCounts.keys())
  }

  const currentId = (id: string) => replacedIds.get(id) ?? id

  /** Points everything that knows a card by its temporary id to the one of the server. */
  function replaceCardId(from: string, to: string) {
    if (from === to) {
      return
    }

    replacedIds.set(from, to)

    const replace = (id: string) => (id === from ? to : id)
    const replaceNullable = (id: string | null) => (id === null ? null : replace(id))

    const replaceInCard = (card: KanbanCard<TData>): KanbanCard<TData> =>
      card.id === from ||
      card.parentId === from ||
      card.dependencies?.some(({ cardId }) => cardId === from)
        ? {
            ...card,
            id: replace(card.id),
            ...(card.parentId === from && { parentId: to }),
            ...(card.dependencies && {
              dependencies: card.dependencies.map((item) => ({
                ...item,
                cardId: replace(item.cardId),
              })),
            }),
          }
        : card

    // Patches are shared with changes that are still being saved, so they are updated in place.
    const replaceInChange = (change: KanbanEntityChange<KanbanCard<TData>>) => {
      change.id = replace(change.id)
      change.before = change.before && replaceInCard(change.before)
      change.after = change.after && replaceInCard(change.after)
      change.previousBefore = replaceNullable(change.previousBefore)
      change.previousAfter = replaceNullable(change.previousAfter)
    }

    ;[...undoStack.value, ...redoStack.value].forEach((entry) =>
      entry.patches.forEach((patch) => patch.cards.forEach(replaceInChange)),
    )

    setCards(cards.value.map(replaceInCard))
    setSelection([...selectedIds.value].map(replace))
    pendingCounts.set(to, (pendingCounts.get(to) ?? 0) + (pendingCounts.get(from) ?? 0))
    pendingCounts.delete(from)
  }

  // Replay later edits over the confirmed value. Their undo steps must also start there.
  function rebaseEdits(id: string, correct: (card: KanbanCard<TData>) => KanbanCard<TData>) {
    let latest: KanbanCard<TData> | undefined

    for (const [patch, changes] of queuedEdits) {
      const change = patch.cards.find((item) => currentId(item.id) === id)
      if (!change?.before || !change.after) {
        continue
      }

      const base = latest ?? correct(change.before)
      latest = applyFields(base, change.before, change.after)
      change.before = base
      change.after = latest

      const update = changes.cards.updated.find((item) => currentId(item.id) === id)
      if (update) {
        update.entity = latest
        if (update.changes.data !== undefined) {
          update.changes.data = latest.data
        }
      }
    }

    return latest
  }

  function applyPersistResult(result: KanbanPersistResult<TData> | void) {
    result?.cards?.forEach(({ clientId, ...card }) => {
      if (clientId) {
        replaceCardId(clientId, card.id)
      }

      const merge = (current: KanbanCard<TData>) => ({
        ...current,
        ...card,
        ...(card.data && current.data && { data: { ...current.data, ...card.data } }),
      })
      const latest = rebaseEdits(card.id, merge)

      setCards(
        cards.value.map((current) =>
          current.id === card.id ? (latest ?? merge(current)) : current,
        ),
      )
    })
  }

  const refreshCard = (card: KanbanCard<TData>): KanbanCard<TData> => ({
    ...card,
    id: currentId(card.id),
    ...(card.parentId && { parentId: currentId(card.parentId) }),
    ...(card.dependencies && {
      dependencies: card.dependencies.map((item) => ({ ...item, cardId: currentId(item.cardId) })),
    }),
  })

  const refreshPatch = (patch: KanbanPatch<TData>): KanbanPatch<TData> =>
    replacedIds.size === 0
      ? patch
      : {
          ...patch,
          cards: patch.cards.map((change) => ({
            ...change,
            id: currentId(change.id),
            before: change.before && refreshCard(change.before),
            after: change.after && refreshCard(change.after),
          })),
        }

  /**
   * Prepares changes right before they are sent. Ids may have been replaced by the server since they
   * were made, and changes to cards that could not be created are pointless.
   */
  function refreshChanges(changes: KanbanChangeSet<TData>): KanbanChangeSet<TData> {
    if (replacedIds.size === 0 && failedCreations.size === 0) {
      return changes
    }

    const { created, updated, deleted } = changes.cards
    const exists = (id: string) => !failedCreations.has(id)
    const refreshPosition = (position: KanbanPosition): KanbanPosition => ({
      ...position,
      afterId: position.afterId && currentId(position.afterId),
      beforeId: position.beforeId && currentId(position.beforeId),
    })

    return {
      ...changes,
      cards: {
        created: created
          .filter(({ entity }) => exists(entity.id))
          .map(({ entity, position }) => ({
            entity: refreshCard(entity),
            position: refreshPosition(position),
          })),
        updated: updated
          .filter(({ id }) => exists(id))
          .map(({ entity, position, ...record }) => {
            const card = refreshCard(entity)

            return {
              id: card.id,
              entity: card,
              changes: {
                ...record.changes,
                ...(record.changes.dependencies && { dependencies: card.dependencies }),
                ...(record.changes.parentId && { parentId: card.parentId }),
              },
              ...(position && { position: refreshPosition(position) }),
            }
          }),
        deleted: deleted.filter(exists).map(currentId),
      },
    }
  }

  const isEmptyChangeSet = (changes: KanbanChangeSet<TData>) =>
    [changes.cards, changes.columns, changes.swimlanes].every(
      ({ created, updated, deleted }) => created.length + updated.length + deleted.length === 0,
    )

  function persist(
    patch: KanbanPatch<TData>,
    operation: KanbanOperation<TData>,
    source: KanbanChangeSource,
    board: KanbanBoardData<TData>,
    onFail?: () => void,
    onSaved?: () => void,
  ): Promise<{ ok: true } | { ok: false; error: unknown }> {
    const backend = adapter.value

    if (!backend?.persist) {
      return Promise.resolve({ ok: true })
    }

    const ids = patch.cards.map((change) => change.id)
    const changes = toChangeSet(patch, board)

    if (source === 'user' && toValue(options.optimistic) !== false) {
      queuedEdits.set(patch, changes)
    }

    markPending(ids, 1)

    // One after another, since a change may depend on the one before.
    const run = queue.then(async () => {
      try {
        queuedEdits.delete(patch)
        const current = refreshChanges(changes)

        if (!isEmptyChangeSet(current)) {
          const result = await backend.persist!(current, {
            operation,
            source,
            signal: abortController.signal,
          })

          // A pessimistic creation must exist before we can replace its temporary id.
          onSaved?.()
          applyPersistResult(result)
        }

        return { ok: true as const }
      } catch (error) {
        onFail?.()

        return { ok: false as const, error }
      } finally {
        markPending(ids.map(currentId), -1)
        flushDeferredEvents()
      }
    })

    queue = run

    return run
  }

  function rollBack(patch: KanbanPatch<TData>) {
    const inverted = invertPatch(refreshPatch(patch))

    for (const change of inverted.cards) {
      const { before, after } = change

      if (!after) {
        failedCreations.add(change.id)
      } else if (before) {
        change.after = rebaseEdits(change.id, (card) => applyFields(card, before, after)) ?? after
      }
    }
    setBoard(applyPatch(getBoard(), inverted))
    recordActivity(inverted, 'rollback')
    emitter.emit('change', {
      operation: { type: 'card:update', updates: [] },
      patch: inverted,
      source: 'rollback',
    })
  }

  const rejected = (
    operation: KanbanOperation<TData> | null,
    rejection: KanbanRejection,
  ): Promise<KanbanResult<TData>> => {
    if (operation) {
      emitter.emit('reject', { operation, rejection })
    }

    return Promise.resolve({ ok: false, operation, patch: null, rejection })
  }

  function commit(
    operation: KanbanOperation<TData>,
    board: KanbanBoardData<TData>,
    patch: KanbanPatch<TData>,
    source: KanbanChangeSource,
  ) {
    setBoard(board)
    recordActivity(patch, source)
    emitter.emit('change', { operation, patch, source })
  }

  function apply(operation: KanbanOperation<TData>): Promise<KanbanResult<TData>> {
    const before = getBoard()
    const ruleOptions = createRuleOptions(operation, before)
    const rejection = evaluateOperation(operation, ruleOptions)

    if (rejection) {
      return rejected(operation, rejection)
    }

    const { board, touched } = applyEffects(operation, ruleOptions.reduce(), ruleOptions)
    const patch = createPatch(before, board, touched)

    if (isEmptyPatch(patch)) {
      return Promise.resolve({ ok: true, operation, patch, rejection: null })
    }

    const isOptimistic = toValue(options.optimistic) !== false || !adapter.value?.persist

    if (isOptimistic) {
      recordHistory(operation, patch)
      commit(operation, board, patch, 'user')
    }

    const onFail = () => {
      if (isOptimistic) {
        dropFromHistory(patch)
        rollBack(patch)
      }
    }

    const onSaved = () => {
      if (!isOptimistic) {
        const current = refreshPatch(patch)

        recordHistory(operation, current)
        commit(operation, applyPatch(getBoard(), current), current, 'user')
      }
    }

    return persist(patch, operation, 'user', board, onFail, onSaved).then(
      (result): KanbanResult<TData> => {
        if (result.ok) {
          return { ok: true, operation, patch, rejection: null }
        }

        emitter.emit('error', { error: result.error, operation })

        return {
          ok: false,
          operation,
          patch: null,
          rejection: { code: 'adapter' },
          error: result.error,
        }
      },
    )
  }

  function execute(operation: KanbanOperation<TData>): Promise<KanbanResult<TData>> {
    // Cheap checks first, nobody should be asked to confirm something that is not possible.
    const rejection = check(operation)

    if (rejection) {
      return rejected(operation, rejection)
    }

    const finish = (result: Intercepted) =>
      'type' in result ? apply(result) : rejected(operation, result)
    const intercepted = runInterceptors(operation)

    return isPromiseLike<Intercepted>(intercepted)
      ? intercepted.then(finish)
      : finish(intercepted as Intercepted)
  }

  function batch(run: () => void) {
    if (openBatch) {
      run()
      return
    }

    const entry: KanbanHistoryEntry<TData> = {
      id: createKanbanId(),
      operation: { type: 'card:update', updates: [] },
      patches: [],
      timestamp: Date.now(),
    }

    openBatch = entry

    try {
      run()
    } finally {
      openBatch = null

      if (entry.patches.length > 0) {
        undoStack.value = [...undoStack.value, entry].slice(-historyLimit)
      }
    }
  }

  async function travel(
    from: ShallowRef<KanbanHistoryEntry<TData>[]>,
    to: ShallowRef<KanbanHistoryEntry<TData>[]>,
    source: 'undo' | 'redo',
  ): Promise<boolean> {
    const entry = from.value.at(-1)

    if (!entry || readOnly.value) {
      return false
    }

    from.value = from.value.slice(0, -1)
    to.value = [...to.value, entry]

    const patches =
      source === 'undo' ? [...entry.patches].reverse().map(invertPatch) : [...entry.patches]

    const results = patches.map((patch) => {
      const board = applyPatch(getBoard(), patch)

      patch.cards.forEach((change) => failedCreations.delete(change.id))
      commit(entry.operation, board, patch, source)

      const onFail = () => rollBack(patch)

      return persist(patch, entry.operation, source, board, onFail).then((result) => {
        if (!result.ok) {
          emitter.emit('error', { error: result.error, operation: entry.operation })
        }

        return result.ok
      })
    })

    const succeeded = (await Promise.all(results)).every(Boolean)

    if (!succeeded && to.value.includes(entry)) {
      to.value = to.value.filter((item) => item !== entry)
      from.value = [...from.value, entry]
    }

    return succeeded
  }

  const isMissing = Promise.resolve<KanbanResult<TData>>({
    ok: false,
    operation: null,
    patch: null,
    rejection: { code: 'not-found' },
  })

  const addCard: KanbanController<TData>['addCard'] = (input, location) => {
    const to: KanbanLocation = {
      columnId: getColumn(input.columnId)?.id ?? input.columnId,
      ...location,
    }
    const lane = to.swimlaneId ? laneLayout.value.byId.get(to.swimlaneId) : undefined
    let card = {
      ...input,
      id: input.id ?? generateId('card'),
      title: input.title?.trim() || labels.value.untitledCard,
      columnId: to.columnId,
    } as KanbanCard<TData>

    if (to.swimlaneId === ROOT_LANE_ID) {
      to.swimlaneId = undefined
    } else if (to.swimlaneId === UNASSIGNED_LANE_ID) {
      to.swimlaneId = null
    } else if (lane?.path.length) {
      to.swimlaneId = undefined
      lane.path.forEach(({ groupingId, key }) => {
        const grouping = groupings.value.find((item) => item.id === groupingId)

        card = { ...card, ...grouping?.setKey?.(card, key) }
      })
    } else if (to.swimlaneId) {
      card.swimlaneId = to.swimlaneId
    }

    return execute({ type: 'card:add', cards: [card], to })
  }

  const updateCards: KanbanController<TData>['updateCards'] = (updates) =>
    execute({ type: 'card:update', updates })

  const updateCard: KanbanController<TData>['updateCard'] = (id, changes) =>
    updateCards([{ id, changes }])

  const moveCards: KanbanController<TData>['moveCards'] = (ids, to) => {
    const list = toArray(ids)
    const operation = resolveMove(list, to)

    if ('code' in operation) {
      return rejected({ type: 'card:move', cardIds: list, to }, operation)
    }

    const rejection = checkMove(list, to)

    return rejection ? rejected(operation, rejection) : execute(operation)
  }

  const shiftCard: KanbanController<TData>['shiftCard'] = (id, direction) => {
    const card = getCard(id)

    if (!card) {
      return isMissing
    }

    const laneId = laneLayout.value.getLaneId(card)
    const columnId = getColumn(card.columnId)?.id ?? card.columnId
    const list = getCellCards(laneId, columnLayout.value.trackByKey.get(card.columnId) ?? columnId)
    const index = list.findIndex((item) => item.id === id)
    const target = { up: index - 1, down: index + 2, top: 0, bottom: list.length }[direction]

    if (target < 0 || (direction === 'down' && index === list.length - 1)) {
      return Promise.resolve({ ok: true, operation: null, patch: null, rejection: null })
    }

    return moveCards(id, { columnId, beforeId: list[target]?.id ?? null })
  }

  const duplicateCards: KanbanController<TData>['duplicateCards'] = (ids) => {
    const sources = toArray(ids).flatMap((id) => getCard(id) ?? [])

    if (sources.length === 0) {
      return isMissing
    }

    const last = sources.at(-1)!
    const list = cards.value
    const copies = sources.map((card) => ({
      ...card,
      id: generateId('card'),
      locked: undefined,
      version: undefined,
      // Conversation and votes belong to the original.
      comments: undefined,
      votes: undefined,
      checklist: card.checklist?.map((item) => ({ ...item, id: generateId('item') })),
    }))

    if (sources.every((card) => card.columnId === last.columnId)) {
      return execute({
        type: 'card:add',
        cards: copies,
        to: {
          columnId: getColumn(last.columnId)?.id ?? last.columnId,
          beforeId: list[list.findIndex((card) => card.id === last.id) + 1]?.id ?? null,
        },
      })
    }

    const results: Promise<KanbanResult<TData>>[] = []

    batch(() =>
      copies.forEach((card, position) => {
        const index = cards.value.findIndex((item) => item.id === sources[position].id)

        results.push(
          execute({
            type: 'card:add',
            cards: [card],
            to: {
              columnId: getColumn(card.columnId)?.id ?? card.columnId,
              beforeId: cards.value[index + 1]?.id ?? null,
            },
          }),
        )
      }),
    )

    return Promise.all(results).then((all) => all.find((result) => !result.ok) ?? all[0])
  }

  const deleteCards: KanbanController<TData>['deleteCards'] = (ids) =>
    execute({ type: 'card:delete', cardIds: toArray(ids) })

  const change = (
    id: string,
    getChanges: (card: KanbanCard<TData>) => Partial<KanbanCard<TData>>,
  ) => {
    const card = getCard(id)

    return card ? updateCard(id, getChanges(card)) : isMissing
  }

  const addAttachments: KanbanController<TData>['addAttachments'] = async (cardId, files) => {
    const card = getCard(cardId)

    if (!card || files.length === 0) {
      return isMissing
    }

    const rejection = check({
      type: 'card:update',
      updates: [{ id: cardId, changes: { attachments: card.attachments ?? [] } }],
    })

    if (rejection) {
      return rejected({ type: 'card:update', updates: [{ id: cardId, changes: {} }] }, rejection)
    }

    const upload = adapter.value?.uploadAttachment
    let attachments: KanbanAttachment[]

    try {
      attachments = await Promise.all(
        files.map((file) =>
          upload
            ? upload.call(adapter.value, file, { cardId: currentId(cardId) })
            : {
                id: generateId('item'),
                name: file.name,
                size: file.size,
                type: file.type,
                createdAt: new Date().toISOString(),
              },
        ),
      )
    } catch (error) {
      emitter.emit('error', { error })

      return { ok: false, operation: null, patch: null, rejection: { code: 'adapter' }, error }
    }

    return change(currentId(cardId), (current) => ({
      attachments: [...(current.attachments ?? []), ...attachments],
    }))
  }

  function applyRemote(event: KanbanRemoteEvent<TData>) {
    if (event.type === 'reload') {
      void load()
      return
    }

    const cardId =
      event.type === 'card:upsert' ? event.card.id : event.type === 'card:delete' ? event.id : null

    // The local change is newer than what the event reports. It waits until that is saved.
    if (cardId && pendingCounts.has(cardId)) {
      deferredEvents.push(event)
      return
    }

    const upsert = <T extends { id: string }>(
      items: readonly T[],
      entity: T,
      beforeId: string | null | undefined,
    ): T[] => {
      const exists = items.some((item) => item.id === entity.id)

      if (exists && beforeId === undefined) {
        return items.map((item) => (item.id === entity.id ? entity : item))
      }

      const rest = items.filter((item) => item.id !== entity.id)
      const index = beforeId ? rest.findIndex((item) => item.id === beforeId) : -1

      rest.splice(index < 0 ? rest.length : index, 0, entity)

      return rest
    }

    const without = <T extends { id: string }>(items: readonly T[], id: string) =>
      items.filter((item) => item.id !== id)

    const before = getBoard()
    const next = { ...before }
    const touched = {
      cards: new Set<string>(),
      columns: new Set<string>(),
      swimlanes: new Set<string>(),
    }

    switch (event.type) {
      case 'card:upsert': {
        const version = getCard(event.card.id)?.version

        if (
          version !== undefined &&
          event.card.version !== undefined &&
          event.card.version < version
        ) {
          return
        }

        next.cards = upsert(before.cards, event.card, event.beforeId)
        touched.cards.add(event.card.id)
        break
      }
      case 'card:delete':
        next.cards = without(before.cards, event.id)
        touched.cards.add(event.id)
        break
      case 'column:upsert':
        next.columns = upsert(before.columns, event.column, event.beforeId)
        touched.columns.add(event.column.id)
        break
      case 'column:delete':
        next.columns = without(before.columns, event.id)
        touched.columns.add(event.id)
        break
      case 'swimlane:upsert':
        next.swimlanes = upsert(before.swimlanes, event.swimlane, event.beforeId)
        touched.swimlanes.add(event.swimlane.id)
        break
      case 'swimlane:delete':
        next.swimlanes = without(before.swimlanes, event.id)
        touched.swimlanes.add(event.id)
        break
    }

    const patch = createPatch(before, next, touched)

    if (!isEmptyPatch(patch)) {
      commit({ type: 'card:update', updates: [] }, next, patch, 'remote')
    }
  }

  function flushDeferredEvents() {
    const events = deferredEvents

    deferredEvents = []
    events.forEach(applyRemote)
  }

  const shouldLoad = options.autoLoad !== false
  const status = ref<KanbanStatus>(adapter.value && shouldLoad ? 'loading' : 'ready')
  const error = shallowRef<unknown>(null)
  const loadingColumns = shallowRef<ReadonlySet<string>>(new Set())
  let loadRequest: AbortController | null = null

  const getLoadParams = (signal: AbortSignal) => ({
    search: isServerSide.value ? search.value : '',
    filters: isServerSide.value ? filters.value : {},
    sort: isServerSide.value ? sort.value : null,
    signal,
  })

  async function load() {
    const source = adapter.value

    if (!source) {
      return
    }

    loadRequest?.abort()

    const request = new AbortController()

    loadRequest = request
    loadingColumns.value = new Set()
    status.value = 'loading'
    error.value = null

    try {
      // Changes on their way to the server would be missing in what it returns.
      await queue

      if (request.signal.aborted) {
        return
      }

      const result = await source.load(getLoadParams(request.signal))

      if (request.signal.aborted) {
        return
      }

      setBoard({
        cards: result.cards,
        columns: result.columns ?? columns.value,
        swimlanes: result.swimlanes ?? swimlanes.value,
      })
      clearHistory()

      const loaded = new Map<string, number>()

      result.cards.forEach((card) => {
        const id = getColumn(card.columnId)?.id ?? card.columnId

        loaded.set(id, (loaded.get(id) ?? 0) + 1)
      })
      remaining.value = Object.fromEntries(
        Object.entries(result.totals ?? {}).map(([id, total]) => [
          id,
          Math.max(0, total - (loaded.get(id) ?? 0)),
        ]),
      )
      status.value = 'ready'
      emitter.emit('load', { cards: result.cards })
    } catch (reason) {
      if (!request.signal.aborted) {
        error.value = reason
        status.value = 'error'
        emitter.emit('error', { error: reason })
      }
    }
  }

  async function loadMore(columnId: string) {
    const source = adapter.value

    if (
      !source?.loadMore ||
      loadingColumns.value.has(columnId) ||
      getRemainingCount(columnId) === 0
    ) {
      return
    }

    const request = loadRequest

    loadingColumns.value = new Set([...loadingColumns.value, columnId])

    try {
      const offset = allByColumn.value.get(columnId)?.length ?? 0
      const result = await source.loadMore({
        ...getLoadParams(request?.signal ?? abortController.signal),
        columnId,
        offset,
      })

      // The board was reloaded meanwhile, for example with another search.
      if (request !== loadRequest || abortController.signal.aborted) {
        return
      }

      const known = cardMap.value
      const added = result.cards.filter((card) => !known.has(card.id))

      setCards([...cards.value, ...added])
      remaining.value = {
        ...remaining.value,
        [columnId]:
          result.cards.length === 0
            ? 0
            : result.total === undefined
              ? Math.max(0, getRemainingCount(columnId) - added.length)
              : Math.max(0, result.total - offset - result.cards.length),
      }
    } catch (reason) {
      if (request === loadRequest) {
        emitter.emit('error', { error: reason })
      }
    } finally {
      if (request === loadRequest) {
        loadingColumns.value = new Set([...loadingColumns.value].filter((id) => id !== columnId))
      }
    }
  }

  let unsubscribe: (() => void) | undefined

  function connect() {
    unsubscribe?.()
    unsubscribe = adapter.value?.subscribe?.(applyRemote)

    if (shouldLoad) {
      void load()
    }
  }

  let queryTimer: ReturnType<typeof setTimeout> | undefined

  watch([search, filters, sort], () => {
    if (isServerSide.value) {
      clearTimeout(queryTimer)
      queryTimer = setTimeout(() => void load(), REMOTE_QUERY_DELAY)
    }
  })

  const storage = options.viewStorage ?? localViewStorage

  // The scope is no longer active when an asynchronous storage answers.
  const scope = getCurrentScope()

  function keepView(saved: Partial<KanbanViewState> | null) {
    if (scope && !scope.active) {
      return
    }

    if (saved) {
      setViewState(saved)
    }

    const save = () =>
      watch(getViewState, (state) => void storage.save(options.persistKey!, state), {
        flush: 'post',
      })

    if (scope) {
      scope.run(save)
    } else {
      save()
    }
  }

  function start() {
    if (options.persistKey) {
      const saved = storage.load(options.persistKey)

      if (isPromiseLike<Partial<KanbanViewState> | null>(saved)) {
        saved.then(keepView, () => keepView(null))
      } else {
        keepView(saved)
      }
    }

    connect()
  }

  if (getCurrentInstance()) {
    onMounted(start)
  } else if (typeof window !== 'undefined') {
    start()
  }

  watch(adapter, () => {
    clearTimeout(queryTimer)
    loadRequest?.abort()
    loadRequest = null
    remaining.value = {}
    loadingColumns.value = new Set()
    error.value = null
    status.value = 'ready'
    deferredEvents = []
    connect()
  })

  if (scope) {
    onScopeDispose(() => {
      clearTimeout(queryTimer)
      unsubscribe?.()
      loadRequest?.abort()
      abortController.abort()
      emitter.clear()
      interceptors.clear()
    })
  }

  return {
    cards,
    columns,
    swimlanes,
    users,
    labelOptions,
    priorities,
    templates,
    currentUser,
    readOnly,
    labels,
    getCard,
    getColumn,
    getUser,

    columnLayout,
    laneLayout,
    visibleLanes,
    visibleCards,
    getCellCards,
    getColumnCards,
    getLaneCards,
    getColumnLimit,
    getSwimlaneLimit,
    getColumnAggregations: (id) =>
      aggregate('column', getColumnCards(id), [...getSubtreeIds(columns.value, id)]),
    getSwimlaneAggregations: (id) => aggregate('swimlane', getLaneCards(id)),
    isBlocked,
    isDone,
    isOverdue: (card) => isOverdue(card, isDone(card)),
    getDependents: (id) =>
      cards.value.filter((card) =>
        card.dependencies?.some(({ cardId, type }) => cardId === id && type === 'blocked-by'),
      ),
    getChildren: (id) => cards.value.filter((card) => card.parentId === id),

    search,
    filters,
    sort,
    groupBy,
    groupings,
    hiddenColumns,
    collapsedColumns,
    collapsedSwimlanes,
    columnWidths,
    swimlaneHeights,
    activeFilterCount,
    isManualOrder,
    clearFilters: () => {
      search.value = ''
      filters.value = {}
    },
    toggleColumn: (id, collapsed) => toggleIn(collapsedColumns, id, collapsed),
    toggleSwimlane: (id, collapsed) => toggleIn(collapsedSwimlanes, id, collapsed),
    toggleAllSwimlanes: (collapsed) => {
      collapsedSwimlanes.value = collapsed
        ? [...laneLayout.value.byId.values()]
            .filter((lane) => lane.parentId === null)
            .map((lane) => lane.id)
        : []
    },
    toggleColumnVisibility: (id, visible) =>
      toggleIn(hiddenColumns, id, visible === undefined ? undefined : !visible),
    setColumnWidth: (id, width) => setSize(columnWidths, id, width),
    setSwimlaneHeight: (id, height) => setSize(swimlaneHeights, id, height),
    getViewState,
    setViewState,

    selectedIds,
    selectedCards,
    setSelection,
    selectCard,
    selectAll: (columnId) =>
      setSelection(
        (columnId === undefined ? visibleCards.value : getColumnCards(columnId)).map(
          (card) => card.id,
        ),
      ),
    clearSelection: () => setSelection([]),

    execute,
    batch,
    addCard,
    updateCard,
    updateCards,
    moveCards,
    shiftCard,
    duplicateCards,
    deleteCards,
    addComment: (cardId, body) =>
      body.trim() === ''
        ? isMissing
        : change(cardId, (card) => ({
            comments: [
              ...(card.comments ?? []),
              {
                id: generateId('comment'),
                authorId: currentUser.value?.id ?? null,
                body: body.trim(),
                createdAt: new Date().toISOString(),
              },
            ],
          })),
    deleteComment: (cardId, commentId) =>
      change(cardId, (card) => ({
        comments: card.comments?.filter((comment) => comment.id !== commentId),
      })),
    toggleVote: (cardId) => {
      const userId = currentUser.value?.id

      return userId
        ? change(cardId, (card) => ({
            votes: card.votes?.includes(userId)
              ? card.votes.filter((id) => id !== userId)
              : [...(card.votes ?? []), userId],
          }))
        : isMissing
    },
    addAttachments,
    addDependency: (cardId, targetId, type = 'blocked-by') =>
      cardId === targetId || !getCard(targetId)
        ? isMissing
        : change(cardId, (card) => ({
            dependencies: [
              ...(card.dependencies ?? []).filter(
                (item) => item.cardId !== targetId || item.type !== type,
              ),
              { cardId: targetId, type },
            ],
          })),
    removeDependency: (cardId, targetId, type) =>
      change(cardId, (card) => ({
        dependencies: card.dependencies?.filter(
          (item) => item.cardId !== targetId || (type !== undefined && item.type !== type),
        ),
      })),
    addColumn: (column, beforeId) =>
      execute({
        type: 'column:add',
        column: { ...column, id: column.id ?? generateId('column') },
        beforeId,
      }),
    updateColumn: (id, changes) => execute({ type: 'column:update', id, changes }),
    moveColumn: (id, beforeId, parentId) =>
      execute({ type: 'column:move', id, beforeId, parentId }),
    deleteColumn: (id, { moveCardsTo } = {}) =>
      moveCardsTo && getSubtreeIds(columns.value, id).has(moveCardsTo)
        ? isMissing
        : execute({ type: 'column:delete', id, moveCardsTo }),
    addSwimlane: (swimlane, beforeId) =>
      execute({
        type: 'swimlane:add',
        swimlane: { ...swimlane, id: swimlane.id ?? generateId('swimlane') },
        beforeId,
      }),
    updateSwimlane: (id, changes) => execute({ type: 'swimlane:update', id, changes }),
    moveSwimlane: (id, beforeId, parentId) =>
      execute({ type: 'swimlane:move', id, beforeId, parentId }),
    deleteSwimlane: (id, { moveCardsTo } = {}) =>
      moveCardsTo && getSubtreeIds(swimlanes.value, id).has(moveCardsTo)
        ? isMissing
        : execute({ type: 'swimlane:delete', id, moveCardsTo }),

    can,
    check,
    checkMove,
    intercept,
    on: emitter.on,
    emit: emitter.emit,

    canUndo: computed(() => undoStack.value.length > 0 && !readOnly.value),
    canRedo: computed(() => redoStack.value.length > 0 && !readOnly.value),
    undoStack,
    redoStack,
    undo: () => travel(undoStack, redoStack, 'undo'),
    redo: () => travel(redoStack, undoStack, 'redo'),
    clearHistory,
    activity,

    hasBackend: computed(() => !!adapter.value),
    status,
    error,
    pendingIds,
    load,
    loadMore,
    loadingColumns,
    getRemainingCount,
    applyRemote,

    exportBoard: (format = 'json', csvColumns) =>
      format === 'csv' ? cardsToCsv(visibleCards.value, csvColumns) : serializeBoard(getBoard()),
    importBoard: (source) => execute({ type: 'board:import', board: parseBoard<TData>(source) }),
  }
}
