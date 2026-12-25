<script lang="ts">
import { createVarsResolver, getRadius, getThemeColor } from '@mantine-vue/core'

const defaultProps = {
  density: 'normal',
  headerHeight: 56,
  layout: 'auto',
  compactBreakpoint: 640,
  gridWidth: 420,
  minColumnWidth: 48,
  maxColumnWidth: 800,
  panelHeight: 220,
  infiniteScroll: true,
  firstWeekday: 1,
  selectable: true,
  draggable: true,
  linkable: true,
  inlineEditing: true,
  resizableColumns: true,
  reorderableColumns: true,
  snap: 'auto',
  confirmDelete: true,
  editor: 'drawer',
  withTooltip: true,
  locale: 'en',
  withNotices: true,
} as const

const DENSITY = { compact: 28, normal: 36, comfortable: 44 } as const

const varsResolver = createVarsResolver<any>((theme, { color, radius, density, rowHeight }) => {
  const accent = color ? theme.variantColorResolver({ color, theme, variant: 'light' }) : undefined
  const height = rowHeight ?? DENSITY[density as keyof typeof DENSITY]
  const vars = {
    '--gantt-accent': color ? getThemeColor(color, theme) : undefined,
    '--gantt-accent-light': accent?.background,
    '--gantt-radius': radius !== undefined ? getRadius(radius) : undefined,
    '--gantt-bar-height': `${Math.round(height * 0.6)}px`,
  }

  return { root: vars, portal: vars }
})

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, toRef, useAttrs, useSlots, watch } from 'vue'
import {
  Box,
  useDirection,
  useMantineTheme,
  useProps,
  useStyles,
  VisuallyHidden,
} from '@mantine-vue/core'
import { getHotkeyHandler, useId, useResizeObserver } from '@mantine-vue/hooks'
import {
  BUILT_IN_GANTT_ACTION_MAP,
  DEFAULT_COLUMN_MENU,
  DEFAULT_DEPENDENCY_MENU,
  DEFAULT_GANTT_SHORTCUTS,
  DEFAULT_MORE_MENU,
  DEFAULT_SELECTION_ACTIONS,
  DEFAULT_TASK_MENU,
  DEFAULT_TIMELINE_MENU,
} from '../../actions'
import { useGantt } from '../../composables/use-gantt'
import { useGanttColumns } from '../../composables/use-gantt-columns'
import { useGanttDrag } from '../../composables/use-gantt-drag'
import { useGanttFullscreen } from '../../composables/use-gantt-fullscreen'
import { useGanttUi } from '../../composables/use-gantt-ui'
import { useGanttViewport } from '../../composables/use-gantt-viewport'
import { parseDate } from '../../core/date'
import { clamp, isSameArray, toArray } from '../../core/utils'
import {
  createActionContext,
  provideGanttContext,
  type GanttConfig,
  type GanttContextValue,
} from '../../Gantt.context'
import GanttChart from '../parts/GanttChart.vue'
import GanttContextMenu from '../parts/GanttContextMenu.vue'
import GanttDialogs from '../parts/GanttDialogs.vue'
import GanttNotices from '../parts/GanttNotices.vue'
import GanttScenarioBar from '../parts/GanttScenarioBar.vue'
import GanttSelectionBar from '../parts/GanttSelectionBar.vue'
import GanttTaskEditor from '../parts/GanttTaskEditor.vue'
import GanttToolbar from '../parts/GanttToolbar.vue'
import GanttTooltip from '../parts/GanttTooltip.vue'
import type { GanttEmits, GanttExposed, GanttOwnProps, GanttSlots } from './Gantt.types'
import classes from './Gantt.module.css'

defineOptions({
  name: 'Gantt',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<GanttOwnProps<any>>(), {
  tasks: undefined,
  dependencies: undefined,
  resources: undefined,
  assignments: undefined,
  calendars: undefined,
  projects: undefined,
  baselines: undefined,
  defaultData: undefined,
  controller: undefined,
  project: undefined,
  taskTypes: undefined,
  columns: undefined,
  adapter: undefined,
  autoLoad: undefined,
  serverSide: undefined,
  optimistic: undefined,
  currentUser: undefined,
  readOnly: undefined,
  disabled: undefined,
  permissions: undefined,
  rules: undefined,
  beforeChange: undefined,
  constrainMovedTasks: undefined,
  taskFilter: undefined,
  getSearchText: undefined,
  search: undefined,
  filters: undefined,
  sort: undefined,
  groupBy: undefined,
  dayWidth: undefined,
  selectedIds: undefined,
  fullscreen: undefined,
  defaultView: undefined,
  persistKey: undefined,
  viewStorage: undefined,
  historyLimit: undefined,
  generateId: undefined,
  color: undefined,
  radius: undefined,
  density: undefined,
  rowHeight: undefined,
  headerHeight: undefined,
  layout: undefined,
  compactBreakpoint: undefined,
  gridWidth: undefined,
  minColumnWidth: undefined,
  maxColumnWidth: undefined,
  panelHeight: undefined,
  zoomLevels: undefined,
  startDate: undefined,
  endDate: undefined,
  initialDate: undefined,
  infiniteScroll: undefined,
  firstWeekday: undefined,
  markers: undefined,
  timeRanges: undefined,
  selectable: undefined,
  draggable: undefined,
  linkable: undefined,
  inlineEditing: undefined,
  resizableColumns: undefined,
  reorderableColumns: undefined,
  snap: undefined,
  activation: undefined,
  barClick: undefined,
  barProps: undefined,
  confirmDelete: undefined,
  newTask: undefined,
  editor: undefined,
  editorTabs: undefined,
  editorFields: undefined,
  sections: undefined,
  groupOptions: undefined,
  exportFormats: undefined,
  exportOptions: undefined,
  withTooltip: undefined,
  taskMenu: undefined,
  columnMenu: undefined,
  dependencyMenu: undefined,
  timelineMenu: undefined,
  moreMenu: undefined,
  selectionActions: undefined,
  actions: undefined,
  resolveMenu: undefined,
  shortcuts: undefined,
  icons: undefined,
  labels: undefined,
  locale: undefined,
  currency: undefined,
  dateFormat: undefined,
  timeZone: undefined,
  loading: undefined,
  withNotices: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

const emit = defineEmits<GanttEmits<any>>()
defineSlots<GanttSlots<any>>()

const slots = useSlots()
const attrs = useAttrs()
const theme = useMantineTheme()
const { dir } = useDirection()
const props = useProps('Gantt', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'Gantt',
  props,
  classes,
  get className() {
    return attrs.class
  },
  get style() {
    return attrs.style as any
  },
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

const controller =
  props.controller ??
  useGantt<any>({
    tasks: () => props.tasks,
    dependencies: () => props.dependencies,
    resources: () => props.resources,
    assignments: () => props.assignments,
    calendars: () => props.calendars,
    projects: () => props.projects,
    baselines: () => props.baselines,
    defaultData: props.defaultData,
    onUpdate: (name, value) => emit(`update:${name}` as 'update:tasks', value as any),
    project: () => props.project,
    taskTypes: () => props.taskTypes,
    columns: () => props.columns,
    adapter: () => props.adapter,
    autoLoad: props.autoLoad,
    serverSide: () => props.serverSide,
    optimistic: () => props.optimistic,
    currentUser: () => props.currentUser,
    readOnly: () => props.readOnly || props.disabled,
    permissions: computed(() => props.permissions),
    rules: () => props.rules,
    constrainMovedTasks: () => props.constrainMovedTasks,
    onBeforeChange: (operation) => props.beforeChange?.(operation),
    taskFilter: computed(() => props.taskFilter),
    getSearchText: (task) => props.getSearchText?.(task) ?? [],
    initialView: {
      ...props.defaultView,
      ...(props.search === undefined ? undefined : { search: props.search }),
      ...(props.filters === undefined ? undefined : { filters: props.filters }),
      ...(props.sort === undefined ? undefined : { sort: props.sort }),
      ...(props.groupBy === undefined ? undefined : { groupBy: props.groupBy }),
      ...(props.dayWidth === undefined ? undefined : { dayWidth: props.dayWidth }),
    },
    persistKey: props.persistKey,
    viewStorage: props.viewStorage,
    initialSelection: props.selectedIds,
    historyLimit: props.historyLimit,
    generateId: props.generateId,
    locale: () => props.locale,
    currency: () => props.currency,
    dateFormat: () => props.dateFormat,
    timeZone: () => props.timeZone,
    labels: () => props.labels,
  })

const { labels, view } = controller

const unsubscribe = [
  controller.on('change', (event) => emit('change', event)),
  controller.on('reject', (event) => emit('reject', event)),
  controller.on('error', (event) => emit('error', event)),
  controller.on('load', (event) => emit('load', event)),
  controller.on('activity', (record) => emit('activity', record)),
]

onBeforeUnmount(() => unsubscribe.forEach((stop) => stop()))

function syncProp<T>(source: () => T | undefined, state: { value: T }, notify: (value: T) => void) {
  watch(source, (value) => {
    if (value !== undefined && value !== state.value) {
      state.value = value
    }
  })
  watch(
    () => state.value,
    (value) => {
      if (source() !== value) {
        notify(value)
      }
    },
  )
}

syncProp(
  () => props.search,
  toRef(view, 'search'),
  (value) => emit('update:search', value),
)
syncProp(
  () => props.filters,
  toRef(view, 'filters'),
  (value) => emit('update:filters', value),
)
syncProp(
  () => props.sort,
  toRef(view, 'sort'),
  (value) => emit('update:sort', value),
)
syncProp(
  () => props.groupBy,
  toRef(view, 'groupBy'),
  (value) => emit('update:groupBy', value),
)
syncProp(
  () => props.dayWidth,
  toRef(view, 'dayWidth'),
  (value) => emit('update:dayWidth', value),
)
watch(
  () => props.selectedIds,
  (ids) => {
    if (ids) {
      controller.setSelection(ids)
    }
  },
)
watch(controller.selectedIds, (ids) => {
  if (!props.selectedIds || !isSameArray(props.selectedIds, [...ids])) {
    emit('update:selectedIds', [...ids])
  }
})

const fullscreen = useGanttFullscreen(props.fullscreen)

syncProp(
  () => props.fullscreen,
  fullscreen,
  (value) => emit('update:fullscreen', value),
)

const toggleFullscreen = () => {
  fullscreen.value = !fullscreen.value
}

const { ref: root, rect } = useResizeObserver<HTMLElement>()
// The content box leaves out the scrollbars.
const { ref: viewportElement, rect: viewportRect } = useResizeObserver<HTMLElement>({
  box: 'content-box',
})

const setRootElement = (node: unknown) => {
  root.value = ((node as any)?.$el ?? node) as HTMLElement | null
}

/** A width of `0` means nothing was measured yet. The desktop layout is the safer assumption. */
const compact = computed(() => {
  if (props.layout !== 'auto') {
    return props.layout === 'compact'
  }

  return rect.value.width > 0 && rect.value.width < props.compactBreakpoint!
})

const isRtl = () => dir.value === 'rtl'
const size = computed(() => ({
  width: viewportRect.value.width,
  height: viewportRect.value.height,
}))
const rowHeight = computed(() => props.rowHeight ?? DENSITY[props.density!])
const chartLayout = computed(() => view.layout)

/** Width of the handle and the check box. */
const controlWidth = computed(() =>
  props.sections?.rowControls !== false && !compact.value
    ? (props.draggable ? 16 : 6) + (props.selectable ? 24 : 0)
    : 0,
)

const gridWidth = computed(() => {
  const width = size.value.width || 1200

  if (chartLayout.value !== 'split') {
    return chartLayout.value === 'grid' ? width : 0
  }

  return compact.value
    ? Math.round(Math.min(width * 0.45, 180))
    : Math.round(clamp(view.gridWidth ?? props.gridWidth!, 0, Math.max(120, width * 0.8)))
})

const columns = computed(() => {
  const visible = controller.visibleColumns.value

  // Next to a timeline, a small screen only has room for the names.
  if (compact.value && chartLayout.value === 'split') {
    const name = visible.find(({ id }) => id === 'name') ?? visible[0]
    return name ? [{ ...name, width: gridWidth.value }] : []
  }

  return visible
})

const viewport = useGanttViewport(controller, {
  element: viewportElement,
  size,
  rowHeight: () => rowHeight.value,
  headerHeight: () => props.headerHeight!,
  gridWidth: () => gridWidth.value,
  zoomLevels: () => props.zoomLevels,
  startDate: () => props.startDate,
  endDate: () => props.endDate,
  initialDate: () => props.initialDate,
  infiniteScroll: () => props.infiniteScroll!,
  firstWeekday: () => props.firstWeekday!,
  isRtl,
})

const gridColumns = useGanttColumns(controller, {
  columns,
  gridWidth,
  controlWidth: () => controlWidth.value,
  minWidth: () => props.minColumnWidth!,
  maxWidth: () => props.maxColumnWidth!,
  isRtl,
})

const exportOptions = computed(() => ({
  zoomLevels: props.zoomLevels,
  // Files have no theme. They get the color of the light color scheme.
  getColor: (color: string) =>
    theme.value.colors[color]?.[6] ?? (color.startsWith('#') ? color : undefined),
  ...props.exportOptions,
}))

const ui = useGanttUi(controller, {
  root,
  viewport,
  columns: () => columns.value,
  layout: () => chartLayout.value,
  scrollToColumn: gridColumns.scrollToColumn,
  confirmDelete: () => props.confirmDelete!,
  hasEditor: () => props.editor !== 'none',
  inlineEditing: () => props.inlineEditing!,
  newTask: () => props.newTask,
  withNotices: () => props.withNotices!,
  withTooltip: () => props.withTooltip!,
  exportOptions: () => exportOptions.value,
  toggleFullscreen,
  onNotice: (notice) => emit('notice', notice),
  onOpenTask: (task) => emit('taskOpen', task),
  onExported: (format) => emit('exported', format),
})

const drag = useGanttDrag(controller, viewport, {
  enabled: () => props.draggable! && !props.disabled,
  activation: () => props.activation,
  snap: () => props.snap!,
  rowHeight: () => rowHeight.value,
  isRtl,
  canMoveRows: () => view.sort.length === 0 && !view.groupBy,
  onEnd: ({ mode, ids, taskId }, result) => {
    const scheduled = controller.getScheduled(taskId)

    if (result?.ok && scheduled?.scheduled && mode !== 'row' && mode !== 'link') {
      ui.announce(
        labels.value.announceMoved(
          controller.getTask(taskId)?.name ?? '',
          controller.columnContext.value.format.range(scheduled.start, scheduled.end),
        ),
      )
    }

    emit('dragEnd', { mode, taskIds: [...ids], dropped: !!result?.ok })
  },
})

watch([() => view.search, () => view.filters], () => {
  void nextTick(() => ui.announce(labels.value.announceRows(controller.rows.value.length)))
})

const DEFAULT_EDITOR_TABS: NonNullable<GanttOwnProps['editorTabs']> = [
  'general',
  'dependencies',
  'resources',
  'advanced',
  'notes',
]

const DEFAULT_EXPORT_FORMATS: NonNullable<GanttOwnProps['exportFormats']> = [
  'xlsx',
  'csv',
  'pdf',
  'png',
  'svg',
  'xml',
  'ics',
  'json',
]

const config = computed<GanttConfig>(() => ({
  sections: {
    toolbar: true,
    addTask: true,
    search: true,
    filters: true,
    groupBy: true,
    columns: true,
    view: true,
    zoom: true,
    history: true,
    conflicts: true,
    plan: true,
    fullscreen: true,
    more: true,
    selectionBar: true,
    scenarioBar: true,
    addRow: true,
    rowControls: true,
    columnMenus: true,
    ...props.sections,
  },
  rowHeight: rowHeight.value,
  headerHeight: props.headerHeight!,
  firstWeekday: props.firstWeekday!,
  loading: !!props.loading,
  fullscreen: fullscreen.value,
  selectable: props.selectable!,
  editable: !props.disabled,
  inlineEditing: props.inlineEditing!,
  draggable: props.draggable! && !controller.readOnly.value,
  linkable:
    props.linkable! &&
    props.draggable! &&
    !controller.readOnly.value &&
    controller.can('dependency:edit'),
  resizableColumns: props.resizableColumns!,
  reorderableColumns: props.reorderableColumns!,
  withTooltip: props.withTooltip!,
  editor: props.editor!,
  editorTabs: props.editorTabs ?? DEFAULT_EDITOR_TABS,
  editorFields: props.editorFields ?? [],
  panelHeight: props.panelHeight!,
  markers: props.markers ?? [],
  timeRanges: props.timeRanges ?? [],
  groupOptions:
    props.groupOptions ??
    controller.columns.value.filter(({ groupable }) => groupable).map(({ id }) => id),
  exportFormats: props.exportFormats ?? DEFAULT_EXPORT_FORMATS,
  exportOptions: exportOptions.value,
  taskMenu: props.taskMenu ?? DEFAULT_TASK_MENU,
  columnMenu: props.columnMenu ?? DEFAULT_COLUMN_MENU,
  dependencyMenu: props.dependencyMenu ?? DEFAULT_DEPENDENCY_MENU,
  timelineMenu: props.timelineMenu ?? DEFAULT_TIMELINE_MENU,
  moreMenu: props.moreMenu ?? DEFAULT_MORE_MENU,
  selectionActions: props.selectionActions ?? DEFAULT_SELECTION_ACTIONS,
  actions: new Map([
    ...BUILT_IN_GANTT_ACTION_MAP,
    ...(props.actions ?? []).map((action) => [action.id, action] as const),
  ]),
  resolveMenu: props.resolveMenu,
  icons: props.icons ?? {},
  barProps: props.barProps,
}))

/** Parts that exist once per row. Their styles are the same for every one. */
const ROW_SELECTORS = [
  'row',
  'rowControls',
  'rowHandle',
  'rowCheckbox',
  'rowIcon',
  'rowWarning',
  'pinnedCells',
  'cells',
  'cellTrack',
  'cell',
  'cellText',
  'treeCell',
  'toggle',
  'toggleSpace',
  'dot',
  'count',
  'presence',
  'progress',
  'progressBar',
  'timelineRow',
  'bar',
  'barTrack',
  'barProgress',
  'barLabel',
  'barHandle',
  'progressHandle',
  'connector',
  'segment',
  'diamond',
  'outerLabel',
  'baseline',
  'slack',
  'deadline',
  'constraint',
  'indicator',
  'rollup',
  'ghost',
  'offscreen',
  'link',
] as const

const FOCUSABLE = new Set<string>(['bar', 'cell'])

const styles = computed(() =>
  Object.fromEntries(
    ROW_SELECTORS.map((selector) => [
      selector,
      getStyles(selector, { focusable: FOCUSABLE.has(selector) }),
    ]),
  ),
)

function onTaskClick(task: { id: string }, event: MouseEvent) {
  emit('taskClick', task as any, event)

  const behavior = props.barClick ?? (compact.value ? 'open' : 'select')

  if (event.defaultPrevented || behavior === 'none') {
    return
  }

  const isModified = event.shiftKey || event.ctrlKey || event.metaKey

  if (behavior === 'open' && !isModified) {
    ui.actions.openTask(task.id)
  } else if (props.selectable) {
    controller.select(task.id, event.shiftKey ? 'range' : isModified ? 'toggle' : 'replace')
  }
}

const instructionsId = `${useId().value}-instructions`

const context: GanttContextValue = {
  controller,
  labels,
  config,
  ui,
  viewport,
  drag,
  gridColumns,
  columns,
  gridWidth,
  layout: chartLayout,
  getStyles,
  styles,
  compact,
  isRtl,
  // The filled shade of gray cannot be told from a dark background.
  getColor: (color) =>
    color === 'gray'
      ? 'var(--gantt-neutral)'
      : color
        ? getThemeColor(color, theme.value)
        : undefined,
  onTaskClick,
  instructionsId,
  slots: slots as GanttContextValue['slots'],
}

provideGanttContext(context)

const isTextField = (target: EventTarget | null) =>
  !!(target as HTMLElement | null)?.closest?.(
    'input:not([type="checkbox"]), textarea, select, [contenteditable="true"]',
  )

function getEventTask(target: EventTarget | null) {
  const element = target as HTMLElement
  const barId = element.closest<HTMLElement>('[data-bar]')?.dataset.bar
  const key = element.closest<HTMLElement>('[data-row]')?.dataset.row
  const row = key === undefined ? undefined : ui.getRow(key)

  return barId ?? (row?.type === 'task' ? row.id : undefined)
}

const onHotkey = computed(() => {
  if (props.shortcuts === false) {
    return () => {}
  }

  const run = (id: string) => (event: KeyboardEvent) => {
    const action = config.value.actions.get(id)
    const element = event.target as HTMLElement
    const taskId = getEventTask(element)

    // Outside of the chart, these keys belong to the page.
    if (id === 'selectAll' && (!props.selectable || !viewportElement.value?.contains(element))) {
      return
    }

    const actionContext = createActionContext(context, 'task', {
      tasks: (taskId ? ui.getActionIds(taskId) : []).flatMap(
        (item) => controller.getTask(item) ?? [],
      ),
    })

    if (
      action &&
      (action.visible?.(actionContext) ?? true) &&
      (action.enabled?.(actionContext) ?? true)
    ) {
      event.preventDefault()
      void ui.keepFocus(() => action.run?.(actionContext))
    }
  }

  return getHotkeyHandler(
    Object.entries({ ...DEFAULT_GANTT_SHORTCUTS, ...props.shortcuts }).flatMap(([id, hotkeys]) =>
      toArray(hotkeys).map(
        (hotkey) =>
          [hotkey, run(id), { preventDefault: false }] as [
            string,
            (event: KeyboardEvent) => void,
            { preventDefault: boolean },
          ],
      ),
    ),
  )
})

function onKeydown(event: KeyboardEvent) {
  // Typing in a field belongs to the field, including `Delete` and undo.
  if (!event.defaultPrevented && !isTextField(event.target)) {
    onHotkey.value(event)

    if (event.key === 'Escape' && fullscreen.value && !event.defaultPrevented) {
      event.preventDefault()
      toggleFullscreen()
    }
  }
}

/** Whether a clipboard event is about tasks rather than a text on the page. */
const isChartEvent = (event: ClipboardEvent) =>
  !isTextField(event.target) &&
  getEventTask(event.target) !== undefined &&
  window.getSelection()?.type !== 'Range'

function onCopy(event: ClipboardEvent) {
  if (isChartEvent(event)) {
    ui.onCopy(event, event.type === 'cut')
  }
}

function onPaste(event: ClipboardEvent) {
  if (isChartEvent(event)) {
    void ui.onPaste(event)
  }
}

const setImportInput = (element: unknown) => {
  ui.importInput.value = element as HTMLInputElement | null
}

function onImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  // The same file can be chosen again.
  input.value = ''

  if (file) {
    void ui.importFile(file)
  }
}

const rootAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})

const exposed: GanttExposed<any> = {
  controller,
  openTask: ui.actions.openTask,
  openNewTask: ui.actions.openNewTask,
  scrollToTask: ui.actions.scrollToTask,
  scrollToDate(date) {
    const time = parseDate(date)

    if (time !== null) {
      viewport.scrollToTime(time)
    }
  },
  zoomToFit: viewport.fit,
  exportFile: ui.actions.exportFile,
  toggleFullscreen,
}

defineExpose(exposed)
</script>

<template>
  <Box
    v-bind="{ ...rootAttrs, ...getStyles('root') }"
    :ref="setRootElement"
    role="region"
    :aria-label="(rootAttrs['aria-label'] as string | undefined) ?? labels.chart"
    :aria-disabled="props.disabled || undefined"
    :inert="props.disabled || undefined"
    :mod="{
      compact,
      fullscreen,
      disabled: props.disabled,
      'read-only': controller.readOnly.value,
      selecting: controller.selectedIds.value.size > 1,
      dragging: !!drag.state.value,
    }"
    @keydown="onKeydown"
    @copy="onCopy"
    @cut="onCopy"
    @paste="onPaste"
  >
    <slot :controller="controller" :compact="compact">
      <GanttToolbar v-if="config.sections.toolbar" />
      <GanttScenarioBar v-if="config.sections.scenarioBar" />
      <GanttChart />
      <GanttSelectionBar v-if="config.sections.selectionBar && config.selectable" />
    </slot>

    <GanttNotices />
    <GanttTooltip />
    <GanttContextMenu />
    <GanttTaskEditor v-if="config.editor !== 'none'" />
    <GanttDialogs />

    <VisuallyHidden :id="instructionsId">{{ labels.instructions }}</VisuallyHidden>
    <VisuallyHidden role="status" aria-live="polite">{{ ui.message.value }}</VisuallyHidden>
    <input
      v-if="!controller.readOnly.value && controller.can('import')"
      :ref="setImportInput"
      type="file"
      accept=".json,.csv,.tsv,.txt,.xlsx,.xml"
      hidden
      @change="onImport"
    />
  </Box>
</template>
