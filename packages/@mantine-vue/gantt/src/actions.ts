import type { Component } from 'vue'
import type { ResolvedGanttColumn } from './columns'
import type { GanttController } from './composables/use-gantt'
import type { GanttNewTaskPlace, GanttNotice } from './composables/use-gantt-ui'
import type { GanttViewport } from './composables/use-gantt-viewport'
import { formatDate, HOUR } from './core/date'
import type { GanttExportFormat } from './export'
import type { GanttConfig } from './Gantt.context'
import type { GanttIconName } from './icons/icon-paths'
import { isMilestoneType } from './core/utils'
import type { GanttLabels } from './labels'
import type {
  GanttDependency,
  GanttDependencyType,
  GanttPermissionAction,
  GanttTask,
  GanttTaskInput,
} from './types'

/** Operations of the interface an action can trigger, on top of the controller. */
export interface GanttUiActions {
  openTask: (id: string) => void

  /** Opens the form for a new task, or adds one right away without a form. */
  openNewTask: (task?: GanttTaskInput<any>, place?: GanttNewTaskPlace) => void

  /** Adds a task and starts to edit its name. */
  addTask: (task?: GanttTaskInput<any>, place?: GanttNewTaskPlace) => Promise<void>

  /** Edits a name in place. */
  startRename: (id: string) => void

  /** Asks before deleting, unless `confirmDelete` is off. */
  deleteTasks: (ids: string[]) => void
  scrollToTask: (id: string) => void

  /** Reads a message to users of a screen reader. */
  announce: (message: string) => void
  notify: (notice: GanttNotice) => void

  /** Asks for a file with a plan. */
  openImport: () => void
  exportFile: (format: GanttExportFormat | 'print') => Promise<void>

  /** Shows the chart on the whole screen, or goes back. */
  toggleFullscreen: () => void
}

/** Where an action is used. */
export type GanttActionScope = 'task' | 'selection' | 'column' | 'dependency' | 'timeline' | 'chart'

export interface GanttActionContext<TData = any> {
  controller: GanttController<TData>
  labels: GanttLabels
  ui: GanttUiActions

  /** Scroll position and zoom. */
  viewport: GanttViewport
  config: GanttConfig
  scope: GanttActionScope

  /** Tasks the action applies to. */
  tasks: GanttTask<TData>[]
  column?: ResolvedGanttColumn<TData>
  dependency?: GanttDependency

  /** Date below the pointer in ms, when a menu was opened on the timeline. */
  date?: number
}

/** One operation of a menu, the selection bar or the keyboard. */
export interface GanttAction<TData = any> {
  id: string
  label: string | ((context: GanttActionContext<TData>) => string)

  /** Name of a built-in icon, or any component. */
  icon?: GanttIconName | Component

  /** Key of `theme.colors`, used for destructive actions. */
  color?: string

  /** Keyboard hint shown next to the label. */
  shortcutLabel?: string

  /** Shows a check mark, for actions that switch something. */
  checked?: (context: GanttActionContext<TData>) => boolean

  /** Whether the action is offered at all. Defaults to always. */
  visible?: (context: GanttActionContext<TData>) => boolean

  /** Whether the action can run right now. Defaults to always. */
  enabled?: (context: GanttActionContext<TData>) => boolean

  /** Actions of a submenu. */
  children?: (context: GanttActionContext<TData>) => GanttAction<TData>[]
  run?: (context: GanttActionContext<TData>) => void | Promise<unknown>
}

/** An action id, an inline action, or `divider`. */
export type GanttMenuItem = string | GanttAction

export const DEFAULT_TASK_MENU: GanttMenuItem[] = [
  'open',
  'add',
  'divider',
  'cut',
  'copy',
  'paste',
  'duplicate',
  'divider',
  'indent',
  'outdent',
  'moveUp',
  'moveDown',
  'divider',
  'link',
  'unlink',
  'merge',
  'split',
  'join',
  'divider',
  'progress',
  'color',
  'convert',
  'scheduling',
  'inactive',
  'divider',
  'scrollTo',
  'delete',
]

export const DEFAULT_COLUMN_MENU: GanttMenuItem[] = [
  'sortAscending',
  'sortDescending',
  'clearSort',
  'divider',
  'groupByColumn',
  'pinColumn',
  'moveColumnLeft',
  'moveColumnRight',
  'divider',
  'hideColumn',
]

export const DEFAULT_DEPENDENCY_MENU: GanttMenuItem[] = [
  'dependencyType',
  'dependencyActive',
  'divider',
  'deleteDependency',
]

export const DEFAULT_TIMELINE_MENU: GanttMenuItem[] = [
  'addTaskHere',
  'divider',
  'today',
  'zoomIn',
  'zoomOut',
  'zoomToFit',
]

export const DEFAULT_MORE_MENU: GanttMenuItem[] = [
  'expandAll',
  'collapseAll',
  'refresh',
  'divider',
  'export',
  'print',
  'import',
]

export const DEFAULT_SELECTION_ACTIONS: GanttMenuItem[] = [
  'indent',
  'outdent',
  'link',
  'unlink',
  'merge',
  'progress',
  'color',
  'duplicate',
  'delete',
]

/** Shortcuts by action id, in the syntax of `useHotkeys`. */
export type GanttShortcuts = Record<string, string | string[]>

export const DEFAULT_GANTT_SHORTCUTS: GanttShortcuts = {
  undo: 'mod+Z',
  redo: ['mod+shift+Z', 'mod+Y'],
  open: 'mod+Enter',
  addBelow: 'Insert',
  duplicate: 'mod+D',
  delete: 'Delete',
  selectAll: 'mod+A',
  indent: 'alt+shift+ArrowRight',
  outdent: 'alt+shift+ArrowLeft',
  moveUp: 'alt+shift+ArrowUp',
  moveDown: 'alt+shift+ArrowDown',
}

const isSingle = ({ tasks }: GanttActionContext) => tasks.length === 1
const ids = ({ tasks }: GanttActionContext) => tasks.map(({ id }) => id)

const canChange =
  (action: GanttPermissionAction) =>
  ({ controller, tasks }: GanttActionContext) =>
    !controller.readOnly.value &&
    tasks.length > 0 &&
    tasks.every(({ id, readOnly }) => !readOnly && controller.can(action, id))

const canCreate = ({ controller }: GanttActionContext) =>
  !controller.readOnly.value && controller.can('task:create')

/** The order of the plan only shows without a sort and groups. */
const isPlanOrder = ({ controller: { view } }: GanttActionContext) =>
  view.sort.length === 0 && !view.groupBy

const isMilestone = ({ controller, tasks }: GanttActionContext) =>
  isMilestoneType(tasks[0]?.type, controller.taskTypes.value)

const isLeaf = ({ controller, tasks }: GanttActionContext) =>
  tasks.every(({ id }) => !controller.getScheduled(id)?.isSummary)

const isScheduled = ({ controller, tasks }: GanttActionContext) =>
  tasks.every(({ id }) => controller.getScheduled(id)?.scheduled)

const createAdd = (
  id: string,
  label: 'addAbove' | 'addBelow' | 'addSubtask' | 'addMilestone',
  placement: 'before' | 'after' | 'child',
  icon: GanttIconName,
  shortcutLabel?: string,
): GanttAction => ({
  id,
  label: ({ labels }) => labels[label],
  icon,
  shortcutLabel,
  visible: canCreate,
  enabled: (context) => placement === 'child' || isPlanOrder(context),
  run: ({ ui, tasks, labels }) => {
    const { id: of } = tasks.at(-1) ?? {}
    const input: GanttTaskInput =
      id === 'addMilestone' ? { type: 'milestone', name: labels.newMilestone } : {}

    return ui.addTask(input, of ? { of, placement } : undefined)
  },
})

const createShift = (
  id: 'moveUp' | 'moveDown',
  direction: 'up' | 'down',
  icon: GanttIconName,
  shortcutLabel: string,
): GanttAction => ({
  id,
  label: ({ labels }) => labels[id],
  icon,
  shortcutLabel,
  visible: (context) =>
    isSingle(context) && canChange('task:move')(context) && isPlanOrder(context),
  enabled: ({ controller, tasks: [task] }) => {
    const { tree } = controller.state.value
    const siblings = tree.children.get(tree.parents.get(task.id) ?? null) ?? []

    return (direction === 'up' ? siblings[0] : siblings.at(-1))?.id !== task.id
  },
  run: ({ controller, tasks }) => controller.shift(tasks[0].id, direction),
})

const TASK_COLORS = ['blue', 'cyan', 'teal', 'green', 'yellow', 'orange', 'red', 'grape', 'gray']

const DEPENDENCY_TYPES: GanttDependencyType[] = ['FS', 'SS', 'FF', 'SF']

const createSort = (direction: 'asc' | 'desc'): GanttAction => ({
  id: direction === 'asc' ? 'sortAscending' : 'sortDescending',
  label: ({ labels }) => (direction === 'asc' ? labels.sortAscending : labels.sortDescending),
  icon: direction === 'asc' ? 'arrowUp' : 'arrowDown',
  visible: ({ column }) => !!column?.sortable,
  checked: ({ controller, column }) =>
    controller.view.sort.some((item) => item.field === column?.id && item.direction === direction),
  run: ({ controller, column }) => {
    controller.view.sort = [{ field: column!.id, direction }]
  },
})

/** Moves a column among those that are pinned like itself. */
const createColumnMove = (id: 'moveColumnLeft' | 'moveColumnRight', step: -1 | 1): GanttAction => {
  const getNeighbors = ({ controller, column }: GanttActionContext) => {
    const columns = controller.visibleColumns.value.filter(
      ({ pinned }) => !!pinned === !!column?.pinned,
    )

    return { columns, index: columns.findIndex((item) => item.id === column?.id) }
  }

  return {
    id,
    label: ({ labels }) => labels[id],
    icon: step === -1 ? 'arrowLeft' : 'arrowRight',
    visible: ({ config }) => config.reorderableColumns,
    enabled: (context) => {
      const { columns, index } = getNeighbors(context)

      return index >= 0 && !!columns[index + step]
    },
    run: (context) => {
      const { columns, index } = getNeighbors(context)

      context.controller.moveColumn(
        context.column!.id,
        columns[step === -1 ? index - 1 : index + 2]?.id ?? null,
      )
    },
  }
}

/** Every built-in action. What is visible follows permissions and state. */
export const BUILT_IN_GANTT_ACTIONS: GanttAction[] = [
  {
    id: 'open',
    label: ({ labels }) => labels.openTask,
    icon: 'pencil',
    shortcutLabel: 'Ctrl+Enter',
    visible: isSingle,
    run: ({ ui, tasks }) => ui.openTask(tasks[0].id),
  },
  {
    id: 'add',
    label: ({ labels }) => labels.addTask,
    icon: 'plus',
    visible: canCreate,
    children: (context) => [
      ...(isPlanOrder(context)
        ? [
            createAdd('addAbove', 'addAbove', 'before', 'arrowUp'),
            createAdd('addBelow', 'addBelow', 'after', 'arrowDown', 'Ins'),
          ]
        : []),
      createAdd('addSubtask', 'addSubtask', 'child', 'indent'),
      ...(isPlanOrder(context)
        ? [createAdd('addMilestone', 'addMilestone', 'after', 'milestone')]
        : []),
    ],
  },
  createAdd('addAbove', 'addAbove', 'before', 'arrowUp'),
  createAdd('addBelow', 'addBelow', 'after', 'arrowDown', 'Ins'),
  createAdd('addSubtask', 'addSubtask', 'child', 'indent'),
  createAdd('addMilestone', 'addMilestone', 'after', 'milestone'),
  {
    id: 'cut',
    label: ({ labels }) => labels.cut,
    icon: 'cut',
    shortcutLabel: 'Ctrl+X',
    visible: canChange('task:move'),
    run: (context) => context.controller.cutTasks(ids(context)),
  },
  {
    id: 'copy',
    label: ({ labels }) => labels.copy,
    icon: 'copy',
    shortcutLabel: 'Ctrl+C',
    run: (context) => context.controller.copyTasks(ids(context)),
  },
  {
    id: 'paste',
    label: ({ labels }) => labels.paste,
    icon: 'paste',
    shortcutLabel: 'Ctrl+V',
    visible: canCreate,
    enabled: ({ controller }) => !!controller.clipboard.value,
    run: ({ controller, tasks }) => controller.pasteTasks(tasks.at(-1)?.id),
  },
  {
    id: 'duplicate',
    label: ({ labels }) => labels.duplicate,
    icon: 'copy',
    shortcutLabel: 'Ctrl+D',
    visible: (context) => context.tasks.length > 0 && canCreate(context),
    run: (context) => context.controller.duplicateTasks(ids(context)),
  },
  {
    id: 'indent',
    label: ({ labels }) => labels.indent,
    icon: 'indent',
    shortcutLabel: 'Alt+Shift+→',
    visible: (context) => canChange('task:move')(context) && isPlanOrder(context),
    enabled: ({ controller, tasks: [first] }) => {
      const { tree } = controller.state.value

      return tree.children.get(tree.parents.get(first.id) ?? null)?.[0]?.id !== first.id
    },
    run: (context) => context.controller.indent(ids(context)),
  },
  {
    id: 'outdent',
    label: ({ labels }) => labels.outdent,
    icon: 'outdent',
    shortcutLabel: 'Alt+Shift+←',
    visible: (context) => canChange('task:move')(context) && isPlanOrder(context),
    enabled: ({ controller, tasks }) =>
      tasks.some(({ id }) => controller.state.value.tree.parents.get(id)),
    run: (context) => context.controller.outdent(ids(context)),
  },
  createShift('moveUp', 'up', 'arrowUp', 'Alt+Shift+↑'),
  createShift('moveDown', 'down', 'arrowDown', 'Alt+Shift+↓'),
  {
    id: 'link',
    label: ({ labels }) => labels.link,
    icon: 'link',
    visible: ({ controller, tasks }) =>
      tasks.length > 1 && !controller.readOnly.value && controller.can('dependency:edit'),
    run: (context) => context.controller.linkTasks(ids(context)),
  },
  {
    id: 'unlink',
    label: ({ labels }) => labels.unlink,
    icon: 'unlink',
    visible: ({ controller, tasks }) =>
      tasks.length > 0 && !controller.readOnly.value && controller.can('dependency:edit'),
    enabled: (context) => {
      const included = new Set(ids(context))

      return context.controller.data.value.dependencies.some(({ from, to }) =>
        included.size === 1
          ? included.has(from) || included.has(to)
          : included.has(from) && included.has(to),
      )
    },
    run: (context) => context.controller.unlinkTasks(ids(context)),
  },
  {
    id: 'merge',
    label: ({ labels }) => labels.merge,
    icon: 'merge',
    visible: (context) =>
      context.tasks.length > 1 &&
      canChange('task:update')(context) &&
      canChange('task:delete')(context) &&
      isLeaf(context) &&
      isScheduled(context),
    run: (context) => context.controller.execute({ type: 'task:merge', ids: ids(context) }),
  },
  {
    id: 'split',
    label: ({ labels }) => labels.split,
    icon: 'split',
    visible: (context) => {
      const { controller, tasks, date } = context
      const scheduled = isSingle(context) ? controller.getScheduled(tasks[0].id) : undefined

      return (
        date !== undefined &&
        !!scheduled?.scheduled &&
        !scheduled.isSummary &&
        !scheduled.isMilestone &&
        !scheduled.isRecurring &&
        date > scheduled.start &&
        date < scheduled.end &&
        canChange('task:schedule')(context)
      )
    },
    run: ({ controller, tasks, date, viewport }) => {
      const time = viewport.isHourScale.value ? Math.round(date! / HOUR) * HOUR : date!

      return controller.splitTask(tasks[0].id, formatDate(time))
    },
  },
  {
    id: 'join',
    label: ({ labels }) => labels.join,
    icon: 'merge',
    visible: (context) =>
      isSingle(context) &&
      (context.tasks[0].segments?.length ?? 0) > 1 &&
      canChange('task:schedule')(context),
    run: ({ controller, tasks }) => controller.execute({ type: 'task:join', id: tasks[0].id }),
  },
  {
    id: 'progress',
    label: ({ labels }) => labels.setProgress,
    icon: 'progress',
    visible: (context) => canChange('task:update')(context) && isLeaf(context),
    children: (context) =>
      [0, 25, 50, 75, 100].map((progress) => ({
        id: `progress:${progress}`,
        label: `${progress}%`,
        checked: ({ controller, tasks }) =>
          tasks.every(({ id }) => controller.getScheduled(id)?.progress === progress),
        run: () => context.controller.updateTasks(ids(context), { progress }),
      })),
  },
  {
    id: 'color',
    label: ({ labels }) => labels.color,
    icon: 'palette',
    visible: canChange('task:update'),
    children: (context) =>
      [null, ...TASK_COLORS].map((color) => ({
        id: `color:${color ?? 'default'}`,
        label: color ? color[0].toUpperCase() + color.slice(1) : context.labels.defaultColor,
        checked: ({ tasks }) => tasks.every((task) => (task.color ?? null) === color),
        run: () => context.controller.updateTasks(ids(context), { color }),
      })),
  },
  {
    id: 'convert',
    label: (context) =>
      isMilestone(context) ? context.labels.convertToTask : context.labels.convertToMilestone,
    icon: 'milestone',
    visible: (context) => canChange('task:schedule')(context) && isLeaf(context),
    run: (context) =>
      context.controller.updateTasks(ids(context), {
        type: isMilestone(context) ? 'task' : 'milestone',
      }),
  },
  {
    id: 'scheduling',
    label: ({ labels, controller, tasks }) =>
      controller.getScheduled(tasks[0]?.id)?.isManual
        ? labels.scheduleAutomatically
        : labels.scheduleManually,
    icon: 'pin',
    visible: canChange('task:schedule'),
    run: (context) =>
      context.controller.updateTasks(ids(context), {
        scheduling: context.controller.getScheduled(context.tasks[0].id)?.isManual
          ? 'auto'
          : 'manual',
      }),
  },
  {
    id: 'inactive',
    label: ({ labels, tasks }) => (tasks[0]?.inactive ? labels.activate : labels.deactivate),
    icon: 'eyeOff',
    visible: canChange('task:schedule'),
    run: (context) =>
      context.controller.updateTasks(ids(context), { inactive: !context.tasks[0].inactive }),
  },
  {
    id: 'scrollTo',
    label: ({ labels }) => labels.scrollToTask,
    icon: 'fit',
    visible: (context) => isSingle(context) && isScheduled(context),
    run: ({ ui, tasks }) => ui.scrollToTask(tasks[0].id),
  },
  {
    id: 'delete',
    label: ({ labels }) => labels.delete,
    icon: 'trash',
    color: 'red',
    shortcutLabel: 'Del',
    visible: canChange('task:delete'),
    run: (context) => context.ui.deleteTasks(ids(context)),
  },
  {
    id: 'selectAll',
    label: ({ labels }) => labels.selectAll,
    icon: 'select',
    visible: ({ config }) => config.selectable,
    run: ({ controller }) => controller.selectAll(),
  },

  createSort('asc'),
  createSort('desc'),
  {
    id: 'clearSort',
    label: ({ labels }) => labels.clearSort,
    icon: 'x',
    visible: ({ controller }) => controller.view.sort.length > 0,
    run: ({ controller }) => {
      controller.view.sort = []
    },
  },
  {
    id: 'groupByColumn',
    label: ({ labels, controller, column }) =>
      controller.view.groupBy === column?.id ? labels.noGrouping : labels.groupByColumn,
    icon: 'group',
    visible: ({ column }) => !!column?.groupable,
    run: ({ controller, column }) => {
      controller.view.groupBy = controller.view.groupBy === column!.id ? null : column!.id
    },
  },
  {
    id: 'pinColumn',
    label: ({ labels, column }) => (column?.pinned ? labels.unpinColumn : labels.pinColumn),
    icon: 'pin',
    visible: ({ column }) => !!column,
    run: ({ controller, column }) => controller.pinColumn(column!.id, !column!.pinned),
  },
  createColumnMove('moveColumnLeft', -1),
  createColumnMove('moveColumnRight', 1),
  {
    id: 'hideColumn',
    label: ({ labels }) => labels.hideColumn,
    icon: 'eyeOff',
    visible: ({ controller }) => controller.visibleColumns.value.length > 1,
    run: ({ controller, column }) => controller.toggleColumn(column!.id, false),
  },

  {
    id: 'dependencyType',
    label: ({ labels }) => labels.columns.type,
    icon: 'link',
    visible: ({ controller, dependency }) =>
      !!dependency && !controller.readOnly.value && controller.can('dependency:edit'),
    children: ({ controller, dependency, labels }) =>
      DEPENDENCY_TYPES.map((type) => ({
        id: `dependencyType:${type}`,
        label: labels.dependencyTypes[type],
        checked: () => (dependency?.type ?? 'FS') === type,
        run: () =>
          controller.execute({
            type: 'dependency:update',
            updates: [{ id: dependency!.id, changes: { type } }],
          }),
      })),
  },
  {
    id: 'dependencyActive',
    label: ({ labels, dependency }) => (dependency?.inactive ? labels.activate : labels.deactivate),
    icon: 'eyeOff',
    visible: ({ controller, dependency }) =>
      !!dependency && !controller.readOnly.value && controller.can('dependency:edit'),
    run: ({ controller, dependency }) =>
      controller.execute({
        type: 'dependency:update',
        updates: [{ id: dependency!.id, changes: { inactive: !dependency!.inactive } }],
      }),
  },
  {
    id: 'deleteDependency',
    label: ({ labels }) => labels.deleteDependency,
    icon: 'trash',
    color: 'red',
    visible: ({ controller, dependency }) =>
      !!dependency && !controller.readOnly.value && controller.can('dependency:edit'),
    run: ({ controller, dependency }) =>
      controller.execute({ type: 'dependency:delete', ids: [dependency!.id] }),
  },

  {
    id: 'addTaskHere',
    label: ({ labels }) => labels.addTask,
    icon: 'plus',
    visible: canCreate,
    run: ({ ui, date, viewport }) => {
      const time = viewport.isHourScale.value
        ? formatDate(Math.round(date! / HOUR) * HOUR)
        : formatDate(date!).slice(0, 10)

      ui.openNewTask({ start: time, duration: 1 })
    },
  },
  {
    id: 'today',
    label: ({ labels }) => labels.goToToday,
    icon: 'calendar',
    enabled: ({ controller }) => controller.now.value !== null,
    run: ({ controller, viewport }) => viewport.scrollToTime(controller.now.value!),
  },
  {
    id: 'zoomIn',
    label: ({ labels }) => labels.zoomIn,
    icon: 'zoomIn',
    run: ({ viewport }) => viewport.zoomIn(),
  },
  {
    id: 'zoomOut',
    label: ({ labels }) => labels.zoomOut,
    icon: 'zoomOut',
    run: ({ viewport }) => viewport.zoomOut(),
  },
  {
    id: 'zoomToFit',
    label: ({ labels }) => labels.zoomToFit,
    icon: 'fit',
    enabled: ({ controller }) => controller.schedule.value.start !== null,
    run: ({ viewport }) => viewport.fit(),
  },
  {
    id: 'fullscreen',
    label: ({ labels, config }) => (config.fullscreen ? labels.exitFullscreen : labels.fullscreen),
    icon: 'fullscreen',
    run: ({ ui }) => ui.toggleFullscreen(),
  },

  {
    id: 'undo',
    label: ({ labels }) => labels.undo,
    icon: 'undo',
    visible: ({ controller }) => !controller.readOnly.value,
    enabled: ({ controller }) => controller.canUndo.value,
    run: ({ controller }) => controller.undo(),
  },
  {
    id: 'redo',
    label: ({ labels }) => labels.redo,
    icon: 'redo',
    visible: ({ controller }) => !controller.readOnly.value,
    enabled: ({ controller }) => controller.canRedo.value,
    run: ({ controller }) => controller.redo(),
  },
  {
    id: 'expandAll',
    label: ({ labels }) => labels.expandAll,
    icon: 'expandAll',
    enabled: ({ controller }) => controller.view.collapsedIds.length > 0,
    run: ({ controller }) => controller.expandAll(),
  },
  {
    id: 'collapseAll',
    label: ({ labels }) => labels.collapseAll,
    icon: 'collapseAll',
    run: ({ controller }) => controller.collapseAll(),
  },
  {
    id: 'refresh',
    label: ({ labels }) => labels.refresh,
    icon: 'refresh',
    // Without a backend there is nothing to load again.
    visible: ({ controller }) => controller.hasBackend.value,
    run: ({ controller }) => controller.load(),
  },
  {
    id: 'export',
    label: ({ labels }) => labels.export,
    icon: 'download',
    visible: ({ controller }) => controller.can('export'),
    children: ({ labels, ui, config }) =>
      config.exportFormats.map((format) => ({
        id: `export:${format}`,
        label: labels.exportFormats[format] ?? format,
        run: () => ui.exportFile(format),
      })),
  },
  {
    id: 'print',
    label: ({ labels }) => labels.print,
    icon: 'print',
    visible: ({ controller }) => controller.can('export'),
    run: ({ ui }) => ui.exportFile('print'),
  },
  {
    id: 'import',
    label: ({ labels }) => labels.import,
    icon: 'upload',
    visible: ({ controller }) => !controller.readOnly.value && controller.can('import'),
    run: ({ ui }) => ui.openImport(),
  },
]

export interface ResolvedGanttAction {
  /** `null` for a divider. */
  action: GanttAction | null
  key: string
  label: string
  enabled: boolean
  checked?: boolean

  /** Items of the submenu. */
  children?: ResolvedGanttAction[]
}

export type GanttMenuResolver = (items: GanttAction[], context: GanttActionContext) => GanttAction[]

/** Picks the actions that apply to a context. Dividers never come first, last or twice in a row. */
export function resolveGanttMenu(
  items: readonly GanttMenuItem[],
  context: GanttActionContext,
  actions: ReadonlyMap<string, GanttAction>,
  resolveMenu?: GanttMenuResolver,
): ResolvedGanttAction[] {
  const resolveAction = (action: GanttAction): ResolvedGanttAction => {
    const children = action.children?.(context).map(resolveAction)

    return {
      action,
      key: action.id,
      label: typeof action.label === 'function' ? action.label(context) : action.label,
      enabled: (action.enabled?.(context) ?? true) && children?.length !== 0,
      checked: action.checked?.(context),
      children,
    }
  }

  const visible = items.flatMap((item): (GanttAction | 'divider')[] => {
    if (item === 'divider') {
      return ['divider']
    }

    const action = typeof item === 'string' ? actions.get(item) : item

    return action && (action.visible?.(context) ?? true) ? [action] : []
  })

  if (resolveMenu) {
    return resolveMenu(
      visible.filter((item) => item !== 'divider'),
      context,
    ).map(resolveAction)
  }

  return visible
    .filter(
      (item, index, list) =>
        item !== 'divider' ||
        (index > 0 &&
          list[index - 1] !== 'divider' &&
          list.slice(index).some((next) => next !== 'divider')),
    )
    .map((item, index) =>
      item === 'divider'
        ? { action: null, key: `divider-${index}`, label: '', enabled: false }
        : resolveAction(item),
    )
}

export const BUILT_IN_GANTT_ACTION_MAP: ReadonlyMap<string, GanttAction> = new Map(
  BUILT_IN_GANTT_ACTIONS.map((action) => [action.id, action]),
)
