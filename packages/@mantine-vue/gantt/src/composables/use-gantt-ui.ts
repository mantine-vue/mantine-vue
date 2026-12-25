import { computed, nextTick, onBeforeUnmount, ref, shallowRef, type Ref } from 'vue'
import type { GanttUiActions } from '../actions'
import {
  getCellText,
  getInputError,
  getInputOperation,
  getInputValue,
  isColumnEditable,
  parseInputText,
  type GanttInputValue,
  type ResolvedGanttColumn,
} from '../columns'
import { parseCsv } from '../core/io/table'
import type { GanttRow } from '../core/query'
import { getSubtreeIds } from '../core/tree'
import {
  downloadGanttFile,
  exportGantt,
  printGantt,
  type GanttExportFormat,
  type GanttExportOptions,
} from '../export'
import { importGantt } from '../import'
import { getRejectionMessage } from '../labels'
import type { GanttOperation, GanttTask, GanttTaskInput, GanttTaskPosition } from '../types'
import type { GanttController, GanttPlacement } from './use-gantt'
import type { GanttViewport } from './use-gantt-viewport'

export interface GanttNotice {
  status: 'info' | 'success' | 'warning' | 'error'
  message: string

  /** Button of the notice, for example to try again. */
  action?: { label: string; run: () => void }
}

export interface GanttNoticeItem extends GanttNotice {
  id: number
}

export type GanttNewTaskPlace = { of: string; placement: GanttPlacement } | GanttTaskPosition

export type GanttEditorState =
  | { mode: 'edit'; taskId: string }
  | { mode: 'create'; task: GanttTaskInput<any>; place?: GanttNewTaskPlace }

export interface GanttConfirmRequest {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
}

export interface GanttContextMenuState {
  x: number
  y: number
  scope: 'task' | 'column' | 'dependency' | 'timeline'

  /** Tasks, column or dependency the menu belongs to. */
  ids: string[]

  /** Time below the pointer in ms. */
  time?: number

  /** Element that opened the menu. It gets the focus back. */
  trigger?: HTMLElement | null
}

export interface GanttCellPosition {
  /** Key of the row. */
  key: string
  columnId: string
}

export interface GanttTooltipState {
  type: 'task' | 'dependency' | 'indicator'
  id: string

  /** Id of an indicator within its task. */
  item?: string
  x: number
  y: number
}

export interface GanttUiOptions {
  root: Ref<HTMLElement | null>
  viewport: GanttViewport

  /** Columns on the screen. */
  columns: () => ResolvedGanttColumn[]
  layout: () => 'split' | 'grid' | 'timeline'

  /** Shows a column that is scrolled out of the grid. */
  scrollToColumn: (id: string) => void
  confirmDelete: () => boolean
  hasEditor: () => boolean
  inlineEditing: () => boolean
  newTask: () => GanttTaskInput<any> | undefined
  withNotices: () => boolean
  withTooltip: () => boolean
  exportOptions: () => GanttExportOptions
  toggleFullscreen: () => void
  onNotice: (notice: GanttNotice) => void
  onOpenTask: (task: GanttTask<any>) => void
  onExported: (format: GanttExportFormat | 'print') => void
}

/** Stands for the header in the position of a cell. */
export const HEADER_KEY = '__header__'

/** Errors stay until dismissed, so that nobody misses them. */
const NOTICE_DURATION: Record<GanttNotice['status'], number | null> = {
  info: 4000,
  success: 4000,
  warning: 7000,
  error: null,
}

const MAX_NOTICES = 3
const TOOLTIP_DELAY = 250

const findByData = (root: HTMLElement | null, name: string, value: string) =>
  [...(root?.querySelectorAll<HTMLElement>(`[data-${name}]`) ?? [])].find(
    (element) => element.getAttribute(`data-${name}`) === value,
  ) ?? null

/** State of the built-in interface: focus, menus, dialogs, forms and feedback. */
export function useGanttUi(controller: GanttController<any>, options: GanttUiOptions) {
  const { labels } = controller
  const { viewport } = options

  /** Cell that has or had the focus. It is the tab stop of the grid. */
  const activeCell = shallowRef<GanttCellPosition | null>(null)

  const editError = ref<string | null>(null)
  const editing = shallowRef<(GanttCellPosition & { text?: string }) | null>(null)
  const editor = shallowRef<GanttEditorState | null>(null)
  const confirmation = shallowRef<GanttConfirmRequest | null>(null)
  const contextMenu = shallowRef<GanttContextMenuState | null>(null)
  const tooltip = shallowRef<GanttTooltipState | null>(null)
  const notices = shallowRef<GanttNoticeItem[]>([])
  const importInput = shallowRef<HTMLInputElement | null>(null)

  /** Dependency that was clicked. */
  const activeDependencyId = ref<string | null>(null)

  /** Key of the row below the pointer, which is highlighted in grid and timeline. */
  const hoveredKey = ref<string | null>(null)
  const hoveredDependencyId = ref<string | null>(null)
  const hoveredTask = computed(() => {
    const row = hoveredKey.value ? getRow(hoveredKey.value) : undefined
    return row?.type === 'task' ? row.id : null
  })
  const connectedTasks = computed(() => {
    const ids = new Set<string>()
    if (!controller.view.features.dependencies) return ids

    const link = hoveredDependencyId.value && controller.getDependency(hoveredDependencyId.value)
    if (link) {
      ids.add(link.from)
      ids.add(link.to)
    } else if (hoveredTask.value) {
      const context = controller.columnContext.value
      context.getPredecessors(hoveredTask.value).forEach(({ from }) => ids.add(from))
      context.getSuccessors(hoveredTask.value).forEach(({ to }) => ids.add(to))
    }
    return ids
  })

  /** Text of the live region. */
  const message = ref('')
  const timers = new Map<number, ReturnType<typeof setTimeout>>()
  let tooltipTimer: ReturnType<typeof setTimeout> | undefined
  let lastNoticeId = 0

  function announce(text: string) {
    // The same text twice in a row would not be read again.
    message.value = message.value === text ? `${text}\u00a0` : text
  }

  function dismissNotice(id: number) {
    clearTimeout(timers.get(id))
    timers.delete(id)
    notices.value = notices.value.filter((notice) => notice.id !== id)
  }

  function notify(notice: GanttNotice) {
    options.onNotice(notice)

    if (!options.withNotices()) {
      return
    }

    // Repeating what is on the screen already only pushes other notices away.
    const same = notices.value.find((item) => item.message === notice.message)

    if (same) {
      dismissNotice(same.id)
    }

    lastNoticeId += 1

    const id = lastNoticeId
    const duration = NOTICE_DURATION[notice.status]

    notices.value.slice(0, Math.max(0, notices.value.length - MAX_NOTICES + 1)).forEach((item) => {
      dismissNotice(item.id)
    })
    notices.value = [...notices.value, { ...notice, id }]

    if (duration !== null) {
      timers.set(
        id,
        setTimeout(() => dismissNotice(id), duration),
      )
    }
  }

  const unsubscribe = [
    controller.on('reject', ({ rejection }) => {
      notify({ status: 'warning', message: getRejectionMessage(labels.value, rejection) })
    }),
    controller.on('error', ({ operation }) => {
      if (operation) {
        notify({ status: 'error', message: labels.value.saveError })
      } else if (controller.data.value.tasks.length > 0) {
        // An empty chart shows the error in place.
        notify({
          status: 'error',
          message: labels.value.loadError,
          action: { label: labels.value.retry, run: () => void controller.load() },
        })
      }
    }),
  ]

  onBeforeUnmount(() => {
    unsubscribe.forEach((stop) => stop())
    timers.forEach((timer) => clearTimeout(timer))
    timers.clear()
    clearTimeout(tooltipTimer)
  })

  function showTooltip(state: GanttTooltipState) {
    clearTimeout(tooltipTimer)

    if (!options.withTooltip()) {
      return
    }

    // Moving on to another bar shows its tooltip at once.
    tooltipTimer = setTimeout(
      () => {
        tooltip.value = state
      },
      tooltip.value ? 60 : TOOLTIP_DELAY,
    )
  }

  function hideTooltip() {
    clearTimeout(tooltipTimer)

    if (tooltip.value) {
      tooltip.value = null
    }
  }

  /** Cell that the Tab key reaches. */
  const tabStop = computed<GanttCellPosition | null>(() => {
    const columns = options.columns()
    const active = activeCell.value
    const { value: rows } = controller.rows

    if (rows.length === 0 || columns.length === 0) {
      return null
    }

    const index = active ? viewport.rowIndexes.value.get(active.key) : undefined
    const columnId = columns.some(({ id }) => id === active?.columnId)
      ? active!.columnId
      : (columns.find(({ id }) => id === 'name') ?? columns[0]).id

    if (active?.key === HEADER_KEY) {
      return { key: HEADER_KEY, columnId }
    }

    // An element that is not rendered cannot be reached.
    return index !== undefined && index >= viewport.firstRow.value && index < viewport.lastRow.value
      ? { key: active!.key, columnId }
      : { key: rows[Math.min(viewport.firstRow.value, rows.length - 1)].key, columnId }
  })

  const findCell = ({ key, columnId }: GanttCellPosition) =>
    findByData(options.root.value, 'cell', `${key}/${columnId}`)

  const findBar = (id: string) => findByData(options.root.value, 'bar', id)

  /** Scrolls to a cell and focuses it, whether or not it is rendered. */
  async function focusCell(position: GanttCellPosition) {
    const index = viewport.rowIndexes.value.get(position.key)

    if (index === undefined && position.key !== HEADER_KEY) {
      return
    }

    activeCell.value = position

    if (index !== undefined) {
      viewport.scrollToRow(index)
    }

    options.scrollToColumn(position.columnId)
    await nextTick()
    // The view scrolls on its own. The browser would also move the timeline.
    findCell(position)?.focus({ preventScroll: true })
  }

  async function focusBar(id: string) {
    const index = viewport.taskRows.value.get(id)
    const scheduled = controller.getScheduled(id)

    if (index === undefined || !scheduled?.scheduled) {
      return
    }

    viewport.scrollToRow(index)
    viewport.scrollToSpan(scheduled.start, scheduled.end)
    await nextTick()
    await nextTick()
    findBar(id)?.focus({ preventScroll: true })
  }

  const focusRow = (key: string) =>
    options.layout() === 'timeline'
      ? focusBar(key)
      : focusCell({ key, columnId: tabStop.value?.columnId ?? options.columns()[0]?.id })

  /** Scrolls grid and timeline to a task. */
  async function scrollToTask(id: string) {
    controller.reveal(id)
    await nextTick()

    const index = viewport.taskRows.value.get(id)
    const scheduled = controller.getScheduled(id)

    if (index === undefined) {
      return
    }

    viewport.scrollToRow(index)

    if (scheduled?.scheduled) {
      viewport.scrollToSpan(scheduled.start, scheduled.end)
    }

    controller.setSelection([id])
    await focusRow(controller.rows.value[index].key)
  }

  /** Runs a change and gives the focus back when the element that had it is gone. */
  async function keepFocus(run: () => unknown) {
    const previous = activeCell.value
    const index = previous ? viewport.rowIndexes.value.get(previous.key) : undefined

    await run()
    await nextTick()

    const { activeElement, body } = options.root.value?.ownerDocument ?? document
    const isBusy = editor.value || confirmation.value || editing.value

    if (isBusy || index === undefined || (activeElement && activeElement !== body)) {
      return
    }

    const { value: rows } = controller.rows
    const row =
      rows[viewport.rowIndexes.value.get(previous!.key) ?? Math.min(index, rows.length - 1)]

    if (row) {
      await focusCell({ key: row.key, columnId: previous!.columnId })
    }
  }

  const getColumnById = (id: string) => options.columns().find((column) => column.id === id)

  function canEditCell({ key, columnId }: GanttCellPosition) {
    const row = getRow(key)
    const column = getColumnById(columnId)

    return (
      options.inlineEditing() &&
      row?.type === 'task' &&
      !!column &&
      isColumnEditable(column, row.task, controller.columnContext.value) &&
      !controller.readOnly.value &&
      !row.task.readOnly &&
      controller.can('task:update', row.id)
    )
  }

  function getRow(key: string): GanttRow | undefined {
    const index = viewport.rowIndexes.value.get(key)

    return index === undefined ? undefined : controller.rows.value[index]
  }

  function startEditing(position: GanttCellPosition, text?: string) {
    if (!canEditCell(position)) {
      return false
    }

    const column = getColumnById(position.columnId)!
    const row = getRow(position.key)!

    activeCell.value = position
    hideTooltip()

    if (column.type === 'boolean' && !column.editor && row.type === 'task') {
      const context = controller.columnContext.value
      const operation = getInputOperation(
        column,
        !getInputValue(column, row.task, context),
        row.task,
        context,
      )

      if (operation) {
        void controller.execute(operation)
      }

      return true
    }

    editing.value = { ...position, text }

    return true
  }

  /** Closes the input of a cell. Returns `false` when its value is not valid. */
  function commitEdit(
    value: GanttInputValue,
    move: 'stay' | 'leave' | 'next' | 'previous' | 'down' = 'stay',
  ): boolean {
    const position = editing.value
    const row = position ? getRow(position.key) : undefined
    const column = position ? getColumnById(position.columnId) : undefined

    if (!position || row?.type !== 'task' || !column) {
      editing.value = null
      return true
    }

    // The row may be older than the plan while something is being saved.
    const task = controller.getTask(row.id) ?? row.task
    const operation = getInputOperation(column, value, task, controller.columnContext.value)

    if (operation === undefined) {
      editError.value = getInputError(column, value, task, labels.value)
      if (move === 'leave') {
        notify({ status: 'warning', message: editError.value })
      } else {
        announce(editError.value)
      }

      return false
    }

    editing.value = null

    if (operation) {
      void controller.execute(operation).then(({ ok }) => {
        if (ok) {
          announce(labels.value.announceSaved(task.name))
        }
      })
    }

    if (move === 'down') {
      const next = controller.rows.value[viewport.rowIndexes.value.get(position.key)! + 1]

      void focusCell({ key: next?.key ?? position.key, columnId: position.columnId })
    } else if (move === 'next' || move === 'previous') {
      const next = findEditable(position, move === 'next' ? 1 : -1)

      if (next) {
        void focusCell(next).then(() => startEditing(next))
      } else {
        void focusCell(position)
      }
    } else if (move === 'stay') {
      void focusCell(position)
    }

    return true
  }

  function cancelEdit() {
    const position = editing.value

    editing.value = null

    if (position) {
      void focusCell(position)
    }
  }

  /** Next cell that can be edited, continuing in the next row. */
  function findEditable({ key, columnId }: GanttCellPosition, step: -1 | 1) {
    const columns = options.columns()
    const { value: rows } = controller.rows
    let column = columns.findIndex(({ id }) => id === columnId)
    let row = viewport.rowIndexes.value.get(key) ?? -1

    for (let count = 0; count < columns.length * 3 && row >= 0; count += 1) {
      column += step

      if (column < 0 || column >= columns.length) {
        column = step > 0 ? 0 : columns.length - 1
        row += step
      }

      const target = rows[row]

      if (!target) {
        return null
      }

      const position = { key: target.key, columnId: columns[column].id }

      if (canEditCell(position)) {
        return position
      }
    }

    return null
  }

  function openMenu(
    state: Omit<GanttContextMenuState, 'x' | 'y' | 'trigger'>,
    event: Event,
    isButton = false,
  ) {
    const trigger = event.currentTarget as HTMLElement | null

    hideTooltip()

    if (!isButton && event instanceof MouseEvent && (event.clientX !== 0 || event.clientY !== 0)) {
      contextMenu.value = { ...state, x: event.clientX, y: event.clientY, trigger }
      return
    }

    const rect = (trigger ?? (event.target as HTMLElement)).getBoundingClientRect()

    contextMenu.value = { ...state, x: rect.left, y: rect.bottom + 4, trigger }
  }

  /** Tasks an action on one task applies to: the selection when the task is part of it. */
  const getActionIds = (id: string) =>
    controller.selectedIds.value.has(id) ? [...controller.selectedIds.value] : [id]

  const confirm = (request: GanttConfirmRequest) => {
    if (options.confirmDelete()) {
      confirmation.value = request
    } else {
      request.onConfirm()
    }
  }

  /** Adds a task and starts to edit its name. */
  async function addTask(input: GanttTaskInput<any> = {}, place?: GanttNewTaskPlace) {
    const id = controller.generateId()
    const { ok } = await controller.addTask({ ...options.newTask(), ...input, id }, place)

    if (!ok) {
      return
    }

    controller.reveal(id)
    await nextTick()

    const index = viewport.taskRows.value.get(id)

    if (index === undefined) {
      // A search or filter hides it.
      announce(labels.value.announceSaved(controller.getTask(id)?.name ?? ''))
      return
    }

    const { key } = controller.rows.value[index]

    if (options.layout() === 'timeline') {
      actions.openTask(id)
      return
    }

    await focusCell({ key, columnId: 'name' })

    if (!startEditing({ key, columnId: 'name' })) {
      await focusRow(key)
    }
  }

  const actions: GanttUiActions = {
    openTask(id) {
      const task = controller.getTask(id)

      if (!task) {
        return
      }

      options.onOpenTask(task)

      if (options.hasEditor()) {
        editor.value = { mode: 'edit', taskId: id }
      }
    },
    openNewTask(task = {}, place) {
      if (options.hasEditor()) {
        editor.value = { mode: 'create', task: { ...options.newTask(), ...task }, place }
      } else {
        void addTask(task, place)
      }
    },
    addTask,
    startRename(id) {
      const index = viewport.taskRows.value.get(id)

      if (index !== undefined) {
        const { key } = controller.rows.value[index]

        void focusCell({ key, columnId: 'name' }).then(() =>
          startEditing({ key, columnId: 'name' }),
        )
      }
    },
    deleteTasks(ids) {
      const nested = getSubtreeIds(controller.state.value.tree, ids).size - ids.length

      confirm({
        title: labels.value.deleteTitle(ids.length),
        message: labels.value.deleteMessage(ids.length, nested),
        confirmLabel: labels.value.delete,
        onConfirm: () => {
          if (editor.value?.mode === 'edit' && ids.includes(editor.value.taskId)) {
            editor.value = null
          }

          void keepFocus(async () => {
            const { ok } = await controller.deleteTasks(ids)

            if (ok) {
              announce(labels.value.announceDeleted(ids.length + nested))
            }
          })
        },
      })
    },
    scrollToTask: (id) => void scrollToTask(id),
    announce,
    notify,
    openImport() {
      importInput.value?.click()
    },
    exportFile,
    toggleFullscreen: options.toggleFullscreen,
  }

  async function exportFile(format: GanttExportFormat | 'print') {
    const settings: GanttExportOptions = {
      name: controller.project.value.name ?? labels.value.chart,
      rtl: options.viewport.isRtl(),
      ...options.exportOptions(),
    }

    try {
      if (format === 'print') {
        await printGantt(controller, settings)
      } else {
        downloadGanttFile(await exportGantt(controller, format, settings))
      }

      options.onExported(format)
    } catch {
      notify({ status: 'error', message: labels.value.exportError })
    }
  }

  async function importFile(file: File) {
    try {
      const { result, data, problems } = await importGantt(controller, file)

      if (result.ok) {
        activeCell.value = null
        editing.value = null
        editor.value = null
        notify({
          status: problems.length > 0 ? 'warning' : 'success',
          message: labels.value.imported(data.tasks.length, problems.length),
        })
      }
    } catch {
      notify({ status: 'error', message: labels.value.importError })
    }
  }

  /** Text that was written last. Pasting it brings back complete tasks. */
  let copiedText = ''

  /** Text for other applications, with a line per task. */
  function getClipboardText(ids: readonly string[]) {
    const columns = options.columns()
    const context = controller.columnContext.value
    const included = getSubtreeIds(context.tree, ids)

    return context.tree.ordered
      .filter(({ id }) => included.has(id))
      .map((task) =>
        columns
          .map((column) => getCellText(column, task, context).replace(/[\t\r\n]+/g, ' '))
          .join('\t'),
      )
      .join('\n')
  }

  function onCopy(event: ClipboardEvent, isCut: boolean) {
    const active = activeCell.value ? getRow(activeCell.value.key) : undefined
    const ids =
      controller.selectedIds.value.size > 0
        ? [...controller.selectedIds.value]
        : active?.type === 'task'
          ? [active.id]
          : []

    if (ids.length === 0 || !event.clipboardData) {
      return
    }

    copiedText = getClipboardText(ids)
    event.clipboardData.setData('text/plain', copiedText)
    event.preventDefault()

    if (isCut && controller.can('task:move')) {
      controller.cutTasks(ids)
    } else {
      controller.copyTasks(ids)
    }
  }

  async function onPaste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text/plain').replace(/\r\n?/g, '\n') ?? ''
    const position = activeCell.value
    const row = position ? getRow(position.key) : undefined
    const taskId = row?.type === 'task' ? row.id : null

    if (controller.clipboard.value && text === copiedText) {
      event.preventDefault()
      await controller.pasteTasks(taskId)
      return
    }

    if (!text.trim() || !position || !taskId) {
      return
    }

    event.preventDefault()
    await pasteCells(position, parseCsv(text, '\t'))
  }

  /** Fills cells with a table from another application, starting at a cell. */
  async function pasteCells({ key, columnId }: GanttCellPosition, cells: string[][]) {
    const columns = options.columns()
    const firstColumn = columns.findIndex(({ id }) => id === columnId)
    const firstRow = viewport.rowIndexes.value.get(key) ?? 0
    const context = controller.columnContext.value
    const operations: GanttOperation[] = []
    let problems = 0

    cells.forEach((values, rowOffset) => {
      const row = controller.rows.value[firstRow + rowOffset]

      if (row?.type !== 'task') {
        return
      }

      values.forEach((text, columnOffset) => {
        const column = columns[firstColumn + columnOffset]

        if (!column || !canEditCell({ key: row.key, columnId: column.id })) {
          return
        }

        const value = parseInputText(column, text, context, row.task)
        const operation =
          value === undefined ? undefined : getInputOperation(column, value, row.task, context)

        if (operation === undefined) {
          problems += 1
        } else if (operation) {
          operations.push(operation)
        }
      })
    })

    if (operations.length > 0) {
      await controller.execute({ type: 'batch', operations })
    }

    if (problems > 0) {
      notify({ status: 'warning', message: labels.value.rejections.invalid })
    }
  }

  return {
    activeCell,
    tabStop,
    editing,
    editError,
    editor,
    confirmation,
    contextMenu,
    tooltip,
    notices,
    message,
    importInput,
    activeDependencyId,
    hoveredKey,
    hoveredTask,
    hoveredDependencyId,
    connectedTasks,
    actions,
    announce,
    notify,
    dismissNotice,
    showTooltip,
    hideTooltip,
    confirm,
    getRow,
    findBar,
    focusCell,
    focusBar,
    focusRow,
    keepFocus,
    canEditCell,
    startEditing,
    commitEdit,
    cancelEdit,
    openMenu,
    getActionIds,
    importFile,
    onCopy,
    onPaste,
  }
}

export type GanttUi = ReturnType<typeof useGanttUi>
