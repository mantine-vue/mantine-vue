export type GanttData = Record<string, any>

/**
 * Date and time without a time zone: `2030-04-12` or `2030-04-12T09:30`.
 *
 * Plans are made in the time of the project. Values are never shifted by the time zone of the
 * browser or by daylight saving time. Use `toGanttDate` to convert a `Date`.
 */
export type GanttDate = string

export type GanttTimeUnit = 'minute' | 'hour' | 'day' | 'week' | 'month'

/** `summary` is derived from having children. Other names refer to `taskTypes`. */
export type GanttTaskType = 'task' | 'milestone' | 'summary' | (string & {})

export type GanttConstraintType =
  /** As soon as possible. */
  | 'asap'
  /** As late as possible. */
  | 'alap'
  /** Start no earlier than. */
  | 'snet'
  /** Start no later than. */
  | 'snlt'
  /** Finish no earlier than. */
  | 'fnet'
  /** Finish no later than. */
  | 'fnlt'
  /** Must start on. */
  | 'mso'
  /** Must finish on. */
  | 'mfo'

export interface GanttConstraint {
  type: GanttConstraintType

  /** Not needed for `asap` and `alap`. */
  date?: GanttDate | null
}

/** What stays the same when duration, effort or assignments of a task change. */
export type GanttEffortMode = 'fixed-duration' | 'fixed-units' | 'fixed-effort'

export interface GanttRecurrence {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'

  /** Every n-th period. @default 1 */
  interval?: number

  /** Days of a weekly recurrence, `0` is Sunday. Defaults to the day of the start. */
  weekdays?: number[]

  /** Number of occurrences. Without `count` and `until` there are 10. */
  count?: number

  /** Last possible day. */
  until?: GanttDate
}

export interface GanttSegment {
  start: GanttDate
  end: GanttDate
}

/** Mark on the row of a task, for example the date of an inspection. */
export interface GanttIndicator {
  id: string
  date: GanttDate
  label: string
  color?: string
}

export interface GanttTask<TData = GanttData> {
  id: string
  name: string

  /** Order among siblings follows the order of the tasks. */
  parentId?: string | null
  type?: GanttTaskType

  /** Tasks without dates and predecessors are listed, but have no bar. */
  start?: GanttDate | null

  /** The day of a value without a time is included. */
  end?: GanttDate | null

  /** Working time in `durationUnit`. Takes precedence over `end`. */
  duration?: number | null

  /** @default 'day' */
  durationUnit?: GanttTimeUnit

  /** Between 0 and 100. Calculated for summary tasks. */
  progress?: number

  /** Manually scheduled tasks stay where they are. @default 'auto' */
  scheduling?: 'auto' | 'manual'
  constraint?: GanttConstraint | null

  /** Shown on the timeline and reported when missed. Does not move the task. */
  deadline?: GanttDate | null
  calendarId?: string | null

  /** Whether calendars of assigned resources have no influence on the dates. */
  ignoreResourceCalendars?: boolean

  /** Parts of a split task. */
  segments?: GanttSegment[] | null
  recurrence?: GanttRecurrence | null

  /** Working hours of all resources. Calculated from the assignments when not set. */
  effort?: number | null

  /** @default 'fixed-duration' */
  effortMode?: GanttEffortMode

  /** Inactive tasks stay in the plan without affecting it. */
  inactive?: boolean

  /** Tasks with a higher priority keep their dates during leveling. @default 500 */
  priority?: number

  /** Working time in hours added by leveling. Included in `start`. */
  levelingDelay?: number | null

  /** Pins the start of a task in progress. */
  actualStart?: GanttDate | null
  actualEnd?: GanttDate | null
  fixedCost?: number | null

  /** Defaults to the share of the cost given by the progress. */
  actualCost?: number | null
  budget?: number | null
  projectId?: string | null

  /** Whether the task is shown on the bar of its summary tasks. */
  rollup?: boolean
  indicators?: GanttIndicator[]
  note?: string | null
  color?: string | null
  readOnly?: boolean

  /** Whether there are children that were not loaded yet. */
  hasChildren?: boolean

  /** Fields of your domain. */
  data?: TData
}

/** Finish or start of the predecessor, followed by finish or start of the successor. */
export type GanttDependencyType = 'FS' | 'SS' | 'FF' | 'SF'

export interface GanttDependency {
  id: string

  /** Predecessor. */
  from: string

  /** Successor. */
  to: string

  /** @default 'FS' */
  type?: GanttDependencyType

  /** Time between the tasks, negative for a lead. */
  lag?: number

  /** @default 'day' */
  lagUnit?: GanttTimeUnit

  /** Whether the lag passes outside of working hours as well, like concrete that dries. */
  lagElapsed?: boolean
  inactive?: boolean
  color?: string
  data?: GanttData
}

export interface GanttResource {
  id: string
  name: string

  /** @default 'work' */
  type?: 'work' | 'material' | 'cost'

  /** Units that are available at the same time, in percent. @default 100 */
  capacity?: number

  /** Different capacity in a range of days. */
  availability?: { start: GanttDate; end: GanttDate; capacity: number }[]
  calendarId?: string | null

  /** Cost per hour, or per unit of material. */
  rate?: number

  /** Added once per assignment. */
  costPerUse?: number

  /** Unit of a material, for example `m³`. */
  unit?: string
  group?: string
  color?: string
  avatar?: string
  data?: GanttData
}

export interface GanttAssignment {
  id: string
  taskId: string
  resourceId: string

  /** Share of the time of the resource in percent. @default 100 */
  units?: number

  /** Amount of a material. @default 1 */
  quantity?: number

  /** Amount of a cost resource. */
  cost?: number
}

/** `09:00-17:00` */
export type GanttWorkInterval = string

export interface GanttCalendarException {
  id?: string
  name?: string
  start: GanttDate

  /** Last day, `start` by default. */
  end?: GanttDate

  /** Working hours of the days. Without hours nobody works. */
  hours?: GanttWorkInterval[]

  /** Limits the exception to some days of the range, `0` is Sunday. */
  weekdays?: number[]

  /** Repeats on the same days of every year. */
  yearly?: boolean
}

export interface GanttCalendar {
  id: string
  name: string

  /** Calendar that provides the week and exceptions this one does not define. */
  parentId?: string | null

  /** Working hours by weekday, `0` is Sunday. Days that are left out are free. */
  week?: Partial<Record<number, GanttWorkInterval[]>>
  exceptions?: GanttCalendarException[]

  /** Length of a duration of one day. @default 8 */
  hoursPerDay?: number

  /** @default 5 */
  daysPerWeek?: number

  /** @default 20 */
  daysPerMonth?: number
}

export interface GanttProject {
  id: string
  name: string

  /** Automatically scheduled tasks do not start earlier. */
  start?: GanttDate | null

  /** Anchor of backward scheduling. Reported as conflict when exceeded otherwise. */
  end?: GanttDate | null

  /** `backward` places tasks as late as possible before the end of the project. */
  direction?: 'forward' | 'backward'
  calendarId?: string | null

  /** Total slack in days up to which a task is critical. @default 0 */
  criticalSlack?: number
  budget?: number | null
  color?: string

  /** Day up to which progress was reported. */
  statusDate?: GanttDate | null
}

export interface GanttBaselineTask {
  start: GanttDate
  end: GanttDate

  /** Working time in hours. */
  duration: number
  progress: number
  cost: number
  effort: number
}

/** Snapshot of the plan to compare with. */
export interface GanttBaseline {
  id: string
  name: string
  createdAt: string
  tasks: Record<string, GanttBaselineTask>
}

/** Everything a Gantt chart edits. */
export interface GanttDataset<TData = GanttData> {
  tasks: GanttTask<TData>[]
  dependencies: GanttDependency[]
  resources: GanttResource[]
  assignments: GanttAssignment[]
  calendars: GanttCalendar[]
  projects: GanttProject[]
  baselines: GanttBaseline[]
}

export type GanttCollection = keyof GanttDataset

/** Alternative version of the plan. */
export interface GanttScenario<TData = GanttData> {
  id: string
  name: string
  createdAt: string
  data: GanttDataset<TData>
}

export interface GanttTaskTypeOption {
  id: string
  label: string
  color?: string

  /** @default 'task' */
  base?: 'task' | 'milestone'
}

export interface GanttUser {
  id: string
  name: string
  color?: string
  avatar?: string
  roles?: string[]
}

/** Somebody else who has the plan open. */
export interface GanttPresence {
  user: GanttUser

  /** Task the user is working on. */
  taskId?: string | null
}

export interface GanttMarker {
  id: string
  date: GanttDate
  label?: string
  color?: string
}

/** Highlighted part of the timeline. */
export interface GanttTimeRange {
  id: string
  start: GanttDate
  end: GanttDate
  label?: string
  color?: string
}

/** Calculated values of a task. Times are milliseconds, see `GanttDate`. */
export interface GanttScheduledTask {
  id: string

  /** `false` for tasks without dates. All times are `0` then. */
  scheduled: boolean
  start: number
  end: number

  /** Working time in ms. */
  duration: number
  isSummary: boolean
  isMilestone: boolean
  isManual: boolean
  isInactive: boolean

  /** Parts of a split or recurring task. */
  segments: readonly { start: number; end: number }[] | null
  isRecurring: boolean
  progress: number

  /** Earliest dates the predecessors allow. */
  earlyStart: number
  earlyEnd: number

  /** Latest dates that do not delay the project. */
  lateStart: number
  lateEnd: number

  /** Working time in ms the task can move without delaying the project. */
  totalSlack: number

  /** Working time in ms the task can move without moving another one. */
  freeSlack: number
  critical: boolean
  deadline: number | null

  /** Working time of all resources in ms. */
  effort: number
  cost: number
  actualCost: number
  projectId: string | null
}

export type GanttConflictType =
  | 'cycle'
  | 'dependency'
  | 'constraint'
  | 'deadline'
  | 'project-start'
  | 'project-end'
  | 'unsupported-dependency'
  | 'overallocation'

export interface GanttConflict {
  id: string
  type: GanttConflictType
  taskId?: string
  dependencyId?: string
  resourceId?: string

  /** Dependencies of a cycle. */
  dependencyIds?: string[]

  /** Date that was missed, in ms. */
  date?: number
}

export interface GanttSchedule {
  tasks: ReadonlyMap<string, GanttScheduledTask>
  conflicts: readonly GanttConflict[]
  criticalDependencies: ReadonlySet<string>

  /** First start and last end, `null` without scheduled tasks. */
  start: number | null
  end: number | null
}

export interface GanttTaskPosition {
  /** `null` for the top level. */
  parentId?: string | null

  /** Sibling to insert in front of. At the end when `null` or left out. */
  beforeId?: string | null
}

export type GanttTaskInput<TData = GanttData> = Partial<GanttTask<TData>>

export interface GanttUpdate<T> {
  id: string
  changes: Partial<T>
}

export type GanttOperation<TData = GanttData> =
  | { type: 'task:create'; tasks: GanttTask<TData>[]; position: GanttTaskPosition }
  | { type: 'task:update'; updates: GanttUpdate<GanttTask<TData>>[] }
  | { type: 'task:move'; ids: string[]; position: GanttTaskPosition }
  | { type: 'task:delete'; ids: string[] }
  | { type: 'task:split'; id: string; at: GanttDate; gap: number }
  | { type: 'task:join'; id: string }
  | { type: 'task:merge'; ids: string[] }
  | { type: 'dependency:create'; dependencies: GanttDependency[] }
  | { type: 'dependency:update'; updates: GanttUpdate<GanttDependency>[] }
  | { type: 'dependency:delete'; ids: string[] }
  | { type: 'resource:create'; resources: GanttResource[] }
  | { type: 'resource:update'; updates: GanttUpdate<GanttResource>[] }
  | { type: 'resource:delete'; ids: string[] }
  | { type: 'assignment:set'; taskId: string; assignments: GanttAssignment[] }
  | { type: 'calendar:save'; calendars: GanttCalendar[] }
  | { type: 'calendar:delete'; ids: string[] }
  | { type: 'project:save'; projects: GanttProject[] }
  | { type: 'project:delete'; ids: string[] }
  | { type: 'baseline:create'; baseline: GanttBaseline }
  | { type: 'baseline:delete'; ids: string[] }
  | { type: 'schedule:level'; delays: Record<string, number | null> }
  | { type: 'data:replace'; data: GanttDataset<TData> }
  | { type: 'batch'; operations: GanttOperation<TData>[] }

export type GanttOperationType = GanttOperation['type']

/** Difference of one entity. `before` is `null` for a new one, `after` for a deleted one. */
export interface GanttEntityPatch<T = any> {
  id: string
  before: Partial<T> | null
  after: Partial<T> | null
}

export interface GanttCollectionPatch<T = any> {
  entities: GanttEntityPatch<T>[]

  /** Ids before and after, when the order changed. */
  order: { before: string[]; after: string[] } | null
}

/** Everything a change did, including dates that were moved by the scheduling. */
export type GanttPatch = Partial<Record<GanttCollection, GanttCollectionPatch>>

export interface GanttCollectionChanges<T = any> {
  created: T[]
  updated: { id: string; changes: Partial<T> }[]
  deleted: string[]

  /** New places, `afterId` is the entity in front. */
  moved: { id: string; afterId: string | null }[]
}

/** What a backend needs to save. */
export type GanttChangeSet = Partial<Record<GanttCollection, GanttCollectionChanges>>

export type GanttChangeSource = 'user' | 'undo' | 'redo' | 'remote' | 'rollback'

export type GanttRejectionCode =
  | 'read-only'
  | 'permission-denied'
  | 'not-found'
  | 'dependency-exists'
  | 'dependency-cycle'
  | 'dependency-self'
  | 'dependency-summary'
  | 'invalid-parent'
  | 'invalid'
  | 'rule'
  | 'cancelled'

export interface GanttRejection {
  code: GanttRejectionCode

  /** Text for the user. Falls back to `labels.rejections[code]`. */
  message?: string
  ruleId?: string
  taskId?: string
}

export interface GanttResult<TData = GanttData> {
  ok: boolean
  operation: GanttOperation<TData>
  patch: GanttPatch | null
  rejection: GanttRejection | null

  /** Error of the adapter, when saving failed and the change was rolled back. */
  error?: unknown
}

export type GanttPermissionAction =
  | 'task:create'
  | 'task:update'
  | 'task:schedule'
  | 'task:move'
  | 'task:delete'
  | 'dependency:edit'
  | 'resource:edit'
  | 'assignment:edit'
  | 'calendar:edit'
  | 'project:edit'
  | 'baseline:edit'
  | 'import'
  | 'export'

export interface GanttPermissionContext<TData = GanttData> {
  user: GanttUser | null
  task?: GanttTask<TData>
}

export type GanttPermissions<TData = GanttData> =
  | Partial<Record<GanttPermissionAction, boolean>>
  | ((action: GanttPermissionAction, context: GanttPermissionContext<TData>) => boolean)

export interface GanttRuleContext<TData = GanttData> {
  operation: GanttOperation<TData>

  /** Plan before the operation. */
  before: GanttDataset<TData>

  /** Plan the operation leads to, including moved successors. */
  after: GanttDataset<TData>
  schedule: GanttSchedule
  user: GanttUser | null
}

/** Business rule. Runs synchronously with the calculated result of an operation. */
export interface GanttRule<TData = GanttData> {
  id: string
  on?: GanttOperationType[]

  /** Rejects the operation with `false` or a reason. */
  validate: (context: GanttRuleContext<TData>) => boolean | string | null | undefined | void
}

/**
 * Runs before an operation. May ask a server or the user. Return `false` or a reason to reject, or
 * another operation to replace it.
 */
export type GanttInterceptor<TData = GanttData> = (
  operation: GanttOperation<TData>,
) => GanttInterceptorResult<TData> | Promise<GanttInterceptorResult<TData>>

export type GanttInterceptorResult<TData = GanttData> =
  | boolean
  | string
  | null
  | undefined
  | void
  | GanttOperation<TData>

export interface GanttHistoryEntry {
  id: string
  type: GanttOperationType
  patch: GanttPatch
}

/** Record for an audit log. */
export interface GanttActivity {
  id: string
  at: string
  user: GanttUser | null
  source: GanttChangeSource
  type: GanttOperationType
  collection: GanttCollection
  entityId: string
  entityName: string
  action: 'create' | 'update' | 'delete'
  before: Record<string, any> | null
  after: Record<string, any> | null
}

export interface GanttSort {
  /** Column id. */
  field: string
  direction: 'asc' | 'desc'
}

export type GanttFilterOperator =
  | 'contains'
  | 'equals'
  | 'not-equals'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'empty'
  | 'not-empty'

export interface GanttFilter {
  id: string

  /** Column id. */
  field: string
  operator: GanttFilterOperator
  value?: string | number | boolean | null
}

export type GanttPanel = 'none' | 'histogram' | 'utilization' | 's-curve'

/** Overlays of the timeline. */
export interface GanttFeatures {
  dependencies: boolean
  critical: boolean
  slack: boolean
  baseline: boolean
  progressLine: boolean
  rollups: boolean
  deadlines: boolean
  indicators: boolean
  labels: boolean
  nonWorkingTime: boolean
}

export interface GanttViewState {
  search: string
  filters: GanttFilter[]
  sort: GanttSort[]
  groupBy: string | null
  collapsedIds: string[]
  columnOrder: string[]
  columnWidths: Record<string, number>
  hiddenColumns: string[]
  pinnedColumns: string[]

  /** Width of a day in px. */
  dayWidth: number
  gridWidth: number | null
  layout: 'split' | 'grid' | 'timeline'
  hideNonWorkingTime: boolean
  features: GanttFeatures
  baselineId: string | null
  panel: GanttPanel
}

export interface GanttLoadParams {
  search: string
  filters: GanttFilter[]
  sort: GanttSort[]
  signal: AbortSignal
}

export type GanttRemoteEvent<TData = GanttData> =
  | { type: 'changes'; changes: GanttChangeSet }
  | { type: 'replace'; data: Partial<GanttDataset<TData>> }
  | { type: 'reload' }
  | { type: 'presence'; presence: GanttPresence[] }

/** Connection to a backend. Only `load` is required. */
export interface GanttAdapter<TData = GanttData> {
  load: (params: GanttLoadParams) => Promise<Partial<GanttDataset<TData>>>

  /** Called when a task with `hasChildren` is expanded for the first time. */
  loadChildren?: (
    parentId: string,
    params: { signal: AbortSignal },
  ) => Promise<Partial<GanttDataset<TData>>>

  /** Saves a change. May answer with values of the server. Throw to roll the change back. */
  persist?: (
    changes: GanttChangeSet,
    context: { operation: GanttOperationType; source: GanttChangeSource },
  ) => Promise<GanttChangeSet | void>

  /** Delivers changes of others. Returns a function that ends the subscription. */
  subscribe?: (listener: (event: GanttRemoteEvent<TData>) => void) => () => void

  /** Tells others which task the user is working on. */
  updatePresence?: (taskId: string | null) => void
}
