import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  isReadonly,
  isRef,
  nextTick,
  onMounted,
  onScopeDispose,
  ref,
  shallowReactive,
  shallowRef,
  toRaw,
  toValue,
  unref,
  watch,
  type ComputedRef,
  type MaybeRef,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'
import {
  formatColumnValue,
  getColumnOptions,
  getColumnValue,
  getFilterType,
  getFilterValue,
  resolveColumn,
  resolveDefaultColumns,
  type GanttColumn,
  type GanttColumnContext,
  type ResolvedGanttColumn,
} from '../columns'
import { createBaseline } from '../core/baseline'
import { getConflictResolutions, type GanttConflictResolution } from '../core/conflicts'
import { formatDate, parseDate, parseEndDate, startOfDay, toGanttDate } from '../core/date'
import { createEmitter } from '../core/emitter'
import { createFormatters } from '../core/format'
import { levelResources, type GanttLevelingOptions } from '../core/leveling'
import { getPlanMetrics, type GanttPlanMetrics } from '../core/metrics'
import {
  applyOperation,
  completeDataset,
  copyTasks,
  createState,
  getTaskCalendar,
  validateOperation,
  type GanttOperationOptions,
  type GanttState,
} from '../core/operations'
import {
  applyChangeSet,
  applyPatch,
  COLLECTIONS,
  createPatch,
  invertPatch,
  isEmptyPatch,
  toActivities,
  toChangeSet,
} from '../core/patch'
import { getRequiredPermissions, resolvePermission } from '../core/permissions'
import {
  buildRows,
  compareValues,
  createSearch,
  matchesFilter,
  type GanttGroup,
  type GanttRow,
} from '../core/query'
import {
  findOverallocations,
  getResourceCalendar,
  getResourceUsage,
  type GanttResourceUsage,
} from '../core/resources'
import { getSubtreeIds, getTopmostIds } from '../core/tree'
import {
  createGanttId,
  isMilestoneType,
  groupBy,
  isEqual,
  isPromiseLike,
  isSameArray,
  toArray,
  toIdMap,
} from '../core/utils'
import { mergeGanttLabels, type GanttLabels, type GanttLabelsOverride } from '../labels'
import type {
  GanttActivity,
  GanttAdapter,
  GanttAssignment,
  GanttBaseline,
  GanttChangeSource,
  GanttCollection,
  GanttConflict,
  GanttData,
  GanttDataset,
  GanttDependency,
  GanttFeatures,
  GanttHistoryEntry,
  GanttInterceptor,
  GanttInterceptorResult,
  GanttOperation,
  GanttOperationType,
  GanttPatch,
  GanttPermissionAction,
  GanttPermissions,
  GanttPresence,
  GanttProject,
  GanttRejection,
  GanttRemoteEvent,
  GanttResource,
  GanttResult,
  GanttRule,
  GanttScenario,
  GanttSchedule,
  GanttScheduledTask,
  GanttTask,
  GanttTaskInput,
  GanttTaskPosition,
  GanttTaskTypeOption,
  GanttUser,
  GanttViewState,
} from '../types'

export type GanttStatus = 'loading' | 'ready' | 'error'

/** Id of the baseline that stands for the plan outside of the open scenario. */
export const LIVE_BASELINE_ID = 'live'

export const DEFAULT_FEATURES: GanttFeatures = {
  dependencies: true,
  critical: false,
  slack: false,
  baseline: true,
  progressLine: false,
  rollups: true,
  deadlines: true,
  indicators: true,
  labels: true,
  nonWorkingTime: true,
}

/** Stores the presentation of a chart between visits. May be asynchronous. */
export interface GanttViewStorage {
  load: (key: string) => Partial<GanttViewState> | null | Promise<Partial<GanttViewState> | null>
  save: (key: string, state: GanttViewState) => void | Promise<void>
}

/** Change that was applied to the plan. */
export interface GanttChangeEvent<TData = GanttData> {
  operation: GanttOperation<TData> | null

  /** Everything that changed, including successors that were moved. */
  patch: GanttPatch
  source: GanttChangeSource

  /** Scenario the change was made in, `null` for the plan itself. */
  scenarioId: string | null
}

export interface GanttEvents<TData = GanttData> {
  change: GanttChangeEvent<TData>

  /** An operation did not pass a check. */
  reject: { operation: GanttOperation<TData>; rejection: GanttRejection }

  /** Loading or saving failed. `operation` is set when a change was rolled back. */
  error: { error: unknown; operation?: GanttOperation<TData> }

  /** The adapter delivered the plan. */
  load: { data: GanttDataset<TData> }

  /** One record per changed entity. */
  activity: GanttActivity
}

type GanttCollectionOptions<TData> = {
  /** Controlled value. A writable ref is kept in sync both ways. */
  [K in GanttCollection]?: MaybeRefOrGetter<GanttDataset<TData>[K] | undefined>
}

export interface UseGanttOptions<TData = GanttData> extends GanttCollectionOptions<TData> {
  /** Initial plan. Collections that are controlled take precedence. */
  defaultData?: Partial<GanttDataset<TData>>

  /** Called for every collection a change touches. */
  onUpdate?: <K extends GanttCollection>(name: K, value: GanttDataset<TData>[K]) => void

  /** Settings of tasks that do not belong to one of the `projects`. */
  project?: MaybeRefOrGetter<Partial<GanttProject> | undefined>
  taskTypes?: MaybeRefOrGetter<GanttTaskTypeOption[] | undefined>

  /** Columns in display order, all built-in ones by default. */
  columns?: MaybeRefOrGetter<(string | GanttColumn<TData>)[] | undefined>

  /** Connection to a backend. */
  adapter?: MaybeRefOrGetter<GanttAdapter<TData> | undefined>

  /** Whether the plan is loaded on mount. @default true */
  autoLoad?: boolean

  /** Whether search, filters and sort are left to the adapter. @default false */
  serverSide?: MaybeRefOrGetter<boolean | undefined>

  /** Whether changes show before the backend confirms them. @default true */
  optimistic?: MaybeRefOrGetter<boolean | undefined>
  currentUser?: MaybeRefOrGetter<GanttUser | null | undefined>
  readOnly?: MaybeRefOrGetter<boolean | undefined>

  /** What the current user may do. A ref rather than a getter, since the value may be a function. */
  permissions?: MaybeRef<GanttPermissions<TData> | undefined>
  rules?: MaybeRefOrGetter<GanttRule<TData>[] | undefined>

  /**
   * Whether a task with predecessors that is moved gets a constraint for its new date.
   *
   * @default true
   */
  constrainMovedTasks?: MaybeRefOrGetter<boolean | undefined>

  /** Additional texts the search looks at. */
  getSearchText?: (task: GanttTask<TData>) => string | string[]

  /** Additional predicate over the visible tasks. A ref rather than a getter. */
  taskFilter?: MaybeRef<((task: GanttTask<TData>) => boolean) | undefined>

  /** Initial presentation. */
  initialView?: Partial<Omit<GanttViewState, 'features'>> & { features?: Partial<GanttFeatures> }

  /** Key under which the presentation is kept between visits. Nothing is kept without one. */
  persistKey?: string

  /** Replaces `localStorage` for `persistKey`. */
  viewStorage?: GanttViewStorage
  initialSelection?: string[]

  /** Undo steps to keep, `0` turns undo off. @default 100 */
  historyLimit?: number

  /** Activity records to keep in memory. @default 200 */
  activityLimit?: number

  /** Runs before every change, see `controller.intercept`. */
  onBeforeChange?: GanttInterceptor<TData>

  /** Creates the ids of new records. */
  generateId?: () => string

  /** Language of dates and numbers. @default 'en' */
  locale?: MaybeRefOrGetter<string | undefined>

  /** ISO 4217 code for costs. */
  currency?: MaybeRefOrGetter<string | undefined>
  dateFormat?: MaybeRefOrGetter<Intl.DateTimeFormatOptions | undefined>

  /** Time zone of the plan, which decides where today is. Defaults to the one of the browser. */
  timeZone?: MaybeRefOrGetter<string | undefined>
  labels?: MaybeRefOrGetter<GanttLabelsOverride | undefined>
}

/** Place next to a task. */
export type GanttPlacement = 'before' | 'after' | 'child'

export interface GanttClipboard<TData = GanttData> {
  ids: string[]
  content: Pick<GanttDataset<TData>, 'tasks' | 'dependencies' | 'assignments'>
  isCut: boolean
}

/** Changes that are not part of the plan yet. */
export interface GanttDraft<TData = GanttData> {
  /** Plan with the changes. */
  state: Readonly<ShallowRef<GanttState<TData>>>

  /** What the functions of columns receive. */
  context: ComputedRef<GanttColumnContext<TData>>
  operations: Readonly<ShallowRef<GanttOperation<TData>[]>>

  /** Adds a change. Returns why it is not possible, or `null`. */
  apply: (operation: GanttOperation<TData>) => GanttRejection | null

  /** Applies all changes to the plan. `null` without changes. */
  save: () => Promise<GanttResult<TData> | null>
}

export interface GanttController<TData = GanttData> {
  /** Plan that is shown: the open scenario or the plan itself. */
  data: ComputedRef<GanttDataset<TData>>

  /** Plan with its tree, calendars and calculated dates. */
  state: ComputedRef<GanttState<TData>>
  schedule: ComputedRef<GanttSchedule>
  labels: ComputedRef<GanttLabels>
  locale: ComputedRef<string>
  project: ComputedRef<Partial<GanttProject>>
  currentUser: ComputedRef<GanttUser | null>
  readOnly: ComputedRef<boolean>
  taskTypes: ComputedRef<GanttTaskTypeOption[]>
  getTask: (id: string) => GanttTask<TData> | undefined
  getScheduled: (id: string) => GanttScheduledTask | undefined

  /** Current time of the plan in ms, updated every minute. `null` until mounted. */
  now: Readonly<Ref<number | null>>

  /** Date progress is measured at. */
  statusDate: ComputedRef<number | null>

  columns: ComputedRef<ResolvedGanttColumn<TData>[]>
  getColumn: (id: string) => ResolvedGanttColumn<TData> | undefined

  /** Columns on the screen, pinned ones first. */
  visibleColumns: ComputedRef<ResolvedGanttColumn<TData>[]>

  /** What the functions of columns receive. */
  columnContext: ComputedRef<GanttColumnContext<TData>>
  toggleColumn: (id: string, visible?: boolean) => void
  pinColumn: (id: string, pinned?: boolean) => void
  moveColumn: (id: string, beforeId: string | null) => void
  resetColumns: () => void

  /** Rows on the screen after search, filters, sort and grouping. */
  rows: ComputedRef<GanttRow<TData>[]>

  /** Presentation. Assigning to its fields changes the chart. */
  view: GanttViewState
  setView: (state: Partial<GanttViewState>) => void
  getView: () => GanttViewState
  toggleSort: (columnId: string, additive?: boolean) => void

  /** Conditions that are complete, without the search. */
  activeFilterCount: ComputedRef<number>
  toggleTask: (key: string, expanded?: boolean) => void
  expandAll: () => void
  collapseAll: () => void

  /** Makes a task visible by expanding everything above it. */
  reveal: (id: string) => void

  selectedIds: Readonly<ShallowRef<ReadonlySet<string>>>
  setSelection: (ids: Iterable<string>) => void
  select: (id: string, mode?: 'replace' | 'toggle' | 'range') => void
  selectAll: () => void

  execute: (operation: GanttOperation<TData>) => Promise<GanttResult<TData>>

  /** Result an operation would have, `null` when it would be rejected. Changes nothing. */
  preview: (operation: GanttOperation<TData>) => GanttState<TData> | null

  /** Why an operation would be rejected, without running interceptors. */
  check: (operation: GanttOperation<TData>) => GanttRejection | null
  can: (action: GanttPermissionAction, taskId?: string) => boolean

  /** Copy of the plan for a form. Its changes are saved together, as one step to undo. */
  createDraft: (operations?: GanttOperation<TData>[]) => GanttDraft<TData>

  addTask: (
    input?: GanttTaskInput<TData>,
    place?: { of: string; placement: GanttPlacement } | GanttTaskPosition,
  ) => Promise<GanttResult<TData>>

  /** Operation `addTask` runs, with the defaults of a new task. */
  getNewTask: (
    input?: GanttTaskInput<TData>,
    place?: { of: string; placement: GanttPlacement } | GanttTaskPosition,
  ) => Extract<GanttOperation<TData>, { type: 'task:create' }>
  updateTask: (id: string, changes: Partial<GanttTask<TData>>) => Promise<GanttResult<TData>>
  updateTasks: (
    ids: readonly string[],
    changes: Partial<GanttTask<TData>>,
  ) => Promise<GanttResult<TData>>
  deleteTasks: (ids: string | readonly string[]) => Promise<GanttResult<TData>>
  moveTasks: (
    ids: string | readonly string[],
    place: { of: string; placement: GanttPlacement } | GanttTaskPosition,
  ) => Promise<GanttResult<TData>>

  /** Moves tasks into the task in front of them. */
  indent: (ids: string | readonly string[]) => Promise<GanttResult<TData> | null>

  /** Moves tasks behind the task they are in. */
  outdent: (ids: string | readonly string[]) => Promise<GanttResult<TData> | null>

  /** Moves a task among its siblings. */
  shift: (id: string, direction: 'up' | 'down') => Promise<GanttResult<TData> | null>
  duplicateTasks: (ids: string | readonly string[]) => Promise<GanttResult<TData>>
  splitTask: (id: string, at: string, gap?: number) => Promise<GanttResult<TData>>

  /** Links tasks one after another. */
  linkTasks: (ids: readonly string[]) => Promise<GanttResult<TData> | null>

  /** Removes all dependencies among tasks, or all of a single task. */
  unlinkTasks: (ids: readonly string[]) => Promise<GanttResult<TData> | null>
  addDependency: (
    dependency: Partial<GanttDependency> & { from: string; to: string },
  ) => Promise<GanttResult<TData>>
  getDependency: (id: string) => GanttDependency | undefined
  clipboard: Readonly<ShallowRef<GanttClipboard<TData> | null>>
  copyTasks: (ids: string | readonly string[]) => void
  cutTasks: (ids: string | readonly string[]) => void

  /** Inserts the clipboard behind a task, or at the end. */
  pasteTasks: (afterId?: string | null) => Promise<GanttResult<TData> | null>

  /** Delays tasks until their resources have time for them. */
  levelResources: (
    options?: Pick<GanttLevelingOptions, 'resourceIds' | 'withinSlack'>,
  ) => Promise<{ result: GanttResult<TData> | null; count: number }>
  clearLeveling: () => Promise<GanttResult<TData> | null>
  conflicts: ComputedRef<readonly GanttConflict[]>
  getTaskConflicts: (id: string) => readonly GanttConflict[]
  getResolutions: (conflict: GanttConflict) => GanttConflictResolution[]
  resolveConflict: (
    conflict: GanttConflict,
    resolution: GanttConflictResolution,
  ) => Promise<GanttResult<TData> | null>
  resourceUsage: ComputedRef<Map<string, GanttResourceUsage[]>>

  saveBaseline: (name?: string) => Promise<GanttResult<TData>>
  deleteBaseline: (id: string) => Promise<GanttResult<TData>>

  scenarios: Readonly<ShallowRef<GanttScenario<TData>[]>>
  activeScenario: ComputedRef<GanttScenario<TData> | null>

  /** Copies the plan that is shown to try something out. Nothing in a scenario is saved. */
  createScenario: (name?: string) => GanttScenario<TData>

  /** Shows a scenario, or the plan itself for `null`. */
  openScenario: (id: string | null) => void
  deleteScenario: (id: string) => void

  /** Replaces the plan with a scenario. Can be undone. */
  applyScenario: (id: string) => Promise<GanttResult<TData>>

  /** Key figures of the plan (`null`) or a scenario. */
  getMetrics: (scenarioId?: string | null) => GanttPlanMetrics

  /** Adds a check that may be asynchronous. Returns a function that removes it. */
  intercept: (
    interceptor: GanttInterceptor<TData>,
    types?: GanttOperationType | GanttOperationType[],
  ) => () => void
  on: <K extends keyof GanttEvents<TData>>(
    name: K,
    listener: (payload: GanttEvents<TData>[K]) => void,
  ) => () => void

  canUndo: ComputedRef<boolean>
  canRedo: ComputedRef<boolean>
  undo: () => Promise<boolean>
  redo: () => Promise<boolean>
  clearHistory: () => void

  /** Most recent changes first. */
  activity: Readonly<ShallowRef<GanttActivity[]>>

  hasBackend: ComputedRef<boolean>
  status: Readonly<Ref<GanttStatus>>
  error: Readonly<ShallowRef<unknown>>

  /** Number of changes the backend has not confirmed yet. */
  pendingCount: Readonly<Ref<number>>
  load: () => Promise<void>

  /** Tasks whose children are being loaded. */
  loadingIds: Readonly<ShallowRef<ReadonlySet<string>>>

  /** Applies a change made by somebody else. It is neither saved nor added to the history. */
  applyRemote: (event: GanttRemoteEvent<TData>) => void

  /** Others who have the plan open. */
  presence: Readonly<ShallowRef<GanttPresence[]>>

  /** Tells others which task the user is working on. */
  setPresence: (taskId: string | null) => void
  generateId: () => string
}

const REMOTE_QUERY_DELAY = 250

const localViewStorage: GanttViewStorage = {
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
      // Storage may be full or turned off. The chart works without it.
    }
  },
}

/** Default width of a day in px, the `weeks` level. */
const DEFAULT_DAY_WIDTH = 28

/**
 * State and logic of a Gantt chart without any interface.
 *
 * `Gantt` creates one on its own. Create it yourself to control a chart from outside, or to build
 * your own interface on top of it.
 */
export function useGantt<TData = GanttData>(
  options: UseGanttOptions<TData> = {},
): GanttController<TData> {
  const emitter = createEmitter<GanttEvents<TData>>()
  const generateId = options.generateId ?? createGanttId

  const sources = options as Record<GanttCollection, MaybeRefOrGetter<any[] | undefined>>
  const readSource = (name: GanttCollection) => toRaw(toValue(sources[name]))

  const live = shallowRef<GanttDataset<TData>>(
    completeDataset<TData>({
      ...options.defaultData,
      ...Object.fromEntries(
        COLLECTIONS.flatMap((name) => {
          const value = readSource(name)

          return value === undefined ? [] : [[name, value]]
        }),
      ),
    }),
  )

  COLLECTIONS.forEach((name) => {
    // `sync`, so that a caller reading the controller right after writing its own ref sees it.
    watch(
      () => readSource(name),
      (value) => {
        if (value !== undefined && value !== live.value[name]) {
          live.value = { ...live.value, [name]: value }
        }
      },
      { flush: 'sync' },
    )
  })

  function setLive(next: GanttDataset<TData>) {
    const changed = COLLECTIONS.filter((name) => next[name] !== live.value[name])

    live.value = next
    changed.forEach((name) => {
      const source = sources[name] as unknown

      if (isRef(source) && !isReadonly(source)) {
        ;(source as Ref<unknown>).value = next[name]
      }

      options.onUpdate?.(name, next[name])
    })

    if (changed.some((name) => readSource(name) !== undefined)) {
      // A controlled collection that was not updated keeps its value.
      void nextTick(() => {
        changed.forEach((name) => {
          const value = readSource(name)

          if (value !== undefined && live.value[name] === next[name] && value !== next[name]) {
            live.value = { ...live.value, [name]: value }
          }
        })
      })
    }
  }

  const scenarios = shallowRef<GanttScenario<TData>[]>([])
  const scenarioId = shallowRef<string | null>(null)
  const activeScenario = computed(
    () => scenarios.value.find(({ id }) => id === scenarioId.value) ?? null,
  )
  const data = computed(() => activeScenario.value?.data ?? live.value)

  const project = computed(() => toValue(options.project) ?? {})
  const taskTypes = computed(() => toValue(options.taskTypes) ?? [])
  const operationOptions = computed<GanttOperationOptions>(() => ({
    project: project.value,
    taskTypes: taskTypes.value,
    constrainMovedTasks: toValue(options.constrainMovedTasks),
  }))

  /** Result of the last operation, which does not have to be calculated again. */
  let latest: { state: GanttState<TData>; options: GanttOperationOptions } | null = null

  const state = computed<GanttState<TData>>((previous) =>
    latest?.state.data === data.value && latest.options === operationOptions.value
      ? latest.state
      : createState(data.value, operationOptions.value, previous),
  )
  const schedule = computed(() => state.value.schedule)

  function setData(next: GanttDataset<TData>, nextState?: GanttState<TData>) {
    latest = nextState ? { state: nextState, options: operationOptions.value } : null

    const { value } = activeScenario

    if (value) {
      scenarios.value = scenarios.value.map((item) =>
        item.id === value.id ? { ...item, data: next } : item,
      )
    } else {
      setLive(next)
    }
  }

  const getTask = (id: string) => state.value.tree.byId.get(id)
  const getScheduled = (id: string) => schedule.value.tasks.get(id)
  const dependencyMap = computed(() => toIdMap(data.value.dependencies))
  const getDependency = (id: string) => dependencyMap.value.get(id)

  const labels = computed(() => mergeGanttLabels(toValue(options.labels)))
  const locale = computed(() => toValue(options.locale) ?? 'en')
  const currentUser = computed(() => toValue(options.currentUser) ?? null)
  const readOnly = computed(() => toValue(options.readOnly) ?? false)
  const adapter = computed(() => toValue(options.adapter))
  const isServerSide = computed(() => !!adapter.value && !!toValue(options.serverSide))

  const now = ref<number | null>(null)
  const updateNow = () => {
    now.value = parseDate(toGanttDate(new Date(), toValue(options.timeZone)))
  }
  const statusDate = computed(() => parseEndDate(project.value.statusDate) ?? now.value)

  const { features, ...initialView } = options.initialView ?? {}
  const view = shallowReactive<GanttViewState>({
    search: '',
    filters: [],
    sort: [],
    groupBy: null,
    collapsedIds: [],
    columnOrder: [],
    columnWidths: {},
    hiddenColumns: [],
    pinnedColumns: [],
    dayWidth: DEFAULT_DAY_WIDTH,
    gridWidth: null,
    layout: 'split',
    hideNonWorkingTime: false,
    baselineId: null,
    panel: 'none',
    ...initialView,
    features: { ...DEFAULT_FEATURES, ...features },
  })
  const getView = (): GanttViewState => ({ ...view })

  function setView(next: Partial<GanttViewState>) {
    Object.assign(view, {
      ...next,
      ...(next.features ? { features: { ...view.features, ...next.features } } : {}),
    })
  }

  const columns = computed<ResolvedGanttColumn<TData>[]>(
    () =>
      (toValue(options.columns)?.map((column) => resolveColumn<TData>(column)) ??
        resolveDefaultColumns()) as ResolvedGanttColumn<TData>[],
  )
  const columnMap = computed(() => toIdMap(columns.value))
  const getColumn = (id: string) => columnMap.value.get(id)

  /** Columns whose default visibility or pinning was reversed carry a `!`. */
  const isVisible = ({ id, visible }: ResolvedGanttColumn<TData>) =>
    visible ? !view.hiddenColumns.includes(id) : view.hiddenColumns.includes(`!${id}`)
  const isPinned = ({ id, pinned }: ResolvedGanttColumn<TData>) =>
    pinned ? !view.pinnedColumns.includes(`!${id}`) : view.pinnedColumns.includes(id)

  const orderedColumns = computed(() => {
    const positions = new Map(view.columnOrder.map((id, index) => [id, index]))
    const known = columns.value.filter(({ id }) => positions.has(id))
    const result = known.sort((a, b) => positions.get(a.id)! - positions.get(b.id)!)

    // Columns that were added later stay behind the one they are defined after.
    columns.value.forEach((column, index) => {
      if (!positions.has(column.id)) {
        const previous = columns.value[index - 1]
        const place = previous ? result.findIndex(({ id }) => id === previous.id) + 1 : 0

        result.splice(place, 0, column)
      }
    })

    return result
  })

  const visibleColumns = computed(() => {
    const visible = orderedColumns.value.filter(isVisible).map((column) => ({
      ...column,
      width: Math.max(column.minWidth, view.columnWidths[column.id] ?? column.width),
      pinned: isPinned(column),
    }))

    return [...visible.filter(({ pinned }) => pinned), ...visible.filter(({ pinned }) => !pinned)]
  })

  const toggle = (list: string[], key: string, included: boolean) =>
    included ? [...new Set([...list, key])] : list.filter((item) => item !== key)

  function toggleColumn(id: string, visible?: boolean) {
    const column = getColumn(id)

    if (column) {
      const next = visible ?? !isVisible(column)

      view.hiddenColumns = column.visible
        ? toggle(view.hiddenColumns, id, !next)
        : toggle(view.hiddenColumns, `!${id}`, next)
    }
  }

  function pinColumn(id: string, pinned?: boolean) {
    const column = getColumn(id)

    if (column) {
      const next = pinned ?? !isPinned(column)

      view.pinnedColumns = column.pinned
        ? toggle(view.pinnedColumns, `!${id}`, !next)
        : toggle(view.pinnedColumns, id, next)
    }
  }

  function moveColumn(id: string, beforeId: string | null) {
    const order = orderedColumns.value.map((column) => column.id).filter((item) => item !== id)
    const index = beforeId === null ? order.length : order.indexOf(beforeId)

    order.splice(index === -1 ? order.length : index, 0, id)
    view.columnOrder = order
  }

  function resetColumns() {
    Object.assign(view, { columnOrder: [], columnWidths: {}, hiddenColumns: [], pinnedColumns: [] })
  }

  const formatters = computed(() =>
    createFormatters({
      locale: locale.value,
      labels: labels.value,
      currency: toValue(options.currency),
      dateFormat: toValue(options.dateFormat),
    }),
  )
  const assignmentMap = computed(() => groupBy(data.value.assignments, ({ taskId }) => taskId))
  const resourceMap = computed(() => toIdMap(data.value.resources))
  const incoming = computed(() => groupBy(data.value.dependencies, ({ to }) => to))
  const outgoing = computed(() => groupBy(data.value.dependencies, ({ from }) => from))

  const baseline = computed<GanttBaseline | undefined>(() => {
    if (view.baselineId === LIVE_BASELINE_ID) {
      return activeScenario.value
        ? createBaseline(createState(live.value, operationOptions.value).schedule, {
            id: LIVE_BASELINE_ID,
            name: labels.value.livePlan,
          })
        : undefined
    }

    return data.value.baselines.find(({ id }) => id === view.baselineId)
  })

  /** What the functions of columns receive, for the plan or a draft of it. */
  function createColumnContext(
    current: GanttState<TData>,
    maps: {
      assignments: Map<string, GanttAssignment[]>
      resources: Map<string, GanttResource>
      incoming: Map<string, GanttDependency[]>
      outgoing: Map<string, GanttDependency[]>
    },
  ): GanttColumnContext<TData> {
    const calendars = new Map<string, ReturnType<typeof getTaskCalendar>>()

    return {
      ...current,
      labels: labels.value,
      format: formatters.value,
      baseline: baseline.value,
      taskTypes: taskTypes.value,
      getScheduled: (id) => current.schedule.tasks.get(id)!,
      getAssignments: (id) => maps.assignments.get(id) ?? [],
      getResource: (id) => maps.resources.get(id),
      getPredecessors: (id) => maps.incoming.get(id) ?? [],
      getSuccessors: (id) => maps.outgoing.get(id) ?? [],
      getCalendar(id) {
        // Only the length of a day matters here, which resources do not change.
        const task = current.tree.byId.get(id)
        const projectId = current.schedule.tasks.get(id)?.projectId
        const calendarId =
          task?.calendarId ??
          current.data.projects.find((item) => item.id === projectId)?.calendarId ??
          project.value.calendarId
        const key = calendarId ?? ''
        const calendar = calendars.get(key) ?? current.registry.get(calendarId)

        calendars.set(key, calendar)

        return calendar
      },
    }
  }

  const columnContext = computed(() =>
    createColumnContext(state.value, {
      assignments: assignmentMap.value,
      resources: resourceMap.value,
      incoming: incoming.value,
      outgoing: outgoing.value,
    }),
  )

  const completeFilters = computed(() =>
    view.filters.filter(
      ({ field, operator, value }) =>
        getColumn(field) &&
        (operator === 'empty' ||
          operator === 'not-empty' ||
          (value !== undefined && value !== null && value !== '')),
    ),
  )

  const matches = computed(() => {
    const custom = unref(options.taskFilter)
    const search = isServerSide.value ? null : createSearch(view.search)
    const filters = isServerSide.value
      ? []
      : completeFilters.value.map((filter) => {
          const column = getColumn(filter.field)!

          return { filter, column, type: getFilterType(column) }
        })

    if (!search && filters.length === 0 && !custom) {
      return null
    }

    const context = columnContext.value

    return (task: GanttTask<TData>) =>
      (!custom || custom(task)) &&
      filters.every(({ filter, column, type }) =>
        matchesFilter(getFilterValue(column, task, context), filter, type),
      ) &&
      (!search ||
        search([
          task.name,
          context.tree.wbs.get(task.id),
          task.note,
          ...context
            .getAssignments(task.id)
            .map(({ resourceId }) => context.getResource(resourceId)?.name),
          ...toArray(options.getSearchText?.(task)),
        ]))
  })

  const compare = computed(() => {
    const context = columnContext.value
    const entries = isServerSide.value
      ? []
      : view.sort.flatMap(({ field, direction }) => {
          const column = getColumn(field)

          return column ? [{ column, direction }] : []
        })

    if (entries.length === 0) {
      return null
    }

    const values = entries.map(() => new Map<string, unknown>())
    const getValue = (index: number, task: GanttTask<TData>) => {
      const known = values[index]

      if (!known.has(task.id)) {
        const { column } = entries[index]
        const value = getColumnValue(column, task, context)

        known.set(
          task.id,
          column.type === 'select' || column.type === 'multiselect'
            ? formatColumnValue(column, value, task, context)
            : value,
        )
      }

      return known.get(task.id)
    }

    return (a: GanttTask<TData>, b: GanttTask<TData>) => {
      for (let index = 0; index < entries.length; index += 1) {
        const result = compareValues(
          getValue(index, a),
          getValue(index, b),
          entries[index].direction,
          locale.value,
        )

        if (result !== 0) {
          return result
        }
      }

      return 0
    }
  })

  const getGroups = computed(() => {
    const column = view.groupBy ? getColumn(view.groupBy) : undefined

    if (!column) {
      return null
    }

    const context = columnContext.value
    const labelsById = toIdMap(
      getColumnOptions(column, context as GanttColumnContext).map((item) => ({
        ...item,
        id: item.value,
      })),
    )
    const empty = [{ id: '', label: labels.value.noValue }]

    return (task: GanttTask<TData>): GanttGroup[] => {
      const value = getColumnValue(column, task, context)
      const items = Array.isArray(value) ? value : [value]
      const groups = items.flatMap((item) => {
        if (item === null || item === undefined || item === '') {
          return []
        }

        const option = labelsById.get(String(item))

        return [
          {
            id: String(item),
            label: option?.label ?? formatColumnValue(column, item, task, context),
            ...(option?.color ? { color: option.color } : {}),
          },
        ]
      })

      return groups.length > 0 ? groups : empty
    }
  })

  const collapsed = computed(() => new Set(view.collapsedIds))

  const rows = computed<GanttRow<TData>[]>((previous) => {
    const { tree, schedule: current } = state.value
    const next = buildRows({
      tree,
      getScheduled: (id) => current.tasks.get(id)!,
      isCollapsed: (key) => collapsed.value.has(key),
      matches: matches.value,
      compare: compare.value,
      getGroups: getGroups.value,
      previous: previous && new Map(previous.map((row) => [row.key, row])),
    })

    return previous && isSameArray(previous, next) ? previous : next
  })

  function toggleSort(columnId: string, additive = false) {
    const current = view.sort.find(({ field }) => field === columnId)
    const others = additive ? view.sort.filter(({ field }) => field !== columnId) : []

    view.sort =
      current?.direction === 'desc'
        ? others
        : [...others, { field: columnId, direction: current ? 'desc' : 'asc' }]
  }

  const loadingIds = shallowRef<ReadonlySet<string>>(new Set())

  let childrenController = new AbortController()

  function cancelChildLoads() {
    childrenController.abort()
    childrenController = new AbortController()
    loadingIds.value = new Set()
  }

  async function loadChildren(id: string) {
    const backend = adapter.value

    if (!backend?.loadChildren || loadingIds.value.has(id)) {
      return
    }

    const { signal } = childrenController

    loadingIds.value = new Set([...loadingIds.value, id])

    try {
      const loaded = await backend.loadChildren(id, { signal })

      if (signal.aborted || !getTask(id)) {
        return
      }

      const isEmpty = !loaded.tasks?.length

      mergeRemote(
        applyChangeSet(live.value, {
          ...Object.fromEntries(
            Object.entries(loaded).map(([name, created]) => [
              name,
              { created, updated: [], deleted: [], moved: [] },
            ]),
          ),
          tasks: {
            created: (loaded.tasks ?? []).map((task) => ({ ...task, parentId: id })),
            updated: isEmpty ? [{ id, changes: { hasChildren: false } }] : [],
            deleted: [],
            moved: [],
          },
        }),
      )
    } catch (error) {
      if (!signal.aborted) {
        view.collapsedIds = toggle(view.collapsedIds, id, true)
        emitter.emit('error', { error })
      }
    } finally {
      if (!signal.aborted) {
        loadingIds.value = new Set([...loadingIds.value].filter((item) => item !== id))
      }
    }
  }

  function toggleTask(key: string, expanded?: boolean) {
    const task = getTask(key)
    const isUnloaded = !!task?.hasChildren && !state.value.tree.children.has(key)
    const next = expanded ?? (isUnloaded || collapsed.value.has(key))

    view.collapsedIds = toggle(view.collapsedIds, key, !next)

    if (next && isUnloaded) {
      void loadChildren(key)
    }
  }

  function expandAll() {
    view.collapsedIds = []
  }

  function collapseAll() {
    view.collapsedIds = view.groupBy
      ? rows.value.flatMap((row) => (row.type === 'group' ? [row.key] : []))
      : [...state.value.tree.children.keys()].filter((id): id is string => id !== null)
  }

  function reveal(id: string) {
    const { parents } = state.value.tree
    const ancestors = new Set<string>()
    let parentId = parents.get(id)

    while (parentId) {
      ancestors.add(parentId)
      parentId = parents.get(parentId)
    }

    if (view.collapsedIds.some((item) => ancestors.has(item))) {
      view.collapsedIds = view.collapsedIds.filter((item) => !ancestors.has(item))
    }
  }

  const selectedIds = shallowRef<ReadonlySet<string>>(new Set(options.initialSelection))
  let anchor: string | null = null

  function setSelection(ids: Iterable<string>) {
    const next = new Set(ids)

    if (
      next.size !== selectedIds.value.size ||
      [...next].some((id) => !selectedIds.value.has(id))
    ) {
      selectedIds.value = next
    }
  }

  function select(id: string, mode: 'replace' | 'toggle' | 'range' = 'replace') {
    if (mode === 'range' && anchor) {
      const ids = rows.value.flatMap((row) => (row.type === 'task' ? [row.id] : []))
      const [from, to] = [ids.indexOf(anchor), ids.indexOf(id)]

      if (from >= 0 && to >= 0) {
        setSelection(ids.slice(Math.min(from, to), Math.max(from, to) + 1))
        return
      }
    }

    anchor = id
    setSelection(
      mode !== 'toggle'
        ? [id]
        : selectedIds.value.has(id)
          ? [...selectedIds.value].filter((item) => item !== id)
          : [...selectedIds.value, id],
    )
  }

  const selectAll = () =>
    setSelection(rows.value.flatMap((row) => (row.type === 'task' ? [row.id] : [])))

  watch(
    () => state.value.tree.byId,
    (byId) => {
      if ([...selectedIds.value].some((id) => !byId.has(id))) {
        setSelection([...selectedIds.value].filter((id) => byId.has(id)))
      }
    },
  )

  const can = (action: GanttPermissionAction, taskId?: string) => {
    const task = taskId === undefined ? undefined : getTask(taskId)
    const isLocked =
      !!task?.readOnly &&
      action !== 'export' &&
      action !== 'baseline:edit' &&
      action !== 'task:create'

    return (
      (action === 'export' || (!readOnly.value && !isLocked)) &&
      resolvePermission(unref(options.permissions), action, { user: currentUser.value, task })
    )
  }

  function check(
    operation: GanttOperation<TData>,
    current: GanttState<TData> = state.value,
  ): GanttRejection | null {
    if (readOnly.value) {
      return { code: 'read-only' }
    }

    for (const { action, taskIds } of getRequiredPermissions(operation, getDependency)) {
      if (taskIds.length === 0 && !can(action)) {
        return { code: 'permission-denied' }
      }

      const denied = taskIds.find((id) => !can(action, id))

      if (denied !== undefined) {
        return {
          code: getTask(denied)?.readOnly ? 'read-only' : 'permission-denied',
          taskId: denied,
        }
      }
    }

    return validateOperation(current, operation)
  }

  function checkRules(operation: GanttOperation<TData>, next: GanttState<TData>) {
    for (const rule of toValue(options.rules) ?? []) {
      if (!rule.on || rule.on.includes(operation.type)) {
        const result = rule.validate({
          operation,
          before: data.value,
          after: next.data,
          schedule: next.schedule,
          user: currentUser.value,
        })

        if (result === false || typeof result === 'string') {
          return {
            code: 'rule' as const,
            ruleId: rule.id,
            ...(typeof result === 'string' ? { message: result } : {}),
          }
        }
      }
    }

    return null
  }

  function preview(operation: GanttOperation<TData>) {
    return check(operation) ? null : applyOperation(state.value, operation, operationOptions.value)
  }

  function createDraft(initial: GanttOperation<TData>[] = []): GanttDraft<TData> {
    const current = shallowRef(state.value)
    const operations = shallowRef<GanttOperation<TData>[]>([])
    const context = computed(() => {
      const { data: draft } = current.value

      return createColumnContext(current.value, {
        assignments: groupBy(draft.assignments, ({ taskId }) => taskId),
        resources: toIdMap(draft.resources),
        incoming: groupBy(draft.dependencies, ({ to }) => to),
        outgoing: groupBy(draft.dependencies, ({ from }) => from),
      })
    })

    function apply(operation: GanttOperation<TData>) {
      const rejection = check(operation, current.value)

      if (!rejection) {
        current.value = applyOperation(current.value, operation, operationOptions.value)
        operations.value = [...operations.value, operation]
      }

      return rejection
    }

    initial.forEach(apply)

    return {
      state: current,
      context,
      operations,
      apply,
      save: () => run(operations.value),
    }
  }

  const interceptors = new Set<{
    run: GanttInterceptor<TData>
    types: GanttOperationType[] | null
  }>()

  if (options.onBeforeChange) {
    interceptors.add({ run: options.onBeforeChange, types: null })
  }

  const intercept: GanttController<TData>['intercept'] = (run, types) => {
    const entry = { run, types: types ? toArray(types) : null }

    interceptors.add(entry)

    return () => {
      interceptors.delete(entry)
    }
  }

  type Intercepted = GanttOperation<TData> | GanttRejection

  /** Runs the interceptors one after another. Synchronous for as long as they are. */
  function runInterceptors(
    operation: GanttOperation<TData>,
    [current, ...rest] = [...interceptors],
  ): Intercepted | Promise<Intercepted> {
    if (!current) {
      return operation
    }

    if (current.types && !current.types.includes(operation.type)) {
      return runInterceptors(operation, rest)
    }

    const next = (result: GanttInterceptorResult<TData>) =>
      result === false
        ? { code: 'cancelled' as const }
        : typeof result === 'string'
          ? { code: 'cancelled' as const, message: result }
          : runInterceptors(result && typeof result === 'object' ? result : operation, rest)

    const fail = (error: unknown): GanttRejection => {
      emitter.emit('error', { error })

      return { code: 'cancelled' }
    }

    try {
      const result = current.run(operation)

      return isPromiseLike<GanttInterceptorResult<TData>>(result)
        ? result.then(next, fail)
        : next(result as GanttInterceptorResult<TData>)
    } catch (error) {
      return fail(error)
    }
  }

  const historyLimit = options.historyLimit ?? 100
  const activityLimit = options.activityLimit ?? 200
  const undoStack = shallowRef<GanttHistoryEntry[]>([])
  const redoStack = shallowRef<GanttHistoryEntry[]>([])
  const activity = shallowRef<GanttActivity[]>([])

  /** History of the plan and of each scenario that is not shown right now. */
  const histories = new Map<string | null, [GanttHistoryEntry[], GanttHistoryEntry[]]>()

  function clearHistory() {
    undoStack.value = []
    redoStack.value = []
  }

  function commit(
    operation: GanttOperation<TData> | null,
    next: GanttState<TData>,
    patch: GanttPatch,
    source: GanttChangeSource,
  ) {
    setData(next.data, next)

    if (source !== 'remote' && !activeScenario.value) {
      const records = toActivities(patch, next.data, {
        user: currentUser.value,
        source,
        type: operation?.type ?? 'batch',
      })

      activity.value = [...[...records].reverse(), ...activity.value].slice(0, activityLimit)
      records.forEach((record) => emitter.emit('activity', record))
    }

    emitter.emit('change', { operation, patch, source, scenarioId: scenarioId.value })
  }

  const pendingCount = ref(0)
  const pendingEdits: GanttPatch[] = []
  const abortController = new AbortController()
  let queue: Promise<unknown> = Promise.resolve()
  let deferredEvents: GanttRemoteEvent<TData>[] = []

  /** Applies data of the backend. The open scenario stays as it is. */
  function mergeRemote(next: GanttDataset<TData>) {
    if (next !== live.value) {
      latest = null
      setLive(next)
    }
  }

  function persist(
    patch: GanttPatch,
    type: GanttOperationType,
    source: GanttChangeSource,
  ): Promise<{ ok: true } | { ok: false; error: unknown }> {
    const backend = adapter.value

    if (!backend?.persist || scenarioId.value !== null) {
      return Promise.resolve({ ok: true })
    }

    pendingCount.value += 1

    // One after another, since a change may depend on the one before.
    const run = queue.then(async () => {
      try {
        const answer = await backend.persist!(toChangeSet(patch), { operation: type, source })

        if (answer) {
          mergeRemote(applyChangeSet(live.value, answer))
        }

        return { ok: true as const }
      } catch (error) {
        return { ok: false as const, error }
      }
    })

    queue = run.then(() => {
      pendingCount.value -= 1

      if (pendingCount.value === 0) {
        const events = deferredEvents

        deferredEvents = []
        events.forEach(applyRemote)
      }
    })

    return run
  }

  /** Takes a change back that could not be saved, except for what was changed again meanwhile. */
  function rollBack(patch: GanttPatch) {
    const inverted = invertPatch(patch)

    COLLECTIONS.forEach((name) => {
      const change = inverted[name]

      if (change) {
        const current = toIdMap(live.value[name] as { id: string }[]) as Map<string, any>

        change.entities = change.entities.map(({ id, before, after }) => {
          if (!before || !after) {
            return { id, before, after }
          }

          // If a later edit touched the same field, its undo must skip the failed value.
          const restored = Object.entries(after).filter(([key, value]) => {
            for (const pending of pendingEdits) {
              const edit = pending[name]?.entities.find((item) => item.id === id)

              if (edit?.before && Object.hasOwn(edit.before, key)) {
                edit.before = { ...edit.before, [key]: value }
                return false
              }
            }

            return isEqual(current.get(id)?.[key], before[key])
          })

          return { id, before, after: Object.fromEntries(restored) }
        })
      }
    })

    const drop = (entries: GanttHistoryEntry[]) => entries.filter((entry) => entry.patch !== patch)

    if (scenarioId.value === null) {
      undoStack.value = drop(undoStack.value)
      redoStack.value = drop(redoStack.value)
    } else {
      const [undone, redone] = histories.get(null) ?? [[], []]

      histories.set(null, [drop(undone), drop(redone)])
    }

    mergeRemote(applyPatch(live.value, inverted))
    emitter.emit('change', {
      operation: null,
      patch: inverted,
      source: 'rollback',
      scenarioId: null,
    })
  }

  const rejected = (
    operation: GanttOperation<TData>,
    rejection: GanttRejection,
  ): Promise<GanttResult<TData>> => {
    emitter.emit('reject', { operation, rejection })

    return Promise.resolve({ ok: false, operation, patch: null, rejection })
  }

  async function apply(operation: GanttOperation<TData>): Promise<GanttResult<TData>> {
    const rejection = check(operation)

    if (rejection) {
      return rejected(operation, rejection)
    }

    const next = applyOperation(state.value, operation, operationOptions.value)
    const patch = createPatch(data.value, next.data)
    const ruleRejection = checkRules(operation, next)

    if (ruleRejection) {
      return rejected(operation, ruleRejection)
    }

    if (isEmptyPatch(patch)) {
      return { ok: true, operation, patch, rejection: null }
    }

    const record = () => {
      if (historyLimit > 0) {
        undoStack.value = [
          ...undoStack.value,
          { id: createGanttId(), type: operation.type, patch },
        ].slice(-historyLimit)
        redoStack.value = []
      }
    }
    const isOptimistic =
      toValue(options.optimistic) !== false || !adapter.value?.persist || scenarioId.value !== null

    if (isOptimistic) {
      if (adapter.value?.persist && scenarioId.value === null) {
        pendingEdits.push(patch)
      }
      record()
      commit(operation, next, patch, 'user')
    }

    const result = await persist(patch, operation.type, 'user')
    const pendingIndex = pendingEdits.indexOf(patch)

    if (pendingIndex !== -1) {
      pendingEdits.splice(pendingIndex, 1)
    }

    if (!result.ok) {
      if (isOptimistic) {
        rollBack(patch)
      }

      emitter.emit('error', { error: result.error, operation })

      return { ok: false, operation, patch: null, rejection: null, error: result.error }
    }

    if (!isOptimistic) {
      record()
      commit(
        operation,
        createState(applyPatch(data.value, patch), operationOptions.value, state.value),
        patch,
        'user',
      )
    }

    return { ok: true, operation, patch, rejection: null }
  }

  function execute(operation: GanttOperation<TData>): Promise<GanttResult<TData>> {
    const rejection = check(operation)

    if (rejection) {
      return rejected(operation, rejection)
    }

    const finish = (result: Intercepted) =>
      'code' in result ? rejected(operation, result) : apply(result)
    const result = runInterceptors(operation)

    return isPromiseLike<Intercepted>(result) ? result.then(finish) : finish(result)
  }

  async function travel(source: 'undo' | 'redo'): Promise<boolean> {
    const [from, to] = source === 'undo' ? [undoStack, redoStack] : [redoStack, undoStack]
    const entry = from.value.at(-1)

    if (!entry || readOnly.value) {
      return false
    }

    const patch = source === 'undo' ? invertPatch(entry.patch) : entry.patch

    from.value = from.value.slice(0, -1)
    to.value = [...to.value, entry]
    commit(
      null,
      createState(applyPatch(data.value, patch), operationOptions.value, state.value),
      patch,
      source,
    )

    const result = await persist(patch, entry.type, source)

    if (!result.ok) {
      rollBack(patch)
      emitter.emit('error', { error: result.error })
    }

    return result.ok
  }

  const toIds = (ids: string | readonly string[]) => (typeof ids === 'string' ? [ids] : [...ids])

  function getPosition(
    place: { of: string; placement: GanttPlacement } | GanttTaskPosition | undefined,
    moving: readonly string[] = [],
  ): GanttTaskPosition {
    if (!place || !('of' in place)) {
      return place ?? { parentId: null }
    }

    const { of, placement } = place
    const { tree } = state.value

    if (placement === 'child') {
      return { parentId: of, beforeId: null }
    }

    const parentId = tree.parents.get(of) ?? null
    const siblings = (tree.children.get(parentId) ?? []).filter(
      ({ id }) => id === of || !moving.includes(id),
    )
    const index = siblings.findIndex(({ id }) => id === of)

    return {
      parentId,
      beforeId: placement === 'before' ? of : (siblings[index + 1]?.id ?? null),
    }
  }

  const getNewTask: GanttController<TData>['getNewTask'] = (input = {}, place) => {
    const position = getPosition(place)
    const neighborId = place && 'of' in place ? place.of : position.parentId
    const neighbor = neighborId ? getScheduled(neighborId) : undefined
    const start = neighbor?.scheduled
      ? neighbor.start
      : (parseDate(project.value.start) ?? startOfDay(now.value ?? schedule.value.start ?? 0))
    const isMilestone = isMilestoneType(input.type, taskTypes.value)
    const task: GanttTask<TData> = {
      name: isMilestone ? labels.value.newMilestone : labels.value.newTask,
      start: formatDate(start),
      ...(isMilestone || input.end ? {} : { duration: 1 }),
      ...input,
      id: input.id ?? generateId(),
    }

    return { type: 'task:create', tasks: [task], position }
  }

  const addTask: GanttController<TData>['addTask'] = (input, place) => {
    const operation = getNewTask(input, place)

    if (operation.position.parentId) {
      toggleTask(operation.position.parentId, true)
    }

    return execute(operation)
  }

  const updateTasks: GanttController<TData>['updateTasks'] = (ids, changes) =>
    execute({ type: 'task:update', updates: ids.map((id) => ({ id, changes })) })

  const run = (operations: GanttOperation<TData>[]) =>
    operations.length === 0
      ? Promise.resolve(null)
      : execute(operations.length === 1 ? operations[0] : { type: 'batch', operations })

  function indent(ids: string | readonly string[]) {
    const { tree } = state.value
    const topmost = getTopmostIds(tree, toIds(ids))
    const targets = new Map<string, string[]>()

    topmost.forEach((id) => {
      const siblings = tree.children.get(tree.parents.get(id) ?? null)!
      let index = siblings.findIndex((task) => task.id === id) - 1

      while (index >= 0 && topmost.includes(siblings[index].id)) {
        index -= 1
      }

      const target = siblings[index]

      if (target) {
        targets.set(target.id, [...(targets.get(target.id) ?? []), id])
      }
    })
    targets.forEach((_, id) => toggleTask(id, true))

    return run(
      [...targets].map(([parentId, items]) => ({
        type: 'task:move',
        ids: items,
        position: { parentId, beforeId: null },
      })),
    )
  }

  function outdent(ids: string | readonly string[]) {
    const { tree } = state.value
    const parents = groupBy(
      getTopmostIds(tree, toIds(ids)).filter((id) => tree.parents.get(id)),
      (id) => tree.parents.get(id)!,
    )

    return run(
      [...parents].map(([parentId, items]) => ({
        type: 'task:move',
        ids: items,
        position: getPosition({ of: parentId, placement: 'after' }),
      })),
    )
  }

  function shift(id: string, direction: 'up' | 'down') {
    const { tree } = state.value
    const siblings = tree.children.get(tree.parents.get(id) ?? null) ?? []
    const index = siblings.findIndex((task) => task.id === id)
    const other = siblings[index + (direction === 'up' ? -1 : 1)]

    return !other || index === -1
      ? Promise.resolve(null)
      : execute({
          type: 'task:move',
          ids: [id],
          position: getPosition(
            { of: other.id, placement: direction === 'up' ? 'before' : 'after' },
            [id],
          ),
        })
  }

  /** Operations that insert copied tasks with everything that belongs to them. */
  function insertCopies(
    { tasks, dependencies, assignments }: GanttClipboard<TData>['content'],
    position: GanttTaskPosition,
  ): GanttOperation<TData>[] {
    return [
      { type: 'task:create', tasks, position },
      ...(dependencies.length > 0 ? [{ type: 'dependency:create' as const, dependencies }] : []),
      ...[...groupBy(assignments, ({ taskId }) => taskId)].map(([taskId, items]) => ({
        type: 'assignment:set' as const,
        taskId,
        assignments: items,
      })),
    ]
  }

  async function duplicateTasks(ids: string | readonly string[]) {
    const { tree } = state.value
    const topmost = getTopmostIds(tree, toIds(ids))
    const operations = topmost.flatMap((id) =>
      insertCopies(
        copyTasks(data.value, tree, [id], generateId),
        getPosition({ of: id, placement: 'after' }),
      ),
    )

    return (await run(operations))!
  }

  const linkTasks: GanttController<TData>['linkTasks'] = (ids) =>
    run(
      ids.length < 2
        ? []
        : [
            {
              type: 'dependency:create',
              dependencies: ids.slice(1).flatMap((to, index) => {
                const from = ids[index]
                const isLinked = incoming.value.get(to)?.some((item) => item.from === from)

                return isLinked ? [] : [{ id: generateId(), from, to, type: 'FS' as const }]
              }),
            },
          ],
    )

  function unlinkTasks(ids: readonly string[]) {
    const included = new Set(ids)
    const removed = data.value.dependencies.filter(({ from, to }) =>
      ids.length === 1
        ? included.has(from) || included.has(to)
        : included.has(from) && included.has(to),
    )

    return run(
      removed.length === 0 ? [] : [{ type: 'dependency:delete', ids: removed.map(({ id }) => id) }],
    )
  }

  const clipboard = shallowRef<GanttClipboard<TData> | null>(null)

  function copyToClipboard(ids: string | readonly string[], isCut: boolean) {
    const { tree } = state.value
    const topmost = getTopmostIds(tree, toIds(ids))
    let next = 0

    clipboard.value = {
      ids: topmost,
      // Ids are replaced again with every paste.
      content: copyTasks(data.value, tree, topmost, () => `copy-${(next += 1)}`),
      isCut,
    }
  }

  function pasteTasks(afterId: string | null = null) {
    const { value } = clipboard

    if (!value) {
      return Promise.resolve(null)
    }

    const { tree } = state.value
    const position = getPosition(
      afterId ? { of: afterId, placement: 'after' } : undefined,
      value.isCut ? value.ids : [],
    )

    if (value.isCut) {
      clipboard.value = null

      const ids = value.ids.filter((id) => tree.byId.has(id))

      return ids.length === 0 || (afterId && getSubtreeIds(tree, ids).has(afterId))
        ? Promise.resolve(null)
        : execute({ type: 'task:move', ids, position })
    }

    const content = completeDataset<TData>(value.content)
    const copies = copyTasks(
      content,
      createState(content).tree,
      content.tasks.flatMap(({ id, parentId }) => (parentId ? [] : [id])),
      generateId,
    )

    return run(insertCopies(copies, position))
  }

  const resourceUsage = computed(() => getResourceUsage(data.value, schedule.value))
  const conflicts = computed<readonly GanttConflict[]>(() => [
    ...schedule.value.conflicts,
    ...findOverallocations(data.value, resourceUsage.value, (resource) =>
      getResourceCalendar(state.value.registry, resource, project.value.calendarId),
    ),
  ])
  const conflictMap = computed(() => groupBy(conflicts.value, ({ taskId }) => taskId))
  const NO_CONFLICTS: readonly GanttConflict[] = []

  async function level(settings: Pick<GanttLevelingOptions, 'resourceIds' | 'withinSlack'> = {}) {
    const delays = levelResources(data.value, {
      ...settings,
      project: project.value,
      taskTypes: taskTypes.value,
      registry: state.value.registry,
    })
    const count = Object.keys(delays).length
    const result = count > 0 ? await execute({ type: 'schedule:level', delays }) : null

    return { result, count: result && !result.ok ? 0 : count }
  }

  const clearLeveling = () =>
    run(
      data.value.tasks.some(({ levelingDelay }) => levelingDelay)
        ? [
            {
              type: 'schedule:level',
              delays: Object.fromEntries(
                data.value.tasks.flatMap(({ id, levelingDelay }) =>
                  levelingDelay ? [[id, null]] : [],
                ),
              ),
            },
          ]
        : [],
    )

  const getResolutions = (conflict: GanttConflict) =>
    getConflictResolutions(conflict, { getTask, schedule: schedule.value })

  const resolveConflict: GanttController<TData>['resolveConflict'] = async (conflict, resolution) =>
    resolution.operation
      ? execute(resolution.operation)
      : (await level({ resourceIds: conflict.resourceId ? [conflict.resourceId] : undefined }))
          .result

  async function saveBaseline(name?: string) {
    const created = createBaseline(schedule.value, {
      id: generateId(),
      name: name?.trim() || labels.value.baselineName(data.value.baselines.length + 1),
    })
    const result = await execute({ type: 'baseline:create', baseline: created })

    if (result.ok) {
      view.baselineId = created.id
      setView({ features: { ...view.features, baseline: true } })
    }

    return result
  }

  function openScenario(id: string | null) {
    const next = scenarios.value.some((item) => item.id === id) ? id : null

    if (next !== scenarioId.value) {
      histories.set(scenarioId.value, [undoStack.value, redoStack.value])
      scenarioId.value = next
      ;[undoStack.value, redoStack.value] = histories.get(next) ?? [[], []]

      if (next === null && view.baselineId === LIVE_BASELINE_ID) {
        view.baselineId = null
      }
    }
  }

  function createScenario(name?: string) {
    const scenario: GanttScenario<TData> = {
      id: generateId(),
      name: name?.trim() || labels.value.scenarioName(scenarios.value.length + 1),
      createdAt: new Date().toISOString(),
      data: data.value,
    }

    scenarios.value = [...scenarios.value, scenario]
    openScenario(scenario.id)
    view.baselineId = LIVE_BASELINE_ID

    return scenario
  }

  function deleteScenario(id: string) {
    if (scenarioId.value === id) {
      openScenario(null)
    }

    histories.delete(id)
    scenarios.value = scenarios.value.filter((item) => item.id !== id)
  }

  async function applyScenario(id: string) {
    const scenario = scenarios.value.find((item) => item.id === id)

    openScenario(null)

    const result = await execute({ type: 'data:replace', data: scenario?.data ?? live.value })

    if (result.ok) {
      deleteScenario(id)
    }

    return result
  }

  function getMetrics(id: string | null = null) {
    const target = scenarios.value.find((item) => item.id === id)?.data ?? live.value

    return getPlanMetrics(
      target === data.value ? schedule.value : createState(target, operationOptions.value).schedule,
    )
  }

  const status = ref<GanttStatus>(adapter.value && options.autoLoad !== false ? 'loading' : 'ready')
  const error = shallowRef<unknown>(null)
  const presence = shallowRef<GanttPresence[]>([])
  let loadController: AbortController | null = null

  async function load() {
    const backend = adapter.value

    if (!backend) {
      return
    }

    loadController?.abort()
    loadController = new AbortController()

    const { signal } = loadController

    status.value = 'loading'
    error.value = null

    try {
      // A save that overlaps a read can make its snapshot stale.
      while (pendingCount.value && !signal.aborted) {
        await queue
      }

      if (signal.aborted) {
        return
      }

      const snapshot = queue
      const loaded = await backend.load({
        search: isServerSide.value ? view.search : '',
        filters: isServerSide.value ? completeFilters.value : [],
        sort: isServerSide.value ? view.sort : [],
        signal,
      })

      if (!signal.aborted && snapshot !== queue) {
        await load()
        return
      }

      if (!signal.aborted) {
        const next = completeDataset(loaded)

        cancelChildLoads()
        mergeRemote(next)
        clearHistory()
        status.value = 'ready'
        emitter.emit('load', { data: next })
      }
    } catch (reason) {
      if (!signal.aborted) {
        status.value = 'error'
        error.value = reason
        emitter.emit('error', { error: reason })
      }
    }
  }

  function applyRemote(event: GanttRemoteEvent<TData>) {
    if (event.type === 'presence') {
      presence.value = event.presence
      return
    }

    if (pendingCount.value > 0) {
      deferredEvents.push(event)
      return
    }

    if (event.type === 'reload') {
      void load()
      return
    }

    const before = live.value
    const next =
      event.type === 'changes'
        ? applyChangeSet(before, event.changes)
        : { ...before, ...event.data }
    const patch = createPatch(before, next)

    if (!isEmptyPatch(patch)) {
      mergeRemote(next)
      emitter.emit('change', { operation: null, patch, source: 'remote', scenarioId: null })
    }
  }

  let presenceTaskId: string | null = null

  function setPresence(taskId: string | null) {
    if (taskId !== presenceTaskId) {
      presenceTaskId = taskId
      adapter.value?.updatePresence?.(taskId)
    }
  }

  let queryTimer: ReturnType<typeof setTimeout> | undefined
  let clock: ReturnType<typeof setInterval> | undefined
  let unsubscribe: (() => void) | undefined
  let stopAdapter: (() => void) | undefined
  let stopSaving: (() => void) | undefined

  watch(
    () => (isServerSide.value ? [view.search, completeFilters.value, view.sort] : null),
    (query) => {
      clearTimeout(queryTimer)

      if (query) {
        queryTimer = setTimeout(() => void load(), REMOTE_QUERY_DELAY)
      }
    },
  )

  async function start() {
    updateNow()
    clock = setInterval(updateNow, 60_000)

    if (options.persistKey) {
      const key = options.persistKey
      const storage = options.viewStorage ?? localViewStorage
      const stored = storage.load(key)

      const saved = isPromiseLike<Partial<GanttViewState> | null>(stored) ? await stored : stored

      if (abortController.signal.aborted) {
        return
      }

      setView(saved ?? {})
      stopSaving = watch(getView, (value) => void storage.save(key, value))
    }

    stopAdapter = watch(
      adapter,
      (backend) => {
        loadController?.abort()
        cancelChildLoads()
        if (!backend) {
          status.value = 'ready'
          error.value = null
        }
        unsubscribe?.()
        unsubscribe = backend?.subscribe?.(applyRemote)

        if (backend && options.autoLoad !== false) {
          void load()
        }
      },
      { immediate: true },
    )
  }

  if (getCurrentInstance()) {
    onMounted(start)
  } else if (typeof window !== 'undefined') {
    void start()
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      clearTimeout(queryTimer)
      clearInterval(clock)
      unsubscribe?.()
      stopAdapter?.()
      stopSaving?.()
      loadController?.abort()
      childrenController.abort()
      abortController.abort()
      emitter.clear()
    })
  }

  return {
    data,
    state,
    schedule,
    labels,
    locale,
    project,
    currentUser,
    readOnly,
    taskTypes,
    getTask,
    getScheduled,
    now,
    statusDate,
    columns: orderedColumns,
    getColumn,
    visibleColumns,
    columnContext,
    toggleColumn,
    pinColumn,
    moveColumn,
    resetColumns,
    rows,
    view,
    setView,
    getView,
    toggleSort,
    activeFilterCount: computed(() => completeFilters.value.length),
    toggleTask,
    expandAll,
    collapseAll,
    reveal,
    selectedIds,
    setSelection,
    select,
    selectAll,
    execute,
    preview,
    check: (operation) => check(operation),
    createDraft,
    can,
    addTask,
    getNewTask,
    updateTask: (id, changes) => updateTasks([id], changes),
    updateTasks,
    deleteTasks: (ids) => execute({ type: 'task:delete', ids: toIds(ids) }),
    moveTasks: (ids, place) =>
      execute({ type: 'task:move', ids: toIds(ids), position: getPosition(place, toIds(ids)) }),
    indent,
    outdent,
    shift,
    duplicateTasks,
    splitTask: (id, at, gap = 8) => execute({ type: 'task:split', id, at, gap }),
    linkTasks,
    unlinkTasks,
    addDependency: (dependency) =>
      execute({
        type: 'dependency:create',
        dependencies: [{ ...dependency, id: dependency.id ?? generateId() }],
      }),
    getDependency,
    clipboard,
    copyTasks: (ids) => copyToClipboard(ids, false),
    cutTasks: (ids) => copyToClipboard(ids, true),
    pasteTasks,
    levelResources: level,
    clearLeveling,
    conflicts,
    getTaskConflicts: (id) => conflictMap.value.get(id) ?? NO_CONFLICTS,
    getResolutions,
    resolveConflict,
    resourceUsage,
    saveBaseline,
    deleteBaseline: (id) => {
      if (view.baselineId === id) {
        view.baselineId = null
      }

      return execute({ type: 'baseline:delete', ids: [id] })
    },
    scenarios,
    activeScenario,
    createScenario,
    openScenario,
    deleteScenario,
    applyScenario,
    getMetrics,
    intercept,
    on: emitter.on,
    canUndo: computed(() => undoStack.value.length > 0 && !readOnly.value),
    canRedo: computed(() => redoStack.value.length > 0 && !readOnly.value),
    undo: () => travel('undo'),
    redo: () => travel('redo'),
    clearHistory,
    activity,
    hasBackend: computed(() => !!adapter.value),
    status,
    error,
    pendingCount,
    load,
    loadingIds,
    applyRemote,
    presence,
    setPresence,
    generateId,
  }
}
