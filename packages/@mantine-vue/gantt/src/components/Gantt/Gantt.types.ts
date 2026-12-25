import type {
  AllowedComponentProps,
  ComponentCustomProps,
  HTMLAttributes,
  VNode,
  VNodeChild,
  VNodeProps,
} from 'vue'
import type { BoxProps, Factory, MantineColor, MantineRadius } from '@mantine-vue/core'
import type { StylesApiProps } from '@mantine-vue/core/styles-api'
import type { GanttAction, GanttMenuItem, GanttMenuResolver, GanttShortcuts } from '../../actions'
import type { GanttColumn, ResolvedGanttColumn } from '../../columns'
import type {
  GanttChangeEvent,
  GanttController,
  GanttDraft,
  GanttViewStorage,
} from '../../composables/use-gantt'
import type { GanttDragMode } from '../../composables/use-gantt-drag'
import type { GanttNewTaskPlace, GanttNotice } from '../../composables/use-gantt-ui'
import type { GanttTick, GanttZoomLevel, TimeAxis } from '../../core/axis'
import type { GanttScaleUnit } from '../../core/date'
import type { GanttActivation } from '../../core/interaction/pointer-session'
import type { GanttRow } from '../../core/query'
import type { GanttExportFormat, GanttExportOptions } from '../../export'
import type {
  GanttEditorField,
  GanttEditorTab,
  GanttIconOverrides,
  GanttSections,
} from '../../Gantt.context'
import type { GanttLabelsOverride } from '../../labels'
import type {
  GanttActivity,
  GanttAdapter,
  GanttAssignment,
  GanttBaseline,
  GanttCalendar,
  GanttData,
  GanttDataset,
  GanttDate,
  GanttDependency,
  GanttFeatures,
  GanttFilter,
  GanttInterceptor,
  GanttMarker,
  GanttOperation,
  GanttPermissions,
  GanttProject,
  GanttRejection,
  GanttResource,
  GanttRule,
  GanttScheduledTask,
  GanttSort,
  GanttTask,
  GanttTaskInput,
  GanttTaskTypeOption,
  GanttTimeRange,
  GanttUser,
  GanttViewState,
} from '../../types'

export type GanttStylesNames =
  | 'root'
  | 'portal'
  | 'toolbar'
  | 'toolbarEnd'
  | 'search'
  | 'filters'
  | 'filterRow'
  | 'filterFooter'
  | 'datePicker'
  | 'datePickerTime'
  | 'hint'
  | 'conflicts'
  | 'conflict'
  | 'conflictActions'
  | 'scenarioBar'
  | 'scenarioText'
  | 'scenarioMetric'
  | 'scenarioActions'
  | 'chart'
  | 'viewport'
  | 'content'
  | 'splitter'
  | 'empty'
  | 'loading'
  | 'grid'
  | 'gridHeader'
  | 'gridBody'
  | 'gridScrollbar'
  | 'headerGroups'
  | 'headerGroup'
  | 'headerRow'
  | 'headerCell'
  | 'sortIcon'
  | 'columnMenu'
  | 'columnResizer'
  | 'row'
  | 'rowControls'
  | 'rowHandle'
  | 'rowCheckbox'
  | 'rowIcon'
  | 'rowWarning'
  | 'pinnedCells'
  | 'cells'
  | 'cellTrack'
  | 'cell'
  | 'cellText'
  | 'cellEditor'
  | 'treeCell'
  | 'toggle'
  | 'toggleSpace'
  | 'dot'
  | 'count'
  | 'presence'
  | 'progress'
  | 'progressBar'
  | 'dropLine'
  | 'addRow'
  | 'timeline'
  | 'timelineHeader'
  | 'timelineBody'
  | 'scale'
  | 'tick'
  | 'tickLabel'
  | 'backdrop'
  | 'backdropContent'
  | 'gridLine'
  | 'nonWorkingTime'
  | 'timeRange'
  | 'timeRangeLabel'
  | 'markers'
  | 'marker'
  | 'markerLabel'
  | 'progressLine'
  | 'links'
  | 'link'
  | 'timelineRow'
  | 'bar'
  | 'barTrack'
  | 'barProgress'
  | 'barLabel'
  | 'barHandle'
  | 'progressHandle'
  | 'connector'
  | 'segment'
  | 'diamond'
  | 'outerLabel'
  | 'baseline'
  | 'slack'
  | 'deadline'
  | 'constraint'
  | 'indicator'
  | 'rollup'
  | 'ghost'
  | 'offscreen'
  | 'tooltip'
  | 'tooltipTitle'
  | 'tooltipList'
  | 'tooltipNote'
  | 'panel'
  | 'panelResizer'
  | 'panelHeader'
  | 'panelBody'
  | 'panelRows'
  | 'panelRow'
  | 'panelSide'
  | 'panelPlot'
  | 'panelTrack'
  | 'panelLine'
  | 'panelEmpty'
  | 'legend'
  | 'legendItem'
  | 'resource'
  | 'metrics'
  | 'load'
  | 'histogramBar'
  | 'curve'
  | 'selectionBar'
  | 'selectionCount'
  | 'notices'
  | 'noticeText'
  | 'editor'
  | 'editorFields'
  | 'editorField'
  | 'editorSection'
  | 'editorSectionTitle'
  | 'editorRow'
  | 'editorRowText'
  | 'editorFooter'

type GanttCssVariable =
  | '--gantt-accent'
  | '--gantt-accent-light'
  | '--gantt-radius'
  | '--gantt-bar-height'

export type GanttCssVariables = {
  root: GanttCssVariable
  portal: GanttCssVariable
}

/** How the chart is arranged. `auto` measures the component rather than the window. */
export type GanttLayoutMode = 'auto' | 'desktop' | 'compact'

/** Payload of the slots that draw a bar. */
export interface GanttBarSlotPayload<TData = GanttData> {
  task: GanttTask<TData>
  scheduled: GanttScheduledTask

  /** Width of the bar in px. */
  width: number
  isCritical: boolean
  controller: GanttController<TData>
}

/** Payload of the slots that draw a cell. */
export interface GanttCellSlotPayload<TData = GanttData> {
  task: GanttTask<TData>
  scheduled: GanttScheduledTask
  column: ResolvedGanttColumn<TData>
  value: unknown
  text: string
  row: GanttRow<TData>
  controller: GanttController<TData>
}

/** Payload of the slots of the task form. */
export interface GanttEditorSlotPayload<TData = GanttData> {
  /** Task with the changes made so far. */
  task: GanttTask<TData>
  scheduled: GanttScheduledTask

  /** Plan with the changes made so far, for changes to anything other than the task. */
  draft: GanttDraft<TData>

  /** Changes fields of the task. Returns whether that was possible. */
  update: (changes: Partial<GanttTask<TData>>) => boolean
  controller: GanttController<TData>
}

export interface GanttSlots<TData = GanttData> {
  /** Replaces the arrangement of the parts, for example with `Gantt.Toolbar` and `Gantt.Chart`. */
  default?: (payload: { controller: GanttController<TData>; compact: boolean }) => VNodeChild

  /** Rendered at the start of the toolbar. */
  toolbarStart?: (payload: { controller: GanttController<TData> }) => VNodeChild

  /** Rendered at the end of the toolbar. */
  toolbarEnd?: (payload: { controller: GanttController<TData> }) => VNodeChild

  /** Rendered below the conditions of the filter, for your own ones. */
  filters?: (payload: { controller: GanttController<TData> }) => VNodeChild

  /** Replaces the content of a bar. Drag and drop and the keyboard keep working. */
  bar?: (payload: GanttBarSlotPayload<TData>) => VNodeChild

  /** Replaces the text of a bar. */
  barLabel?: (payload: GanttBarSlotPayload<TData>) => VNodeChild

  /** Replaces the content of the tooltip of a bar. */
  tooltip?: (payload: {
    task: GanttTask<TData>
    scheduled: GanttScheduledTask
    rows: { label: string; value: string }[]
    notes: string[]
    controller: GanttController<TData>
  }) => VNodeChild

  /** Replaces the text of a cell in the header of the timeline. */
  tick?: (
    payload: GanttTick & {
      text: string
      title: string
      unit: GanttScaleUnit
      controller: GanttController<TData>
    },
  ) => VNodeChild

  /** Rendered above the bars, for your own drawings. Positions come from `axis`. */
  timeline?: (payload: {
    axis: TimeAxis
    rowHeight: number

    /** Rows on the screen by task id. */
    rowIndexes: ReadonlyMap<string, number>
    controller: GanttController<TData>
  }) => VNodeChild

  /** Replaces the fields of the task form. */
  editor?: (payload: GanttEditorSlotPayload<TData>) => VNodeChild

  /** Rendered below the fields of the task form. */
  editorExtra?: (payload: GanttEditorSlotPayload<TData>) => VNodeChild

  /** Replaces the message of a plan without tasks. */
  empty?: (payload: { controller: GanttController<TData> }) => VNodeChild

  /** Replaces the cells of a column. */
  [cell: `cell-${string}`]: ((payload: GanttCellSlotPayload<TData>) => VNodeChild) | undefined

  /** Replaces the heading of a column. */
  [header: `header-${string}`]:
    | ((payload: {
        column: ResolvedGanttColumn<TData>
        label: string
        controller: GanttController<TData>
      }) => VNodeChild)
    | undefined
}

export interface GanttEmits<TData = GanttData> {
  'update:tasks': [tasks: GanttTask<TData>[]]
  'update:dependencies': [dependencies: GanttDependency[]]
  'update:resources': [resources: GanttResource[]]
  'update:assignments': [assignments: GanttAssignment[]]
  'update:calendars': [calendars: GanttCalendar[]]
  'update:projects': [projects: GanttProject[]]
  'update:baselines': [baselines: GanttBaseline[]]
  'update:search': [search: string]
  'update:filters': [filters: GanttFilter[]]
  'update:sort': [sort: GanttSort[]]
  'update:groupBy': [groupBy: string | null]
  'update:dayWidth': [dayWidth: number]
  'update:selectedIds': [ids: string[]]
  'update:fullscreen': [fullscreen: boolean]

  /** Emitted after an operation changed the plan. */
  change: [event: GanttChangeEvent<TData>]

  /** Emitted when an operation did not pass a check. */
  reject: [event: { operation: GanttOperation<TData>; rejection: GanttRejection }]

  /** Emitted when loading or saving failed. */
  error: [event: { error: unknown; operation?: GanttOperation<TData> }]

  /** Emitted after the adapter delivered the plan. */
  load: [event: { data: GanttDataset<TData> }]

  /** Emitted for every changed entity. */
  activity: [record: GanttActivity]

  /** Emitted when a bar is clicked. Prevent the default to handle the click yourself. */
  taskClick: [task: GanttTask<TData>, event: MouseEvent]

  /** Emitted when a task is opened, also when `editor` is `none`. */
  taskOpen: [task: GanttTask<TData>]

  /** Emitted after something was dragged. */
  dragEnd: [event: { mode: GanttDragMode; taskIds: string[]; dropped: boolean }]

  /** Emitted after a file was created. */
  exported: [format: GanttExportFormat | 'print']

  /** Emitted for every feedback message, including when `withNotices` is off. */
  notice: [notice: GanttNotice]
}

export interface GanttExposed<TData = GanttData> {
  /** Headless controller of this instance. */
  controller: GanttController<TData>

  /** Opens the form of a task. */
  openTask: (id: string) => void

  /** Opens the form for a new task. */
  openNewTask: (task?: GanttTaskInput<TData>, place?: GanttNewTaskPlace) => void

  /** Scrolls grid and timeline to a task. */
  scrollToTask: (id: string) => void

  /** Scrolls the timeline to a date. */
  scrollToDate: (date: GanttDate) => void

  /** Changes the zoom so that the whole plan is visible. */
  zoomToFit: () => void

  /** Creates a file and downloads it, or opens the print dialog. */
  exportFile: (format: GanttExportFormat | 'print') => Promise<void>

  /** Shows the chart on the whole screen, or goes back. Browsers require a click or a key. */
  toggleFullscreen: () => void
}

export interface GanttOwnProps<TData = GanttData> extends StylesApiProps<GanttFactory> {
  /** Controlled tasks, bound with `v-model:tasks`. Siblings are shown in this order. */
  tasks?: GanttTask<TData>[]

  /** Controlled dependencies, bound with `v-model:dependencies`. */
  dependencies?: GanttDependency[]

  /** Controlled resources, bound with `v-model:resources`. */
  resources?: GanttResource[]

  /** Controlled assignments of resources to tasks, bound with `v-model:assignments`. */
  assignments?: GanttAssignment[]

  /** Controlled working calendars, bound with `v-model:calendars`. */
  calendars?: GanttCalendar[]

  /** Controlled projects of a portfolio, bound with `v-model:projects`. */
  projects?: GanttProject[]

  /** Controlled baselines, bound with `v-model:baselines`. */
  baselines?: GanttBaseline[]

  /** Initial plan of an uncontrolled chart. */
  defaultData?: Partial<GanttDataset<TData>>

  /** Headless controller from `useGantt`. The props with data and rules are ignored then. */
  controller?: GanttController<TData>

  /** Settings of tasks that do not belong to one of the `projects`. */
  project?: Partial<GanttProject>

  /** Additional types of tasks. */
  taskTypes?: GanttTaskTypeOption[]

  /** Columns in display order, as ids of built-in ones or definitions. */
  columns?: (string | GanttColumn<TData>)[]

  /** Connection to a backend. */
  adapter?: GanttAdapter<TData>

  /**
   * Whether the plan is loaded from the adapter on mount.
   *
   * @default true
   */
  autoLoad?: boolean

  /**
   * Whether search, filters and sort are left to the adapter.
   *
   * @default false
   */
  serverSide?: boolean

  /**
   * Whether changes show before the backend confirms them.
   *
   * @default true
   */
  optimistic?: boolean

  /** Current user, for permissions and the activity. */
  currentUser?: GanttUser | null

  /** Whether the plan can only be viewed. */
  readOnly?: boolean

  /** Whether the chart cannot be used at all. */
  disabled?: boolean

  /** What the current user may do. */
  permissions?: GanttPermissions<TData>

  /** Business rules every change has to meet. */
  rules?: GanttRule<TData>[]

  /** Runs before every change. May be asynchronous, reject the change or replace it. */
  beforeChange?: GanttInterceptor<TData>

  /**
   * Whether a task with predecessors that is moved gets a constraint for its new date.
   *
   * @default true
   */
  constrainMovedTasks?: boolean

  /** Additional predicate over the visible tasks. */
  taskFilter?: (task: GanttTask<TData>) => boolean

  /** Additional texts the search looks at. */
  getSearchText?: (task: GanttTask<TData>) => string | string[]

  /** Controlled search, bound with `v-model:search`. */
  search?: string

  /** Controlled filters, bound with `v-model:filters`. */
  filters?: GanttFilter[]

  /** Controlled sort, bound with `v-model:sort`. */
  sort?: GanttSort[]

  /** Controlled column to group by, bound with `v-model:groupBy`. */
  groupBy?: string | null

  /** Controlled width of a day in px, bound with `v-model:dayWidth`. This is the zoom. */
  dayWidth?: number

  /** Controlled selection, bound with `v-model:selectedIds`. */
  selectedIds?: string[]

  /**
   * Whether the chart fills the screen, bound with `v-model:fullscreen`. It fills the window when
   * the browser does not allow full screen.
   */
  fullscreen?: boolean

  /** Initial presentation: overlays, layout, panel, collapsed tasks and more. */
  defaultView?: Partial<Omit<GanttViewState, 'features'>> & { features?: Partial<GanttFeatures> }

  /** Key under which the presentation is kept between visits. */
  persistKey?: string

  /** Replaces `localStorage` for `persistKey`. */
  viewStorage?: GanttViewStorage

  /**
   * Undo steps to keep, `0` turns undo off.
   *
   * @default 100
   */
  historyLimit?: number

  /** Creates the ids of new records. */
  generateId?: () => string

  /** Key of `theme.colors` or CSS color of bars, selection and other accents. */
  color?: MantineColor

  /** Key of `theme.radius` or any CSS value to set `border-radius`. */
  radius?: MantineRadius

  /**
   * Height of the rows.
   *
   * @default 'normal'
   */
  density?: 'compact' | 'normal' | 'comfortable'

  /** Height of a row in px. Takes precedence over `density`. */
  rowHeight?: number

  /**
   * Height of the header in px.
   *
   * @default 56
   */
  headerHeight?: number

  /**
   * Whether the chart is arranged for small screens.
   *
   * @default 'auto'
   */
  layout?: GanttLayoutMode

  /**
   * Width in px below which `auto` switches to the compact layout.
   *
   * @default 640
   */
  compactBreakpoint?: number

  /**
   * Initial width of the task list in px.
   *
   * @default 420
   */
  gridWidth?: number

  /**
   * Smallest width of a resized column in px.
   *
   * @default 48
   */
  minColumnWidth?: number

  /**
   * Largest width of a resized column in px.
   *
   * @default 800
   */
  maxColumnWidth?: number

  /**
   * Height of the panel with resources or the progress curve in px.
   *
   * @default 220
   */
  panelHeight?: number

  /** Zoom levels, from the widest to the narrowest view. */
  zoomLevels?: GanttZoomLevel[]

  /** First day of the timeline. Follows the plan by default. */
  startDate?: GanttDate

  /** Last day of the timeline. Follows the plan by default. */
  endDate?: GanttDate

  /** Date that is shown first. */
  initialDate?: GanttDate

  /**
   * Whether the timeline goes on when its end is reached.
   *
   * @default true
   */
  infiniteScroll?: boolean

  /**
   * First day of the week, `0` is Sunday.
   *
   * @default 1
   */
  firstWeekday?: number

  /** Vertical lines at important dates. */
  markers?: GanttMarker[]

  /** Highlighted parts of the timeline. */
  timeRanges?: GanttTimeRange[]

  /**
   * Whether tasks can be selected.
   *
   * @default true
   */
  selectable?: boolean

  /**
   * Whether bars and rows can be dragged.
   *
   * @default true
   */
  draggable?: boolean

  /**
   * Whether dependencies can be created by dragging from one bar to another.
   *
   * @default true
   */
  linkable?: boolean

  /**
   * Whether cells can be edited in place.
   *
   * @default true
   */
  inlineEditing?: boolean

  /**
   * Whether the width of columns can be changed.
   *
   * @default true
   */
  resizableColumns?: boolean

  /**
   * Whether columns can be moved.
   *
   * @default true
   */
  reorderableColumns?: boolean

  /**
   * Minutes that dragged dates are rounded to. `auto` depends on the zoom, `false` does not round.
   *
   * @default 'auto'
   */
  snap?: number | 'auto' | false

  /** When a press on a bar turns into a drag. */
  activation?: GanttActivation

  /** What a click on a bar does. Defaults to `select`, and to `open` in the compact layout. */
  barClick?: 'open' | 'select' | 'none'

  /** Additional attributes of a bar, such as `class` and `style`. */
  barProps?: (payload: {
    task: GanttTask<TData>
    scheduled: GanttScheduledTask
  }) => Record<string, any> | undefined

  /**
   * Whether deleting has to be confirmed.
   *
   * @default true
   */
  confirmDelete?: boolean

  /** Values of tasks that are added with the interface. */
  newTask?: GanttTaskInput<TData>

  /**
   * Form of a task.
   *
   * @default 'drawer'
   */
  editor?: 'modal' | 'drawer' | 'none'

  /** Tabs of the task form. */
  editorTabs?: GanttEditorTab[]

  /** Columns that are added to the task form, such as custom fields. */
  editorFields?: GanttEditorField<TData>[]

  /** Shows or hides parts of the interface. */
  sections?: GanttSections

  /** Ids of the columns offered for grouping. Defaults to all that support it. */
  groupOptions?: string[]

  /** Formats of the export menu. */
  exportFormats?: GanttExportFormat[]

  /** Settings of exported files. */
  exportOptions?: GanttExportOptions

  /**
   * Whether bars and dependencies have a tooltip.
   *
   * @default true
   */
  withTooltip?: boolean

  /** Items of the menu of a task, as action ids or inline actions. */
  taskMenu?: GanttMenuItem[]

  /** Items of the menu of a column. */
  columnMenu?: GanttMenuItem[]

  /** Items of the menu of a dependency. */
  dependencyMenu?: GanttMenuItem[]

  /** Items of the menu of the empty timeline. */
  timelineMenu?: GanttMenuItem[]

  /** Items of the last menu of the toolbar. */
  moreMenu?: GanttMenuItem[]

  /** Items of the bar shown while tasks are selected. */
  selectionActions?: GanttMenuItem[]

  /** Custom actions, referenced by id. An action with a built-in id replaces it. */
  actions?: GanttAction<TData>[]

  /** Last chance to change the items of any menu, per context. */
  resolveMenu?: GanttMenuResolver

  /** Keyboard shortcuts by action id, `false` turns them off. */
  shortcuts?: GanttShortcuts | false

  /** Replaces icons of the interface. */
  icons?: GanttIconOverrides

  /** Replaces any text. */
  labels?: GanttLabelsOverride

  /**
   * Locale of dates and numbers, as a BCP 47 tag.
   *
   * @default 'en'
   */
  locale?: string

  /** ISO 4217 code for costs. */
  currency?: string

  /** Format of dates in cells and tooltips. */
  dateFormat?: Intl.DateTimeFormatOptions

  /** Time zone of the plan, which decides where today is. Defaults to the one of the browser. */
  timeZone?: string

  /**
   * Whether the loading state is shown.
   *
   * @default false
   */
  loading?: boolean

  /**
   * Whether rejected and failed changes are explained on the chart.
   *
   * @default true
   */
  withNotices?: boolean
}

export interface GanttProps<TData = GanttData>
  extends Omit<BoxProps, keyof GanttOwnProps>, GanttOwnProps<TData> {}

export type GanttFactory = Factory<{
  props: GanttProps<any>
  ref: HTMLDivElement
  element: 'div'
  stylesNames: GanttStylesNames
  vars: GanttCssVariables
  slots: GanttSlots<any>
  emits: GanttEmits<any>
  exposed: GanttExposed<any>
}>

type GanttRootAttributes = Omit<HTMLAttributes, keyof GanttProps | keyof GanttListeners<unknown>>

type GanttListeners<TData> = {
  [K in keyof GanttEmits<TData> as `on${Capitalize<K & string>}`]?: (
    ...args: GanttEmits<TData>[K] extends any[] ? GanttEmits<TData>[K] : never
  ) => any
}

/** Call signature that lets the type of `task.data` flow from the props to slots and events. */
export type GanttGenericSignature = <TData = GanttData>(
  props: GanttProps<TData> &
    GanttRootAttributes &
    GanttListeners<TData> &
    VNodeProps &
    AllowedComponentProps &
    ComponentCustomProps,
  ctx?: { attrs: any; slots: GanttSlots<TData>; emit: any },
  expose?: (exposed: GanttExposed<TData>) => void,
) => VNode & {
  __ctx?: {
    props: GanttProps<TData> & GanttRootAttributes & GanttListeners<TData>
    expose: (exposed: GanttExposed<TData>) => void
    attrs: any
    slots: GanttSlots<TData>
    emit: any
  }
}
