import type { Component, ComputedRef } from 'vue'
import { createSafeContext, type MantineColor } from '@mantine-vue/core'
import type {
  GanttAction,
  GanttActionContext,
  GanttActionScope,
  GanttMenuItem,
  GanttMenuResolver,
} from './actions'
import type { GanttInputValue, ResolvedGanttColumn } from './columns'
import type { GanttController } from './composables/use-gantt'
import type { GanttGridColumns } from './composables/use-gantt-columns'
import type { GanttDrag } from './composables/use-gantt-drag'
import type { GanttUi } from './composables/use-gantt-ui'
import type { GanttViewport } from './composables/use-gantt-viewport'
import type { GanttExportFormat, GanttExportOptions } from './export'
import type { GanttIconName } from './icons/icon-paths'
import type { GanttLabels } from './labels'
import type { GanttMarker, GanttScheduledTask, GanttTask, GanttTimeRange } from './types'

/** Parts of the interface that can be turned off. */
export interface GanttSections {
  toolbar?: boolean
  addTask?: boolean
  search?: boolean
  filters?: boolean
  groupBy?: boolean

  /** Menu that shows and hides columns. */
  columns?: boolean

  /** Menu with overlays, layout and panels. */
  view?: boolean
  zoom?: boolean

  /** Undo and redo. */
  history?: boolean
  conflicts?: boolean

  /** Menu with baselines, scenarios and leveling. */
  plan?: boolean

  /** Button that shows the chart on the whole screen. */
  fullscreen?: boolean

  /** Menu with everything else, such as export. */
  more?: boolean
  selectionBar?: boolean

  /** Bar above the chart while a scenario is open. */
  scenarioBar?: boolean

  /** Row below the last task that adds one. */
  addRow?: boolean

  /** Handles for moving rows and check boxes in front of the tasks. */
  rowControls?: boolean

  /** Buttons with the options of a column. */
  columnMenus?: boolean
}

/** Tabs of the task form. */
export type GanttEditorTab = 'general' | 'dependencies' | 'resources' | 'advanced' | 'notes'

/** Custom field of the task form. */
export interface GanttEditorField<TData = any> {
  /** Id of a column. Label, input and validation come from it. */
  column: string

  /** Tab the field is placed in. @default 'general' */
  tab?: GanttEditorTab

  /** Whether the field takes the whole width. */
  wide?: boolean
  visible?: (task: GanttTask<TData>) => boolean
}

export type GanttIconOverrides = Partial<Record<GanttIconName, Component>>

export interface GanttConfig {
  sections: Required<GanttSections>
  rowHeight: number
  headerHeight: number
  firstWeekday: number
  loading: boolean

  /** Whether the chart fills the screen. */
  fullscreen: boolean
  selectable: boolean
  editable: boolean
  inlineEditing: boolean
  draggable: boolean
  linkable: boolean
  resizableColumns: boolean
  reorderableColumns: boolean
  withTooltip: boolean
  editor: 'modal' | 'drawer' | 'none'
  editorTabs: GanttEditorTab[]
  editorFields: GanttEditorField[]
  panelHeight: number
  markers: GanttMarker[]
  timeRanges: GanttTimeRange[]
  groupOptions: string[]
  exportFormats: GanttExportFormat[]
  exportOptions: GanttExportOptions
  taskMenu: GanttMenuItem[]
  columnMenu: GanttMenuItem[]
  dependencyMenu: GanttMenuItem[]
  timelineMenu: GanttMenuItem[]
  moreMenu: GanttMenuItem[]
  selectionActions: GanttMenuItem[]
  actions: ReadonlyMap<string, GanttAction>
  resolveMenu?: GanttMenuResolver
  icons: GanttIconOverrides

  /** Additional attributes of a bar, such as `class` and `style`. */
  barProps?: (payload: {
    task: GanttTask<any>
    scheduled: GanttScheduledTask
  }) => Record<string, any> | undefined
}

export interface GanttCellEditorProps {
  modelValue: GanttInputValue
  task: GanttTask<any>
  column: ResolvedGanttColumn
  label: string
}

export interface GanttContextValue {
  controller: GanttController<any>
  labels: ComputedRef<GanttLabels>
  config: ComputedRef<GanttConfig>
  ui: GanttUi
  viewport: GanttViewport
  drag: GanttDrag

  /** Widths and horizontal scroll position of the columns. */
  gridColumns: GanttGridColumns

  /** Columns on the screen. The compact layout only has room for the names. */
  columns: ComputedRef<ResolvedGanttColumn[]>
  gridWidth: ComputedRef<number>
  layout: ComputedRef<'split' | 'grid' | 'timeline'>

  /** Styles API of the root component. */
  getStyles: (selector: any, options?: any) => any

  /**
   * Styles of everything that exists once per row or cell. Resolved once for all of them, since
   * resolving them is the most expensive part of rendering one.
   */
  styles: ComputedRef<Record<string, any>>

  /** Whether the compact layout is active. */
  compact: ComputedRef<boolean>
  isRtl: () => boolean

  /** CSS value of a color of the theme or any other color. */
  getColor: (color: MantineColor | null | undefined) => string | undefined
  onTaskClick: (task: GanttTask<any>, event: MouseEvent) => void

  /** Id of the element with the instructions for the keyboard. */
  instructionsId: string

  /** Slots of the root component, for the parts that render inside nested components. */
  slots: Record<string, ((payload: any) => any) | undefined>
}

export const [provideGanttContext, useGanttContext] = createSafeContext<GanttContextValue>(
  'Gantt parts must be rendered inside a Gantt',
)

/** Context that the actions of a menu run with. */
export function createActionContext(
  {
    controller,
    labels,
    ui,
    viewport,
    config,
  }: Pick<GanttContextValue, 'controller' | 'labels' | 'ui' | 'viewport' | 'config'>,
  scope: GanttActionScope,
  target: Partial<Pick<GanttActionContext, 'tasks' | 'column' | 'dependency' | 'date'>> = {},
): GanttActionContext {
  return {
    controller,
    labels: labels.value,
    ui: ui.actions,
    viewport,
    config: config.value,
    scope,
    tasks: [],
    ...target,
  }
}
