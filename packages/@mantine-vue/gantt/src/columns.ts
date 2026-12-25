import type { Component } from 'vue'
import { getVariance } from './core/baseline'
import type { WorkCalendar } from './core/calendar'
import { HOUR, isDate, parseDate, parseDuration, parseEndDate } from './core/date'
import { formatDependency, parseDependencies } from './core/dependencies'
import { toDateTimeInput, toDayInput, toEndDayInput, type GanttFormatters } from './core/format'
import type { GanttFilterType } from './core/query'
import type { GanttState } from './core/operations'
import type { GanttTree } from './core/tree'
import { createGanttId, getFieldValue, isMilestoneType, round, setFieldValue } from './core/utils'
import type { GanttLabels } from './labels'
import type {
  GanttAssignment,
  GanttBaseline,
  GanttConstraintType,
  GanttData,
  GanttDependency,
  GanttOperation,
  GanttResource,
  GanttScheduledTask,
  GanttTask,
  GanttTaskTypeOption,
} from './types'

export type GanttColumnType =
  | 'text'
  | 'number'
  | 'percent'
  | 'currency'
  | 'duration'
  | 'date'
  | 'boolean'
  | 'select'
  | 'multiselect'

export interface GanttOption {
  value: string
  label: string
  color?: string
}

export function getInputError<TData>(
  column: ResolvedGanttColumn<TData>,
  value: GanttInputValue,
  task: GanttTask<TData>,
  labels: GanttLabels,
) {
  if (column.type === 'date' && value && !isDate(value)) return labels.invalidDate
  return (
    column.validate?.(value, task) ||
    (column.id === 'end' && isDate(value) ? labels.endBeforeStart : labels.invalidValue)
  )
}

/** Value of an input: text, number, flag, or the values of a selection. */
export type GanttInputValue = string | number | boolean | string[] | null

/** What columns read their values from. */
export interface GanttColumnContext<TData = any> extends GanttState<TData> {
  labels: GanttLabels
  format: GanttFormatters

  /** Baseline to compare with. */
  baseline: GanttBaseline | undefined
  taskTypes: readonly GanttTaskTypeOption[]
  getScheduled: (taskId: string) => GanttScheduledTask
  getAssignments: (taskId: string) => readonly GanttAssignment[]
  getResource: (id: string) => GanttResource | undefined

  /** Dependencies a task waits for. */
  getPredecessors: (taskId: string) => readonly GanttDependency[]
  getSuccessors: (taskId: string) => readonly GanttDependency[]

  /** Calendar that durations of a task refer to. */
  getCalendar: (taskId: string) => WorkCalendar
}

export type GanttAggregate = 'sum' | 'min' | 'max' | 'average' | ((values: unknown[]) => unknown)

export interface GanttColumn<TData = GanttData> {
  /** Id of a built-in column to change it, or any other for a new one. */
  id: string

  /** Falls back to `labels.columns`. */
  header?: string

  /** Heading above neighboring columns with the same group. */
  group?: string

  /** @default 'text' */
  type?: GanttColumnType

  /** Field of the task, usually a path such as `data.customer`. */
  field?: string

  /** Width in px. */
  width?: number
  minWidth?: number
  align?: 'start' | 'center' | 'end'

  /** Value for sort, filter and export, for columns without a field. */
  getValue?: (task: GanttTask<TData>, context: GanttColumnContext<TData>) => unknown
  format?: (value: any, task: GanttTask<TData>, context: GanttColumnContext<TData>) => string
  options?: GanttOption[] | ((context: GanttColumnContext<TData>) => GanttOption[])

  /** Whether cells can be edited. Columns with a field can by default. */
  editable?: boolean | ((task: GanttTask<TData>, context: GanttColumnContext<TData>) => boolean)

  /** Value of the input, when it differs from the value of the column. */
  getInput?: (task: GanttTask<TData>, context: GanttColumnContext<TData>) => GanttInputValue

  /**
   * Change for a value of the input: fields of the task or any operation. `undefined` stands for a
   * value that is not valid.
   */
  update?: (
    value: GanttInputValue,
    task: GanttTask<TData>,
    context: GanttColumnContext<TData>,
  ) => Partial<GanttTask<TData>> | GanttOperation<TData> | null | undefined

  /** Returns a message when a value is not valid. */
  validate?: (value: GanttInputValue, task: GanttTask<TData>) => string | null | undefined | false

  /** Combines the values below a summary task and in a group. */
  aggregate?: GanttAggregate

  /** Whether dates have a time. */
  withTime?: boolean
  sortable?: boolean
  filterable?: boolean
  groupable?: boolean
  resizable?: boolean

  /** Whether the column is shown until the user changes it. @default true */
  visible?: boolean

  /** Whether the column stays in place while the others scroll. */
  pinned?: boolean

  /**
   * Replaces the input. Receives `modelValue`, `task`, `column` and `label`, and emits
   * `update:modelValue`, `commit` and `cancel`.
   */
  editor?: Component
}

type BuiltInColumn = Omit<GanttColumn<any>, 'id'>

const DATE_WIDTH = 116

const scheduledDate =
  (field: 'start' | 'end' | 'earlyStart' | 'earlyEnd' | 'lateStart' | 'lateEnd') =>
  ({ id }: GanttTask<any>, { getScheduled }: GanttColumnContext) => {
    const scheduled = getScheduled(id)

    return scheduled.scheduled ? scheduled[field] : null
  }

const calculatedDate = (field: 'earlyStart' | 'earlyEnd' | 'lateStart' | 'lateEnd') => ({
  type: 'date' as const,
  width: DATE_WIDTH,
  visible: false,
  getValue: scheduledDate(field),
  ...(field.endsWith('End') ? { format: formatEnd } : {}),
})

const calculatedDuration = (
  getValue: (
    scheduled: GanttScheduledTask,
    task: GanttTask<any>,
    context: GanttColumnContext,
  ) => number | null,
): BuiltInColumn => ({
  type: 'duration',
  width: 100,
  visible: false,
  getValue: (task, context) => {
    const scheduled = context.getScheduled(task.id)

    return scheduled.scheduled ? getValue(scheduled, task, context) : null
  },
})

function formatEnd(value: number | null, _task: GanttTask<any>, { format }: GanttColumnContext) {
  return value === null ? '' : format.endDate(value)
}

const baselineDate = (field: 'start' | 'end'): BuiltInColumn => ({
  type: 'date',
  width: DATE_WIDTH,
  visible: false,
  getValue: ({ id }, { baseline }) => parseDate(baseline?.tasks[id]?.[field]),
  ...(field === 'end' ? { format: formatEnd } : {}),
})

const variance = (
  field: 'start' | 'end' | 'cost',
): Pick<BuiltInColumn, 'getValue' | 'visible' | 'width'> => ({
  width: 120,
  visible: false,
  getValue: ({ id }, { baseline, getScheduled, getCalendar }) =>
    getVariance(getScheduled(id), baseline, getCalendar(id))?.[field] ?? null,
})

const dateField = (field: 'deadline' | 'actualStart' | 'actualEnd'): BuiltInColumn => ({
  type: 'date',
  width: DATE_WIDTH,
  visible: false,
  field,
  update: (value) => ({ [field]: value || null }),
})

const moneyField = (field: 'fixedCost' | 'budget'): BuiltInColumn => ({
  type: 'currency',
  width: 110,
  visible: false,
  field,
  aggregate: 'sum',
})

/** Notation of the dependencies on one side of a task, such as `1.2, 1.4SS+2d`. */
const formatDependencies = (
  dependencies: readonly GanttDependency[],
  side: 'from' | 'to',
  { tree }: GanttColumnContext,
) =>
  dependencies
    .flatMap((dependency) => {
      const key = tree.wbs.get(dependency[side])

      return key ? [formatDependency(dependency, key)] : []
    })
    .join(', ')

function updateDependencies(
  value: GanttInputValue,
  task: GanttTask<any>,
  current: readonly GanttDependency[],
  side: 'from' | 'to',
  { tree }: GanttColumnContext,
): GanttOperation | null | undefined {
  const parsed = parseDependencies(String(value ?? ''))
  const byCode = new Map([...tree.wbs].map(([id, code]) => [code, id]))
  const remaining = new Map(current.map((item) => [item[side], item]))
  const operations: GanttOperation[] = []
  const created: GanttDependency[] = []

  if (!parsed) {
    return undefined
  }

  for (const { key, type, lag, lagUnit, lagElapsed } of parsed) {
    const other = byCode.get(key) ?? (tree.byId.has(key) ? key : undefined)

    if (!other) {
      return undefined
    }

    const existing = remaining.get(other)
    const changes = { type, lag, lagUnit, lagElapsed: lagElapsed || undefined }

    remaining.delete(other)

    if (!existing) {
      created.push({
        id: createGanttId(),
        from: side === 'from' ? other : task.id,
        to: side === 'from' ? task.id : other,
        ...changes,
      })
    } else if (
      (existing.type ?? 'FS') !== type ||
      (existing.lag ?? 0) !== lag ||
      (lag !== 0 &&
        ((existing.lagUnit ?? 'day') !== lagUnit || !!existing.lagElapsed !== lagElapsed))
    ) {
      operations.push({ type: 'dependency:update', updates: [{ id: existing.id, changes }] })
    }
  }

  if (remaining.size > 0) {
    // First, so that turning a dependency around is not taken for a cycle.
    operations.unshift({
      type: 'dependency:delete',
      ids: [...remaining.values()].map(({ id }) => id),
    })
  }

  if (created.length > 0) {
    operations.push({ type: 'dependency:create', dependencies: created })
  }

  return operations.length === 0
    ? null
    : operations.length === 1
      ? operations[0]
      : { type: 'batch', operations }
}

/** Assignments for a list of resources. Those that stay keep their units. */
function createAssignments(
  taskId: string,
  resourceIds: readonly string[],
  current: readonly GanttAssignment[],
): GanttAssignment[] {
  return resourceIds.map(
    (resourceId) =>
      current.find((item) => item.resourceId === resourceId) ?? {
        id: createGanttId(),
        taskId,
        resourceId,
      },
  )
}

const CONSTRAINT_TYPES: GanttConstraintType[] = [
  'asap',
  'alap',
  'snet',
  'snlt',
  'fnet',
  'fnlt',
  'mso',
  'mfo',
]

const sequences = new WeakMap<GanttTree, Map<string, number>>()

/** Number of every task in the whole plan. */
function getSequence(tree: GanttTree) {
  let sequence = sequences.get(tree)

  if (!sequence) {
    sequence = new Map(tree.ordered.map(({ id }, index) => [id, index + 1]))
    sequences.set(tree, sequence)
  }

  return sequence
}

const isLeaf = (task: GanttTask<any>, { getScheduled }: GanttColumnContext) =>
  !getScheduled(task.id).isSummary

const isLeafOrManual = (task: GanttTask<any>, { getScheduled }: GanttColumnContext) => {
  const { isSummary, isManual } = getScheduled(task.id)

  return !isSummary || isManual
}

export const BUILT_IN_COLUMNS: Record<string, BuiltInColumn> = {
  sequence: {
    type: 'number',
    width: 52,
    align: 'end',
    visible: false,
    sortable: false,
    filterable: false,
    getValue: ({ id }, { tree }) => getSequence(tree).get(id),
  },
  wbs: {
    width: 60,
    getValue: ({ id }, { tree }) => tree.wbs.get(id),
    filterable: false,
  },
  name: {
    width: 200,
    minWidth: 120,
    field: 'name',
    validate: (value) => String(value ?? '').trim() === '' && ' ',
  },
  type: {
    type: 'select',
    width: 120,
    visible: false,
    getValue: (task, { getScheduled }) =>
      getScheduled(task.id).isSummary ? 'summary' : (task.type ?? 'task'),
    options: ({ labels, taskTypes }) => [
      { value: 'task', label: labels.taskTypes.task },
      { value: 'milestone', label: labels.taskTypes.milestone },
      { value: 'summary', label: labels.taskTypes.summary },
      ...taskTypes.map(({ id, label, color }) => ({ value: id, label, color })),
    ],
    editable: isLeaf,
    update: (value) => (value && value !== 'summary' ? { type: String(value) } : undefined),
  },
  start: {
    type: 'date',
    width: DATE_WIDTH,
    getValue: scheduledDate('start'),
    editable: true,
    update: (value) => ({ start: (value as string) || null }),
  },
  end: {
    type: 'date',
    width: DATE_WIDTH,
    getValue: scheduledDate('end'),
    format: formatEnd,
    editable: (task, context) =>
      isLeafOrManual(task, context) && !context.getScheduled(task.id).isMilestone,
    update: (value, { id }, { getScheduled }) => {
      const end = parseEndDate(value as string)

      return end === null || (getScheduled(id).scheduled && end <= getScheduled(id).start)
        ? undefined
        : { end: value as string }
    },
  },
  duration: {
    type: 'duration',
    width: 92,
    align: 'end',
    getValue: ({ id }, { getScheduled }) => {
      const scheduled = getScheduled(id)

      return scheduled.scheduled || !scheduled.isSummary ? scheduled.duration : null
    },
    format: (value, task, { format, getCalendar }) =>
      value === null
        ? ''
        : format.duration(value, getCalendar(task.id), task.durationUnit ?? 'day'),
    editable: isLeafOrManual,
    getInput: (task, context) => {
      const unit = task.durationUnit ?? 'day'
      const { duration } = context.getScheduled(task.id)
      const value = round(duration / context.getCalendar(task.id).getUnitLength(unit), 4)

      return `${value}${context.labels.unitSuffixes[unit]}`
    },
    update: (value, task, { labels, taskTypes }) => {
      const parsed = parseLocalizedDuration(String(value ?? ''), task.durationUnit ?? 'day', labels)

      return parsed && parsed.value >= 0
        ? {
            duration: parsed.value,
            durationUnit: parsed.unit,
            ...(parsed.value > 0 && isMilestoneType(task.type, taskTypes) ? { type: 'task' } : {}),
          }
        : undefined
    },
  },
  progress: {
    type: 'percent',
    width: 96,
    align: 'end',
    getValue: ({ id }, { getScheduled }) => getScheduled(id).progress,
    editable: isLeaf,
    update: (value) => ({ progress: Number(value ?? 0) }),
  },
  predecessors: {
    width: 130,
    getValue: ({ id }, context) => formatDependencies(context.getPredecessors(id), 'from', context),
    sortable: false,
    editable: true,
    update: (value, task, context) =>
      updateDependencies(value, task, context.getPredecessors(task.id), 'from', context),
  },
  successors: {
    width: 130,
    visible: false,
    getValue: ({ id }, context) => formatDependencies(context.getSuccessors(id), 'to', context),
    sortable: false,
    editable: true,
    update: (value, task, context) =>
      updateDependencies(value, task, context.getSuccessors(task.id), 'to', context),
  },
  resources: {
    type: 'multiselect',
    width: 170,
    getValue: ({ id }, { getAssignments }) =>
      getAssignments(id).map(({ resourceId }) => resourceId),
    format: (_value, { id }, { getAssignments, getResource }) =>
      getAssignments(id)
        .flatMap(({ resourceId, units = 100, quantity }) => {
          const resource = getResource(resourceId)

          return !resource
            ? []
            : resource.type === 'material' && quantity !== undefined
              ? `${resource.name} [${quantity}${resource.unit ? ` ${resource.unit}` : ''}]`
              : (resource.type ?? 'work') === 'work' && units !== 100
                ? `${resource.name} [${units}%]`
                : resource.name
        })
        .join(', '),
    options: ({ data }) =>
      data.resources.map(({ id, name, color }) => ({ value: id, label: name, color })),
    groupable: true,
    editable: true,
    update: (value, { id }, { getAssignments }) => ({
      type: 'assignment:set',
      taskId: id,
      assignments: createAssignments(id, (value as string[] | null) ?? [], getAssignments(id)),
    }),
  },
  scheduling: {
    type: 'select',
    width: 120,
    visible: false,
    getValue: ({ scheduling = 'auto' }) => scheduling,
    options: ({ labels }) => [
      { value: 'auto', label: labels.schedulingModes.auto },
      { value: 'manual', label: labels.schedulingModes.manual },
    ],
    editable: true,
    update: (value) => (value === 'auto' || value === 'manual' ? { scheduling: value } : undefined),
  },
  constraint: {
    type: 'select',
    width: 170,
    visible: false,
    getValue: ({ constraint }) => constraint?.type ?? 'asap',
    options: ({ labels }) =>
      CONSTRAINT_TYPES.map((value) => ({ value, label: labels.constraints[value] })),
    editable: true,
    update: (value, { id, constraint }, { getScheduled }) => {
      const type = CONSTRAINT_TYPES.find((item) => item === value)
      const { scheduled, start, end } = getScheduled(id)

      if (!type) {
        return undefined
      }

      if (type === 'asap' || type === 'alap') {
        return { constraint: type === 'asap' ? null : { type } }
      }

      const date = scheduled
        ? toDateTimeInput(['fnet', 'fnlt', 'mfo'].includes(type) ? end : start)
        : null

      return { constraint: { type, date: constraint?.date ?? date } }
    },
  },
  constraintDate: {
    type: 'date',
    width: 130,
    visible: false,
    field: 'constraint.date',
    editable: ({ constraint }) => !!constraint && !['asap', 'alap'].includes(constraint.type),
    update: (value, { constraint }) =>
      constraint ? { constraint: { ...constraint, date: (value as string) || null } } : null,
  },
  deadline: dateField('deadline'),
  calendar: {
    type: 'select',
    width: 130,
    visible: false,
    field: 'calendarId',
    options: ({ data }) => data.calendars.map(({ id, name }) => ({ value: id, label: name })),
    update: (value) => ({ calendarId: (value as string) || null }),
  },
  effort: {
    type: 'number',
    width: 90,
    visible: false,
    getValue: ({ id }, { getScheduled }) => round(getScheduled(id).effort / HOUR),
    format: (value, _task, { format }) => format.hours(value * HOUR),
    editable: isLeaf,
    update: (value) =>
      Number(value) >= 0 ? { effort: value === null ? null : Number(value) } : undefined,
  },
  priority: {
    type: 'number',
    width: 86,
    visible: false,
    getValue: ({ priority = 500 }) => priority,
    editable: true,
    update: (value) => ({ priority: value === null ? undefined : Number(value) }),
  },
  cost: {
    type: 'currency',
    width: 110,
    visible: false,
    getValue: ({ id }, { getScheduled }) => getScheduled(id).cost,
  },
  fixedCost: moneyField('fixedCost'),
  actualCost: {
    type: 'currency',
    width: 110,
    visible: false,
    getValue: ({ id }, { getScheduled }) => getScheduled(id).actualCost,
    editable: true,
    update: (value) => ({ actualCost: value === null ? null : Number(value) }),
  },
  budget: moneyField('budget'),
  actualStart: dateField('actualStart'),
  actualEnd: dateField('actualEnd'),
  earlyStart: calculatedDate('earlyStart'),
  earlyEnd: calculatedDate('earlyEnd'),
  lateStart: calculatedDate('lateStart'),
  lateEnd: calculatedDate('lateEnd'),
  totalSlack: calculatedDuration(({ totalSlack }) => totalSlack),
  freeSlack: calculatedDuration(({ freeSlack }) => freeSlack),
  critical: {
    type: 'boolean',
    width: 80,
    visible: false,
    getValue: ({ id }, { getScheduled }) => getScheduled(id).critical,
  },
  baselineStart: baselineDate('start'),
  baselineEnd: baselineDate('end'),
  startVariance: { type: 'duration', ...variance('start') },
  endVariance: { type: 'duration', ...variance('end') },
  costVariance: { type: 'currency', ...variance('cost') },
  project: {
    type: 'select',
    width: 140,
    visible: false,
    getValue: ({ id }, { getScheduled }) => getScheduled(id).projectId,
    options: ({ data }) => data.projects.map(({ id, name }) => ({ value: id, label: name })),
    groupable: true,
    editable: true,
    update: (value) => ({ projectId: (value as string) || null }),
  },
  inactive: { type: 'boolean', width: 80, visible: false, field: 'inactive' },
  note: { width: 200, visible: false, field: 'note' },
  level: {
    type: 'number',
    width: 72,
    visible: false,
    getValue: ({ id }, { tree }) => tree.levels.get(id)! + 1,
  },
}

/** Columns of a chart that does not define any. */
export const DEFAULT_COLUMNS: string[] = Object.keys(BUILT_IN_COLUMNS)

/** Reads a duration with the units of the language in addition to the English ones. */
function parseLocalizedDuration(
  text: string,
  unit: NonNullable<GanttTask['durationUnit']>,
  { unitSuffixes }: GanttLabels,
) {
  const parsed = parseDuration(text, unit)

  if (parsed) {
    return parsed
  }

  const match = Object.entries(unitSuffixes).find(([, suffix]) => text.trim().endsWith(suffix))

  return match
    ? parseDuration(text.trim().slice(0, -match[1].length), match[0] as typeof unit)
    : null
}

/** Column with all defaults filled in. */
export interface ResolvedGanttColumn<TData = any> extends GanttColumn<TData> {
  type: GanttColumnType
  width: number
  minWidth: number
  align: 'start' | 'center' | 'end'
  sortable: boolean
  filterable: boolean
  groupable: boolean
  resizable: boolean
  visible: boolean
  pinned: boolean
}

export function resolveColumn<TData>(
  column: string | GanttColumn<TData>,
): ResolvedGanttColumn<TData> {
  const definition = typeof column === 'string' ? { id: column } : column
  const base = Object.hasOwn(BUILT_IN_COLUMNS, definition.id)
    ? BUILT_IN_COLUMNS[definition.id]
    : undefined
  // Listing a column that is hidden by default is a request to see it.
  const merged = { ...base, visible: true, ...definition } as GanttColumn<TData>
  const type = merged.type ?? 'text'

  // Date-only ends include the whole day. Timed ends show the exact boundary.
  if (merged.withTime && merged.format === formatEnd) {
    delete merged.format
  }

  return {
    ...merged,
    type,
    width: merged.width ?? 130,
    minWidth: merged.minWidth ?? 48,
    align: merged.align ?? (['number', 'currency', 'percent'].includes(type) ? 'end' : 'start'),
    sortable: merged.sortable ?? true,
    filterable: merged.filterable ?? true,
    groupable: merged.groupable ?? ['select', 'multiselect', 'boolean'].includes(type),
    resizable: merged.resizable ?? true,
    visible: merged.visible ?? true,
    pinned: merged.pinned ?? false,
  }
}

/** All built-in columns, most of them hidden, for charts without own columns. */
export const resolveDefaultColumns = (): ResolvedGanttColumn[] =>
  DEFAULT_COLUMNS.map((id) => resolveColumn({ id, visible: BUILT_IN_COLUMNS[id].visible ?? true }))

export const getColumnHeader = (column: GanttColumn<any>, labels: GanttLabels): string =>
  column.header ?? labels.columns[column.id] ?? column.id

export const getColumnOptions = (
  column: GanttColumn<any>,
  context: GanttColumnContext,
): GanttOption[] =>
  typeof column.options === 'function' ? column.options(context) : (column.options ?? [])

export function aggregateValues(values: unknown[], aggregate: GanttAggregate): unknown {
  if (typeof aggregate === 'function') {
    return aggregate(values)
  }

  const numbers = values.filter((value): value is number => typeof value === 'number')

  if (numbers.length === 0) {
    return null
  }

  const sum = numbers.reduce((total, value) => total + value, 0)

  switch (aggregate) {
    case 'sum':
      return sum
    case 'average':
      return sum / numbers.length
    case 'min':
      return numbers.reduce((min, value) => Math.min(min, value))
    default:
      return numbers.reduce((max, value) => Math.max(max, value))
  }
}

/** Value of a cell. Dates and durations are ms. */
export function getColumnValue<TData>(
  column: ResolvedGanttColumn<TData>,
  task: GanttTask<TData>,
  context: GanttColumnContext<TData>,
): unknown {
  const children = column.aggregate ? context.tree.children.get(task.id) : undefined

  if (children) {
    const own = column.field ? getFieldValue(task, column.field) : null

    return typeof own === 'number'
      ? own
      : aggregateValues(
          children.map((child) => getColumnValue(column, child, context)),
          column.aggregate!,
        )
  }

  if (column.getValue) {
    return column.getValue(task, context)
  }

  const value = column.field ? getFieldValue(task, column.field) : undefined

  return column.type === 'date' ? parseDate(value as string) : (value ?? null)
}

/** Text of a value of a column. */
export function formatColumnValue<TData>(
  column: ResolvedGanttColumn<TData>,
  value: unknown,
  task: GanttTask<TData> | null,
  context: GanttColumnContext<TData>,
): string {
  if (column.format && task) {
    return column.format(value, task, context)
  }

  if (value === null || value === undefined || value === '') {
    return ''
  }

  const { format, labels, registry } = context

  switch (column.type) {
    case 'date':
      return column.withTime ? format.dateTime(Number(value)) : format.date(Number(value))
    case 'duration':
      return format.duration(
        Number(value),
        task ? context.getCalendar(task.id) : registry.get(null),
      )
    case 'number':
      return format.number(Number(value))
    case 'percent':
      return format.percent(Number(value))
    case 'currency':
      return format.currency(Number(value))
    case 'boolean':
      return value ? labels.yes : ''
    case 'select':
    case 'multiselect': {
      const options = getColumnOptions(column, context)

      return (Array.isArray(value) ? value : [value])
        .map((item) => options.find((option) => option.value === item)?.label ?? String(item))
        .join(', ')
    }
    default:
      return String(value)
  }
}

export const getCellText = <TData>(
  column: ResolvedGanttColumn<TData>,
  task: GanttTask<TData>,
  context: GanttColumnContext<TData>,
) => formatColumnValue(column, getColumnValue(column, task, context), task, context)

export function isColumnEditable<TData>(
  column: ResolvedGanttColumn<TData>,
  task: GanttTask<TData>,
  context: GanttColumnContext<TData>,
): boolean {
  const { editable, field, aggregate, update } = column

  if (aggregate && context.tree.children.has(task.id)) {
    return false
  }

  return typeof editable === 'function'
    ? editable(task, context)
    : (editable ?? (!!field || !!update))
}

/** Value that the input of a cell starts with. */
export function getInputValue<TData>(
  column: ResolvedGanttColumn<TData>,
  task: GanttTask<TData>,
  context: GanttColumnContext<TData>,
): GanttInputValue {
  if (column.getInput) {
    return column.getInput(task, context)
  }

  const value = getColumnValue(column, task, context)

  if (column.type === 'date') {
    const toInput = column.withTime
      ? toDateTimeInput
      : column.id === 'end'
        ? toEndDayInput
        : toDayInput

    return value == null ? '' : toInput(Number(value))
  }

  return (value ?? (column.type === 'multiselect' ? [] : null)) as GanttInputValue
}

/**
 * Operation for a value of the input of a cell. `null` when there is nothing to do, `undefined` for
 * a value that is not valid.
 */
export function getInputOperation<TData>(
  column: ResolvedGanttColumn<TData>,
  value: GanttInputValue,
  task: GanttTask<TData>,
  context: GanttColumnContext<TData>,
): GanttOperation<TData> | null | undefined {
  if (JSON.stringify(value) === JSON.stringify(getInputValue(column, task, context))) {
    return null
  }

  if (column.type === 'date' && value && !isDate(value)) {
    return undefined
  }

  if (column.validate?.(value, task)) {
    return undefined
  }

  const isNumber = ['number', 'percent', 'currency'].includes(column.type)

  if (isNumber && value !== null && value !== '' && !Number.isFinite(Number(value))) {
    return undefined
  }

  const input = isNumber ? (value === null || value === '' ? null : Number(value)) : value

  if (column.update) {
    const result = column.update(input, task, context)

    if (!result) {
      return result
    }

    return isOperation<TData>(result)
      ? result
      : { type: 'task:update', updates: [{ id: task.id, changes: result }] }
  }

  if (!column.field) {
    return null
  }

  const [name] = column.field.split('.')
  const next = setFieldValue(task as object, column.field, input) as any

  return {
    type: 'task:update',
    updates: [{ id: task.id, changes: { [name]: next[name] } as Partial<GanttTask<TData>> }],
  }
}

const isOperation = <TData>(value: object): value is GanttOperation<TData> =>
  'type' in value && /^\w+:\w+$|^batch$/.test(String((value as { type: unknown }).type))

/** Turns text, for example from a spreadsheet, into a value of the input. */
export function parseInputText(
  column: ResolvedGanttColumn<any>,
  text: string,
  context: GanttColumnContext,
  task?: GanttTask<any>,
): GanttInputValue | undefined {
  const value = text.trim()

  switch (column.type) {
    case 'number':
    case 'percent':
    case 'currency': {
      const number = Number(value.replace(/[%\s,]/g, ''))

      return value === '' ? null : Number.isFinite(number) ? number : undefined
    }
    case 'date': {
      const current = task && getInputValue(column, task, context)

      return value === ''
        ? ''
        : (context.format.dateText.read(value, column.withTime, isDate(current) ? current : null) ??
            undefined)
    }
    case 'boolean':
      return /^(1|x|true|yes)$/i.test(value) || value === context.labels.yes
    case 'select':
    case 'multiselect': {
      const options = getColumnOptions(column, context)
      const parts = (column.type === 'select' ? [value] : value.split(/[;,]/))
        .map((part) => part.replace(/\s*\[.*\]\s*$/, '').trim())
        .filter(Boolean)
      const values = parts.map(
        (part) =>
          options.find(
            (option) => option.value === part || option.label.toLowerCase() === part.toLowerCase(),
          )?.value,
      )

      return values.includes(undefined)
        ? undefined
        : column.type === 'multiselect'
          ? (values as string[])
          : (values[0] ?? null)
    }
    default:
      return value
  }
}

export const getFilterType = (column: ResolvedGanttColumn<any>): GanttFilterType => {
  switch (column.type) {
    case 'number':
    case 'percent':
    case 'currency':
    case 'duration':
      return 'number'
    case 'multiselect':
      return 'select'
    default:
      return column.type
  }
}

/** Value that filters compare. Durations are entered in days. */
export function getFilterValue<TData>(
  column: ResolvedGanttColumn<TData>,
  task: GanttTask<TData>,
  context: GanttColumnContext<TData>,
) {
  const value = getColumnValue(column, task, context)

  if (typeof value !== 'number') {
    return value
  }

  // Midnight at the end of a day still belongs to it.
  return column.format === formatEnd
    ? value - 1
    : column.type === 'duration'
      ? value / context.getCalendar(task.id).getUnitLength('day')
      : value
}
