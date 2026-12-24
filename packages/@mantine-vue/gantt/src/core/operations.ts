import type {
  GanttAssignment,
  GanttConstraint,
  GanttDataset,
  GanttOperation,
  GanttProject,
  GanttRejection,
  GanttSchedule,
  GanttScheduledTask,
  GanttSegment,
  GanttTask,
  GanttTaskPosition,
  GanttTaskTypeOption,
  GanttTimeUnit,
} from '../types'
import { CalendarRegistry, type WorkCalendar } from './calendar'
import { formatDate, HOUR, parseDate, parseEndDate } from './date'
import { resolveEffort } from './effort'
import { calculateSchedule, createsCycle } from './engine'
import { buildTree, getAncestorIds, getSubtreeIds, getTopmostIds, type GanttTree } from './tree'
import { createGanttId, isMilestoneType, round, toIdMap } from './utils'

export interface GanttOperationOptions {
  project?: Partial<GanttProject>

  /** Additional types of tasks, of which some may be milestones. */
  taskTypes?: readonly GanttTaskTypeOption[]

  /**
   * Whether a task with predecessors that is moved gets a constraint for its new date. Without one,
   * it returns to where its predecessors put it.
   *
   * @default true
   */
  constrainMovedTasks?: boolean
}

/** A plan together with everything that is derived from it. */
export interface GanttState<TData = any> {
  data: GanttDataset<TData>
  tree: GanttTree<TData>
  registry: CalendarRegistry
  schedule: GanttSchedule
}

export function createState<TData>(
  data: GanttDataset<TData>,
  options: GanttOperationOptions = {},
  previous?: GanttState<TData>,
): GanttState<TData> {
  const tree = previous?.data.tasks === data.tasks ? previous.tree : buildTree(data.tasks)
  const registry =
    previous?.data.calendars === data.calendars
      ? previous.registry
      : new CalendarRegistry(data.calendars)
  const schedule = calculateSchedule(data, {
    project: options.project,
    taskTypes: options.taskTypes,
    tree,
    registry,
    previous: previous?.schedule,
  })

  return { data, tree, registry, schedule }
}

/** Calendar that decides about the dates of a task. */
export function getTaskCalendar(
  { data, tree, registry, schedule }: GanttState,
  taskId: string,
  project?: Partial<GanttProject>,
): WorkCalendar {
  const task = tree.byId.get(taskId)
  const projectId = schedule.tasks.get(taskId)?.projectId
  const calendarId = registry.has(task?.calendarId)
    ? task.calendarId
    : (data.projects.find(({ id }) => id === projectId)?.calendarId ?? project?.calendarId)

  if (!task || task.ignoreResourceCalendars || tree.children.has(taskId)) {
    return registry.get(calendarId)
  }

  return registry.combine(
    calendarId,
    data.assignments.flatMap((assignment) => {
      const resource =
        assignment.taskId === taskId
          ? data.resources.find(({ id }) => id === assignment.resourceId)
          : undefined

      return resource && (resource.type ?? 'work') === 'work'
        ? [registry.has(resource.calendarId) ? resource.calendarId : (calendarId ?? '')]
        : []
    }),
  )
}

const toUnits = (time: number, calendar: WorkCalendar, unit: GanttTimeUnit = 'day') =>
  round(time / calendar.getUnitLength(unit), 4)

/** Whether dependencies of a task or its summary tasks decide about its start. */
function isLinked({ data, tree }: GanttState, taskId: string) {
  const ids = new Set([taskId, ...getAncestorIds(tree, taskId)])

  return data.dependencies.some(
    ({ from, to, inactive }) => !inactive && ids.has(to) && tree.byId.has(from),
  )
}

function getMoveConstraint(
  state: GanttState,
  task: GanttTask,
  span: { start: number; end: number },
  options: GanttOperationOptions,
): GanttConstraint | null | undefined {
  const { projectId } = state.schedule.tasks.get(task.id)!
  const project = state.data.projects.find(({ id }) => id === projectId) ?? options.project
  const type = task.constraint?.type
  const start = formatDate(span.start)
  const end = formatDate(span.end)

  switch (type) {
    case 'mso':
    case 'snet':
      return { type, date: start }
    case 'mfo':
    case 'fnet':
      return { type, date: end }
    default:
  }

  if (options.constrainMovedTasks === false) {
    return task.constraint
  }

  if (project?.direction === 'backward') {
    return { type: 'fnlt', date: end }
  }

  return isLinked(state, task.id)
    ? { type: 'snet', date: start }
    : type === 'alap'
      ? null
      : task.constraint
}

/** Moves the unlinked tasks of a summary task. Those with predecessors follow them. */
function shiftChildren(
  state: GanttState,
  taskId: string,
  start: number,
  options: GanttOperationOptions,
): Map<string, Partial<GanttTask>> {
  const { data, tree, schedule } = state
  const ids = getSubtreeIds(tree, [taskId])
  const calendar = getTaskCalendar(state, taskId, options.project)
  const from = schedule.tasks.get(taskId)!.start
  const distance = calendar.between(from, start)
  const inside = new Set(
    data.dependencies.flatMap((item) =>
      !item.inactive && ids.has(item.from) && ids.has(item.to) ? [item.to] : [],
    ),
  )
  const result = new Map<string, Partial<GanttTask>>()

  ids.forEach((id) => {
    const scheduled = schedule.tasks.get(id)!

    if (tree.children.has(id) || !scheduled.scheduled || (inside.has(id) && !scheduled.isManual)) {
      return
    }

    const own = getTaskCalendar(state, id, options.project)
    const shifted =
      scheduled.isManual && !own.isWorking(scheduled.start)
        ? scheduled.start + (start - from)
        : own.next(own.add(scheduled.start, distance))

    result.set(id, { start: formatDate(shifted) })
  })

  return result
}

/** Completes the changes of a task, so that its dates, duration and effort fit together. */
function completeChanges(
  state: GanttState,
  task: GanttTask<any>,
  input: Partial<GanttTask<any>>,
  options: GanttOperationOptions,
): Partial<GanttTask<any>> {
  const scheduled = state.schedule.tasks.get(task.id)!
  const changes = { ...input }

  if (scheduled.isSummary && (changes.scheduling ?? task.scheduling) !== 'manual') {
    delete changes.start
    delete changes.end
    delete changes.duration
    delete changes.progress

    return changes
  }

  const calendar = getTaskCalendar(state, task.id, options.project)
  const unit = changes.durationUnit ?? task.durationUnit ?? 'day'
  const has = (name: keyof GanttTask) => changes[name] !== undefined

  if (has('progress')) {
    changes.progress = Math.min(100, Math.max(0, Number(changes.progress) || 0))
  }

  const wasMilestone = isMilestoneType(task.type, options.taskTypes)
  const isMilestone = has('type') ? isMilestoneType(changes.type, options.taskTypes) : wasMilestone

  if (isMilestone && !wasMilestone) {
    return { ...changes, duration: 0, end: undefined, segments: undefined, recurrence: undefined }
  }

  if (!isMilestone && wasMilestone && !task.duration) {
    changes.duration ??= 1
  }

  if (has('segments') && changes.segments) {
    const work = changes.segments.reduce(
      (sum, segment) =>
        sum + calendar.between(parseDate(segment.start) ?? 0, parseEndDate(segment.end) ?? 0),
      0,
    )

    changes.start ??= changes.segments[0]?.start
    changes.duration ??= toUnits(work, calendar, unit)
    changes.end = undefined
  }

  if (has('durationUnit') && !has('duration') && scheduled.duration > 0) {
    changes.duration = toUnits(scheduled.duration, calendar, unit)
  }

  const isMoved = 'start' in changes
  const start = parseDate(changes.start)
  const end = parseEndDate(changes.end)

  if (isMoved && start === null) {
    // Without a start the task is not planned any more.
    return { ...changes, end: null, constraint: null, segments: undefined }
  }

  if (end !== null && !has('duration') && !scheduled.isMilestone) {
    const from = start ?? scheduled.start

    changes.duration = toUnits(Math.max(0, calendar.between(from, end)), calendar, unit)

    if (start === null) {
      changes.start = scheduled.scheduled ? formatDate(scheduled.start) : undefined
    }

    if (changes.duration === 0 && !scheduled.isManual) {
      changes.duration = toUnits(HOUR, calendar, unit)
    }
  } else if (
    start !== null &&
    !has('duration') &&
    task.duration == null &&
    !scheduled.isMilestone
  ) {
    changes.duration = scheduled.scheduled ? toUnits(scheduled.duration, calendar, unit) : 1
  }

  if (scheduled.isManual && end !== null) {
    changes.end = formatDate(end)
  } else if (has('duration') || start !== null) {
    changes.end = undefined
  }

  if (start !== null) {
    changes.levelingDelay = undefined

    if (parseDate(task.actualStart) !== null && !has('actualStart')) {
      changes.actualStart = formatDate(start)
    } else if (!has('constraint') && (changes.scheduling ?? task.scheduling) !== 'manual') {
      const duration = (changes.duration ?? task.duration ?? 0) * calendar.getUnitLength(unit)
      const from = scheduled.isMilestone ? start : calendar.next(start)
      // Moving the end does not move the start.
      const isKept = scheduled.scheduled && from === scheduled.start

      if (!isKept) {
        changes.constraint = getMoveConstraint(
          state,
          task,
          { start: from, end: calendar.add(from, duration) },
          options,
        )
      }
    }
  }

  return changes
}

const getUnitsOf = (assignments: readonly GanttAssignment[], workIds: ReadonlySet<string>) =>
  assignments.reduce(
    (sum, { resourceId, units = 100 }) => sum + (workIds.has(resourceId) ? units : 0),
    0,
  )

/** Keeps duration, effort and assignments of a task in balance. */
function balanceEffort(
  state: GanttState,
  data: GanttDataset<any>,
  taskId: string,
  changed: { duration?: boolean; effort?: boolean; units?: boolean },
): GanttDataset<any> {
  const task = data.tasks.find(({ id }) => id === taskId)
  const before = state.schedule.tasks.get(taskId)
  const mode = task?.effortMode ?? 'fixed-duration'

  if (!task || !before || before.isSummary || before.isMilestone || task.recurrence) {
    return data
  }

  // A calculated effort follows on its own.
  if (mode === 'fixed-duration' && task.effort == null) {
    return data
  }

  const workIds = new Set(
    data.resources.flatMap(({ id, type = 'work' }) => (type === 'work' ? [id] : [])),
  )
  const calendar = getTaskCalendar(state, taskId)
  const unit = calendar.getUnitLength(task.durationUnit ?? 'day') / HOUR
  const old = state.data.assignments.filter((item) => item.taskId === taskId)
  const current = data.assignments.filter((item) => item.taskId === taskId)
  const previous = {
    duration: before.duration / HOUR,
    effort: before.effort / HOUR || before.duration / HOUR,
    units: getUnitsOf(old, workIds),
  }
  const units = getUnitsOf(current, workIds)
  const next = resolveEffort(mode, previous, {
    ...(changed.duration ? { duration: (task.duration ?? 0) * unit } : {}),
    ...(changed.effort && task.effort != null ? { effort: task.effort } : {}),
    ...(changed.units ? { units } : {}),
  })
  const factor = units > 0 && mode === 'fixed-effort' && changed.duration ? next.units / units : 1

  return {
    ...data,
    tasks: data.tasks.map((item) =>
      item.id === taskId
        ? {
            ...item,
            duration: round(next.duration / unit, 4),
            effort: round(next.effort, 4),
            end: undefined,
          }
        : item,
    ),
    assignments:
      factor === 1
        ? data.assignments
        : data.assignments.map((item) =>
            item.taskId === taskId && workIds.has(item.resourceId)
              ? { ...item, units: round((item.units ?? 100) * factor, 2) }
              : item,
          ),
  }
}

const updateById = <T extends { id: string }>(
  items: readonly T[],
  updates: ReadonlyMap<string, Partial<T>>,
): T[] =>
  items.map((item) => {
    const changes = updates.get(item.id)

    return changes ? { ...item, ...changes } : item
  })

function upsert<T extends { id: string }>(items: readonly T[], values: readonly T[]): T[] {
  const updates = toIdMap(values)
  const existing = new Set(items.map(({ id }) => id))

  return [
    ...items.map((item) => updates.get(item.id) ?? item),
    ...values.filter(({ id }) => !existing.has(id)),
  ]
}

const without = <T extends { id: string }>(items: readonly T[], ids: ReadonlySet<string>) =>
  items.filter(({ id }) => !ids.has(id))

function insertTasks<TData>(
  tasks: GanttTask<TData>[],
  added: readonly GanttTask<TData>[],
  { beforeId }: GanttTaskPosition,
) {
  const index = beforeId ? tasks.findIndex(({ id }) => id === beforeId) : -1

  return index === -1
    ? [...tasks, ...added]
    : [...tasks.slice(0, index), ...added, ...tasks.slice(index)]
}

/** Removes a dependency list's duplicates and links of a task to itself. */
function cleanDependencies(dependencies: GanttDataset['dependencies']) {
  const seen = new Set<string>()

  return dependencies.filter(({ from, to }) => {
    const key = JSON.stringify([from, to])

    if (from === to || seen.has(key)) {
      return false
    }

    seen.add(key)

    return true
  })
}

function mergeTasks(
  state: GanttState,
  ids: readonly string[],
  options: GanttOperationOptions,
): GanttDataset<any> {
  const { data, tree, schedule } = state
  const [first, ...others] = ids.flatMap((id) => tree.byId.get(id) ?? [])
  const removed = new Set(others.map(({ id }) => id))
  const all = [first, ...others].flatMap(({ id }) => {
    const scheduled = schedule.tasks.get(id)!

    return scheduled.scheduled ? [scheduled] : []
  })
  const calendar = getTaskCalendar(state, first.id, options.project)
  const work = all.reduce((sum, { duration }) => sum + duration, 0)
  const start = Math.min(...all.map((item) => item.start))
  const end = Math.max(...all.map((item) => item.end))
  const target = (id: string) => (removed.has(id) ? first.id : id)
  const merged: GanttTask = {
    ...first,
    note: [first, ...others].flatMap(({ note }) => note || []).join('\n\n') || first.note,
    fixedCost:
      [first, ...others].reduce((sum, task) => sum + (task.fixedCost ?? 0), 0) || undefined,
    ...(all.length > 0 && !tree.children.has(first.id)
      ? {
          type: isMilestoneType(first.type, options.taskTypes) && end > start ? 'task' : first.type,
          start: formatDate(start),
          end: undefined,
          duration: toUnits(calendar.between(start, end), calendar, first.durationUnit),
          segments: undefined,
          progress:
            work > 0
              ? round(all.reduce((sum, item) => sum + item.duration * item.progress, 0) / work)
              : first.progress,
        }
      : {}),
  }
  const assignments = new Map<string, GanttAssignment>()

  data.assignments.forEach((assignment) => {
    const taskId = target(assignment.taskId)
    const key = JSON.stringify([taskId, assignment.resourceId])

    if (!assignments.has(key)) {
      assignments.set(key, taskId === assignment.taskId ? assignment : { ...assignment, taskId })
    }
  })

  return {
    ...data,
    tasks: without(data.tasks, removed).map((task) =>
      task.id === first.id
        ? merged
        : task.parentId && removed.has(task.parentId)
          ? { ...task, parentId: first.id }
          : task,
    ),
    dependencies: cleanDependencies(
      data.dependencies.map((item) =>
        removed.has(item.from) || removed.has(item.to)
          ? { ...item, from: target(item.from), to: target(item.to) }
          : item,
      ),
    ),
    assignments: [...assignments.values()],
  }
}

/** Splits a task at a date. The later parts move by the gap. */
function splitTask(
  state: GanttState,
  id: string,
  at: number,
  gap: number,
  options: GanttOperationOptions,
): GanttSegment[] | null {
  const scheduled = state.schedule.tasks.get(id)

  if (!scheduled?.scheduled || scheduled.isSummary || scheduled.isRecurring) {
    return null
  }

  const calendar = getTaskCalendar(state, id, options.project)
  const segments = scheduled.segments ?? [scheduled]
  const index = segments.findIndex(
    ({ start, end }) => calendar.between(start, at) > 0 && calendar.between(at, end) > 0,
  )

  if (index === -1) {
    return null
  }

  const { start, end } = segments[index]
  const move = (time: number) => calendar.add(calendar.next(time), gap * HOUR)
  const parts = [
    ...segments.slice(0, index),
    { start, end: calendar.previous(at) },
    { start: calendar.next(move(at)), end: calendar.add(end, gap * HOUR) },
    ...segments.slice(index + 1).map((item) => ({
      start: calendar.next(move(item.start)),
      end: calendar.add(item.end, gap * HOUR),
    })),
  ]

  return parts.map((part) => ({ start: formatDate(part.start), end: formatDate(part.end) }))
}

function reduce<TData>(
  state: GanttState<TData>,
  operation: GanttOperation<TData>,
  options: GanttOperationOptions,
): GanttDataset<TData> {
  const { data, tree } = state

  switch (operation.type) {
    case 'task:create': {
      const { tasks, position } = operation
      const ids = new Set(tasks.map(({ id }) => id))

      return {
        ...data,
        tasks: insertTasks(
          data.tasks,
          tasks.map((task) =>
            task.parentId && ids.has(task.parentId)
              ? task
              : { ...task, parentId: position.parentId ?? null },
          ),
          position,
        ),
      }
    }

    case 'task:update': {
      const updates = new Map<string, Partial<GanttTask<any>>>()

      operation.updates.forEach(({ id, changes }) => {
        const task = tree.byId.get(id)

        if (!task) {
          return
        }

        const start = parseDate(changes.start)
        const scheduled = state.schedule.tasks.get(id)!

        if (start !== null && scheduled.isSummary && !scheduled.isManual && scheduled.scheduled) {
          shiftChildren(state, id, start, options).forEach((value, childId) => {
            const child = tree.byId.get(childId)!

            updates.set(childId, {
              ...updates.get(childId),
              ...completeChanges(state, child, value, options),
            })
          })
        }

        updates.set(id, { ...updates.get(id), ...completeChanges(state, task, changes, options) })
      })

      let next: GanttDataset<any> = {
        ...data,
        tasks: updateById<GanttTask<any>>(data.tasks, updates),
      }

      operation.updates.forEach(({ id }) => {
        const changes = updates.get(id)
        const changed = {
          duration: changes?.duration !== undefined,
          effort: changes?.effort !== undefined,
        }

        if (changed.duration || changed.effort) {
          next = balanceEffort(state, next, id, changed.effort ? { effort: true } : changed)
        }
      })

      return next
    }

    case 'task:move': {
      const ids = getTopmostIds(tree, operation.ids)
      const moved = new Set(ids)
      const { parentId = null } = operation.position

      return {
        ...data,
        tasks: insertTasks(
          without(data.tasks, moved),
          ids.map((id) => {
            const task = tree.byId.get(id)!

            return (task.parentId ?? null) === parentId ? task : { ...task, parentId }
          }),
          operation.position,
        ),
      }
    }

    case 'task:delete': {
      const ids = getSubtreeIds(tree, operation.ids)

      return {
        ...data,
        tasks: without(data.tasks, ids),
        dependencies: data.dependencies.filter(({ from, to }) => !ids.has(from) && !ids.has(to)),
        assignments: data.assignments.filter(({ taskId }) => !ids.has(taskId)),
      }
    }

    case 'task:split': {
      const at = parseDate(operation.at)
      const segments =
        at === null ? null : splitTask(state, operation.id, at, operation.gap, options)

      return segments
        ? {
            ...data,
            tasks: updateById(data.tasks, new Map([[operation.id, { segments, end: undefined }]])),
          }
        : data
    }

    case 'task:join':
      return {
        ...data,
        tasks: updateById(
          data.tasks,
          new Map([[operation.id, { segments: undefined, end: undefined }]]),
        ),
      }

    case 'task:merge':
      return operation.ids.length > 1 ? mergeTasks(state, operation.ids, options) : data

    case 'dependency:create':
      return { ...data, dependencies: [...data.dependencies, ...operation.dependencies] }

    case 'dependency:update':
      return {
        ...data,
        dependencies: updateById(
          data.dependencies,
          new Map(operation.updates.map(({ id, changes }) => [id, changes])),
        ),
      }

    case 'dependency:delete':
      return { ...data, dependencies: without(data.dependencies, new Set(operation.ids)) }

    case 'resource:create':
      return { ...data, resources: [...data.resources, ...operation.resources] }

    case 'resource:update':
      return {
        ...data,
        resources: updateById(
          data.resources,
          new Map(operation.updates.map(({ id, changes }) => [id, changes])),
        ),
      }

    case 'resource:delete': {
      const ids = new Set(operation.ids)

      return {
        ...data,
        resources: without(data.resources, ids),
        assignments: data.assignments.filter(({ resourceId }) => !ids.has(resourceId)),
      }
    }

    case 'assignment:set': {
      const { taskId, assignments } = operation

      return balanceEffort(
        state,
        {
          ...data,
          assignments: [
            ...data.assignments.filter((item) => item.taskId !== taskId),
            ...assignments.map((item) => (item.taskId === taskId ? item : { ...item, taskId })),
          ],
        },
        taskId,
        { units: true },
      )
    }

    case 'calendar:save':
      return { ...data, calendars: upsert(data.calendars, operation.calendars) }
    case 'calendar:delete':
      return { ...data, calendars: without(data.calendars, new Set(operation.ids)) }
    case 'project:save':
      return { ...data, projects: upsert(data.projects, operation.projects) }
    case 'project:delete':
      return { ...data, projects: without(data.projects, new Set(operation.ids)) }
    case 'baseline:create':
      return { ...data, baselines: upsert(data.baselines, [operation.baseline]) }
    case 'baseline:delete':
      return { ...data, baselines: without(data.baselines, new Set(operation.ids)) }

    case 'schedule:level':
      return {
        ...data,
        tasks: updateById(
          data.tasks,
          new Map(
            Object.entries(operation.delays).flatMap(([id, delay]) => {
              const scheduled = state.schedule.tasks.get(id)

              return scheduled?.scheduled
                ? [
                    [
                      id,
                      {
                        levelingDelay: delay ?? undefined,
                        start: formatDate(
                          getTaskCalendar(state, id, options.project).add(
                            scheduled.earlyStart,
                            (delay ?? 0) * HOUR,
                          ),
                        ),
                        end: undefined,
                      },
                    ] as const,
                  ]
                : []
            }),
          ),
        ),
      }

    case 'data:replace':
      return operation.data

    case 'batch':
      return operation.operations.reduce(
        (current, item) => applyOperation(current, item, options),
        state,
      ).data
  }
}

/** Writes the calculated dates back to the tasks that were edited or moved. */
function writeDates<TData>(
  previous: GanttState<TData>,
  data: GanttDataset<TData>,
  options: GanttOperationOptions,
): GanttState<TData> {
  const state = createState(data, options, previous)

  if (data.tasks === previous.data.tasks && state.schedule.tasks === previous.schedule.tasks) {
    return state
  }

  let isChanged = false
  const tasks = data.tasks.map((task) => {
    const scheduled = state.schedule.tasks.get(task.id)!
    const isUntouched =
      previous.tree.byId.get(task.id) === task && previous.schedule.tasks.get(task.id) === scheduled

    if (isUntouched || !scheduled.scheduled) {
      return task
    }

    const next = writeTask(task, scheduled)

    isChanged ||= next !== task

    return next
  })

  if (!isChanged) {
    return state
  }

  const written = { ...data, tasks }

  // The dates are the calculated ones, so the schedule stays as it is.
  return { ...state, data: written, tree: buildTree(tasks) }
}

function writeTask<TData>(task: GanttTask<TData>, scheduled: GanttScheduledTask): GanttTask<TData> {
  const start = formatDate(scheduled.start)
  const end = formatDate(scheduled.end)
  const segments =
    task.segments && !scheduled.isRecurring
      ? scheduled.segments?.map((segment) => ({
          start: formatDate(segment.start),
          end: formatDate(segment.end),
        }))
      : undefined
  const hasSameSegments = JSON.stringify(task.segments ?? null) === JSON.stringify(segments ?? null)

  if (
    parseDate(task.start) === scheduled.start &&
    parseEndDate(task.end) === scheduled.end &&
    hasSameSegments
  ) {
    return task
  }

  const next = { ...task, start, end }

  if (!hasSameSegments) {
    next.segments = segments
  }

  return next
}

/** Applies an operation and schedules the plan again. */
export function applyOperation<TData>(
  state: GanttState<TData>,
  operation: GanttOperation<TData>,
  options: GanttOperationOptions = {},
): GanttState<TData> {
  const data = reduce(state, operation, options)

  return data === state.data ? state : writeDates(state, data, options)
}

const countCycles = ({ conflicts }: GanttSchedule) =>
  conflicts.filter(({ type }) => type === 'cycle').length

/** Why an operation does not make sense for a plan, `null` if it does. */
export function validateOperation(
  state: GanttState,
  operation: GanttOperation<any>,
): GanttRejection | null {
  const { data, tree } = state
  const missing = (ids: readonly string[]): GanttRejection | null => {
    const id = ids.find((item) => !tree.byId.has(item))

    return id === undefined ? null : { code: 'not-found', taskId: id }
  }

  switch (operation.type) {
    case 'task:create': {
      const { parentId } = operation.position

      return parentId ? missing([parentId]) : null
    }

    case 'task:update':
      return missing(operation.updates.map(({ id }) => id))

    case 'task:move': {
      const { parentId } = operation.position

      if (parentId && getSubtreeIds(tree, operation.ids).has(parentId)) {
        return { code: 'invalid-parent', taskId: parentId }
      }

      const rejection = missing([...operation.ids, ...(parentId ? [parentId] : [])])

      if (rejection || !parentId) {
        return rejection
      }

      // Tasks may already be linked to their new summary task, or to what comes before it.
      const next = createState({ ...data, tasks: reduce(state, operation, {}).tasks })

      return countCycles(next.schedule) > countCycles(state.schedule)
        ? { code: 'dependency-cycle', taskId: operation.ids[0] }
        : null
    }

    case 'task:delete':
    case 'task:merge':
      return missing(operation.ids)

    case 'dependency:create': {
      let dependencies = data.dependencies

      for (const dependency of operation.dependencies) {
        const { from, to, type = 'FS' } = dependency
        const rejection = missing([from, to])

        if (rejection) {
          return rejection
        }

        if (from === to) {
          return { code: 'dependency-self', taskId: to }
        }

        if (dependencies.some((item) => item.from === from && item.to === to)) {
          return { code: 'dependency-exists', taskId: to }
        }

        if (tree.children.has(to) && (type === 'FF' || type === 'SF')) {
          return { code: 'dependency-summary', taskId: to }
        }

        if (createsCycle({ dependencies }, tree, from, to)) {
          return { code: 'dependency-cycle', taskId: to }
        }

        dependencies = [...dependencies, dependency]
      }

      return null
    }

    case 'dependency:update': {
      const next = updateById(
        data.dependencies,
        new Map(operation.updates.map(({ id, changes }) => [id, changes])),
      )

      for (const { id } of operation.updates) {
        const dependency = next.find((item) => item.id === id)

        if (!dependency) {
          return { code: 'not-found' }
        }

        const { from, to, type, inactive } = dependency

        if (from === to) {
          return { code: 'dependency-self', taskId: to }
        }

        if (next.some((item) => item.id !== id && item.from === from && item.to === to)) {
          return { code: 'dependency-exists', taskId: to }
        }

        if (tree.children.has(to) && (type === 'FF' || type === 'SF')) {
          return { code: 'dependency-summary', taskId: to }
        }

        if (!inactive && createsCycle({ dependencies: next }, tree, from, to, id)) {
          return { code: 'dependency-cycle', taskId: to }
        }
      }

      return null
    }

    case 'batch': {
      let current = state

      for (const item of operation.operations) {
        const rejection = validateOperation(current, item)

        if (rejection) {
          return rejection
        }

        if (operation.operations.length > 1) {
          current = applyOperation(current, item)
        }
      }

      return null
    }

    default:
      return null
  }
}

/** Fills in the parts of a dataset that were left out. */
export const completeDataset = <TData>(
  data: Partial<GanttDataset<TData>>,
): GanttDataset<TData> => ({
  tasks: data.tasks ?? [],
  dependencies: data.dependencies ?? [],
  resources: data.resources ?? [],
  assignments: data.assignments ?? [],
  calendars: data.calendars ?? [],
  projects: data.projects ?? [],
  baselines: data.baselines ?? [],
})

/** Copies tasks with everything below them, including dependencies and assignments among them. */
export function copyTasks<TData>(
  data: GanttDataset<TData>,
  tree: GanttTree<TData>,
  ids: readonly string[],
  generateId: () => string = createGanttId,
): Pick<GanttDataset<TData>, 'tasks' | 'dependencies' | 'assignments'> {
  const included = getSubtreeIds(tree, ids)
  const nextIds = new Map(
    tree.ordered.flatMap(({ id }) => (included.has(id) ? [[id, generateId()] as const] : [])),
  )

  return {
    tasks: tree.ordered.flatMap((task) =>
      included.has(task.id)
        ? [
            {
              ...task,
              id: nextIds.get(task.id)!,
              parentId: nextIds.get(task.parentId ?? '') ?? null,
            },
          ]
        : [],
    ),
    dependencies: data.dependencies.flatMap((item) =>
      included.has(item.from) && included.has(item.to)
        ? [{ ...item, id: generateId(), from: nextIds.get(item.from)!, to: nextIds.get(item.to)! }]
        : [],
    ),
    assignments: data.assignments.flatMap((item) =>
      included.has(item.taskId)
        ? [{ ...item, id: generateId(), taskId: nextIds.get(item.taskId)! }]
        : [],
    ),
  }
}
