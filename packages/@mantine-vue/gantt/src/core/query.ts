import type { GanttFilter, GanttFilterOperator, GanttScheduledTask, GanttTask } from '../types'
import { DAY, parseDate } from './date'
import type { GanttTree } from './tree'
import { isSameArray } from './utils'

export type GanttFilterType = 'text' | 'number' | 'date' | 'boolean' | 'select'

/** Operators that make sense for a type of value. */
export const FILTER_OPERATORS: Record<GanttFilterType, GanttFilterOperator[]> = {
  text: ['contains', 'equals', 'not-equals', 'empty', 'not-empty'],
  select: ['equals', 'not-equals', 'empty', 'not-empty'],
  number: ['equals', 'not-equals', 'gt', 'gte', 'lt', 'lte', 'empty', 'not-empty'],
  date: ['equals', 'gte', 'lte', 'empty', 'not-empty'],
  boolean: ['equals'],
}

const normalize = (value: unknown) =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  value === '' ||
  (Array.isArray(value) && value.length === 0)

/** Whether a value passes a filter. Dates are ms and compared by day. */
export function matchesFilter(value: unknown, filter: GanttFilter, type: GanttFilterType): boolean {
  const { operator } = filter

  if (operator === 'empty' || operator === 'not-empty') {
    return isEmpty(value) === (operator === 'empty')
  }

  // A filter that is still being filled in does not hide anything.
  if (isEmpty(filter.value)) {
    return true
  }

  if (Array.isArray(value)) {
    const has = value.some((item) =>
      matchesFilter(
        item,
        { ...filter, operator: operator === 'contains' ? 'contains' : 'equals' },
        type,
      ),
    )

    return operator === 'not-equals' ? !has : has
  }

  if (type === 'number' || type === 'date') {
    if (isEmpty(value)) {
      return operator === 'not-equals'
    }

    const actual = type === 'date' ? Math.floor(Number(value) / DAY) : Number(value)
    const expected =
      type === 'date'
        ? Math.floor((parseDate(String(filter.value)) ?? Number.NaN) / DAY)
        : Number(filter.value)

    if (Number.isNaN(expected)) {
      return true
    }

    switch (operator) {
      case 'gt':
        return actual > expected
      case 'gte':
        return actual >= expected
      case 'lt':
        return actual < expected
      case 'lte':
        return actual <= expected
      case 'not-equals':
        return actual !== expected
      default:
        return actual === expected
    }
  }

  if (type === 'boolean') {
    return !!value === (filter.value === true || filter.value === 'true')
  }

  const actual = normalize(value)
  const expected = normalize(filter.value).trim()

  switch (operator) {
    case 'equals':
      return actual === expected
    case 'not-equals':
      return actual !== expected
    default:
      return actual.includes(expected)
  }
}

/** Returns a predicate that finds every word of a search somewhere in the texts of a task. */
export function createSearch(search: string): ((texts: readonly unknown[]) => boolean) | null {
  const words = normalize(search).split(/\s+/).filter(Boolean)

  return words.length === 0
    ? null
    : (texts) => {
        const text = normalize(texts.filter((item) => !isEmpty(item)).join('\n'))

        return words.every((word) => text.includes(word))
      }
}

/** Compares two values of a column. Empty values come last in both directions. */
export function compareValues(a: unknown, b: unknown, direction: 'asc' | 'desc', locale?: string) {
  if (isEmpty(a) || isEmpty(b)) {
    return Number(isEmpty(a)) - Number(isEmpty(b))
  }

  const result =
    typeof a === 'number' && typeof b === 'number'
      ? a - b
      : typeof a === 'boolean' && typeof b === 'boolean'
        ? Number(a) - Number(b)
        : String(a).localeCompare(String(b), locale, { numeric: true, sensitivity: 'base' })

  return direction === 'asc' ? result : -result
}

export interface GanttTaskRow<TData = any> {
  type: 'task'

  /** Unique in the list. A task may be listed in more than one group. */
  key: string
  id: string
  task: GanttTask<TData>
  scheduled: GanttScheduledTask
  wbs: string
  level: number
  hasChildren: boolean
  expanded: boolean

  /** `false` for summary tasks that are shown because of what is inside. */
  matches: boolean
  position: number
  siblings: number
  parentKey: string | null
}

export interface GanttGroupRow {
  type: 'group'
  key: string
  id: string
  label: string
  color?: string
  count: number

  /** Tasks of the group, also while it is collapsed. */
  taskIds: readonly string[]
  level: number
  hasChildren: true
  expanded: boolean
  position: number
  siblings: number
  parentKey: null
}

export type GanttRow<TData = any> = GanttTaskRow<TData> | GanttGroupRow

export interface GanttGroup {
  id: string
  label: string
  color?: string
}

export interface BuildRowsOptions<TData = any> {
  tree: GanttTree<TData>
  getScheduled: (id: string) => GanttScheduledTask

  /** Whether a row is collapsed, by key. */
  isCollapsed: (key: string) => boolean

  /** Shows matching tasks together with their summary tasks. */
  matches?: ((task: GanttTask<TData>) => boolean) | null
  compare?: ((a: GanttTask<TData>, b: GanttTask<TData>) => number) | null

  /** Lists the tasks in groups instead of the hierarchy. */
  getGroups?: ((task: GanttTask<TData>) => GanttGroup[]) | null

  /** Rows of the last run. Unchanged ones are used again. */
  previous?: ReadonlyMap<string, GanttRow<TData>>
}

const isSameRow = (a: GanttRow, b: GanttRow) => {
  const keys = Object.keys(b) as (keyof GanttRow)[]

  return (
    Object.keys(a).length === keys.length &&
    keys.every((key) => {
      const [first, second] = [a[key], b[key]] as unknown[]

      return Array.isArray(first) && Array.isArray(second)
        ? isSameArray(first, second)
        : first === second
    })
  )
}

/** Visible rows from top to bottom. */
export function buildRows<TData>(options: BuildRowsOptions<TData>): GanttRow<TData>[] {
  const { tree, getScheduled, isCollapsed, matches, compare, getGroups, previous } = options
  const rows: GanttRow<TData>[] = []

  const push = (row: GanttRow<TData>) => {
    const old = previous?.get(row.key)

    rows.push(old && isSameRow(old, row) ? old : row)
  }

  const order = (tasks: readonly GanttTask<TData>[]) => (compare ? [...tasks].sort(compare) : tasks)

  if (getGroups) {
    const groups = new Map<string, GanttGroup & { tasks: GanttTask<TData>[] }>()

    tree.ordered.forEach((task) => {
      if (tree.children.has(task.id) || (matches && !matches(task))) {
        return
      }

      getGroups(task).forEach((group) => {
        const existing = groups.get(group.id)

        if (existing) {
          existing.tasks.push(task)
        } else {
          groups.set(group.id, { ...group, tasks: [task] })
        }
      })
    })

    // Tasks without a value come last.
    const sorted = [...groups.values()].sort((a, b) => Number(a.id === '') - Number(b.id === ''))

    sorted.forEach(({ tasks, id, label, color }, index) => {
      const key = `group:${id}`
      const expanded = !isCollapsed(key)

      push({
        type: 'group',
        key,
        id,
        label,
        ...(color ? { color } : {}),
        count: tasks.length,
        taskIds: tasks.map((task) => task.id),
        level: 0,
        hasChildren: true,
        expanded,
        position: index + 1,
        siblings: sorted.length,
        parentKey: null,
      })

      if (expanded) {
        order(tasks).forEach((task, position) =>
          push({
            type: 'task',
            key: `${key}:${task.id}`,
            id: task.id,
            task,
            scheduled: getScheduled(task.id),
            wbs: tree.wbs.get(task.id)!,
            level: 1,
            hasChildren: false,
            expanded: false,
            matches: true,
            position: position + 1,
            siblings: tasks.length,
            parentKey: key,
          }),
        )
      }
    })

    return rows
  }

  // Summary tasks stay visible for the sake of the tasks inside of them.
  let included: Set<string> | null = null
  const matching = new Set<string>()

  if (matches) {
    included = new Set()

    for (const task of tree.ordered) {
      if (matches(task)) {
        let id: string | null | undefined = task.id

        matching.add(task.id)

        while (id && !included.has(id)) {
          included.add(id)
          id = tree.parents.get(id)
        }
      }
    }
  }

  const getVisible = (parentId: string | null) => {
    const tasks = tree.children.get(parentId) ?? []

    return order(included ? tasks.filter(({ id }) => included.has(id)) : tasks)
  }

  const stack = [{ tasks: getVisible(null), index: 0, level: 0, parentKey: null as string | null }]

  while (stack.length > 0) {
    const frame = stack.at(-1)!
    const task = frame.tasks[frame.index]

    if (!task) {
      stack.pop()
      continue
    }

    frame.index += 1

    const hasLoadedChildren = tree.children.has(task.id)
    const children =
      hasLoadedChildren && (included || !isCollapsed(task.id)) ? getVisible(task.id) : []
    const hasChildren = hasLoadedChildren || !!task.hasChildren
    const expanded = included ? children.length > 0 : hasLoadedChildren && !isCollapsed(task.id)

    push({
      type: 'task',
      key: task.id,
      id: task.id,
      task,
      scheduled: getScheduled(task.id),
      wbs: tree.wbs.get(task.id)!,
      level: frame.level,
      hasChildren,
      expanded,
      matches: !included || matching.has(task.id),
      position: frame.index,
      siblings: frame.tasks.length,
      parentKey: frame.parentKey,
    })

    if (expanded) {
      stack.push({ tasks: children, index: 0, level: frame.level + 1, parentKey: task.id })
    }
  }

  return rows
}
