import type { GanttDataset, GanttProject, GanttTask, GanttTaskTypeOption } from '../types'
import { CalendarRegistry } from './calendar'
import { formatDate, HOUR, parseDate } from './date'
import { calculateSchedule, type GanttScheduleOptions } from './engine'
import { getAssignmentUnits, getCapacity, isWorkResource } from './resources'
import { groupBy, round, toIdMap } from './utils'

export interface GanttLevelingOptions {
  project?: Partial<GanttProject>
  registry?: CalendarRegistry

  /** Additional types of tasks, of which some may be milestones. */
  taskTypes?: readonly GanttTaskTypeOption[]

  /** Resources to level, all by default. */
  resourceIds?: readonly string[]

  /** Whether tasks move only as far as they do not delay the project. @default false */
  withinSlack?: boolean
}

/** Priority from which a task is never moved. */
export const FIXED_PRIORITY = 1000

const DEFAULT_PRIORITY = 500

/** Moves tasks back to where they were before they were leveled. */
function removeDelays(data: GanttDataset<any>, options: GanttScheduleOptions) {
  if (!data.tasks.some(({ levelingDelay }) => levelingDelay)) {
    return data
  }

  const { tasks } = calculateSchedule(data, options)

  return {
    ...data,
    tasks: data.tasks.map((task) =>
      task.levelingDelay
        ? { ...task, start: formatDate(tasks.get(task.id)!.earlyStart), levelingDelay: null }
        : task,
    ),
  }
}

interface Reservation {
  start: number
  end: number
  units: number
}

/**
 * Resolves overallocations by delaying tasks.
 *
 * Tasks are placed one after the other: predecessors first, then by priority, start and slack. Each
 * takes the first time at which all of its resources are free, including gaps between tasks that
 * were placed before. Returns the delay of every task in working hours, `null` to remove one.
 */
export function levelResources(
  data: GanttDataset<any>,
  options: GanttLevelingOptions = {},
): Record<string, number | null> {
  const registry = options.registry ?? new CalendarRegistry(data.calendars)
  const engineOptions = { project: options.project, taskTypes: options.taskTypes, registry }
  const plain = removeDelays(data, engineOptions)
  const base = calculateSchedule(plain, engineOptions)
  const projects = toIdMap(data.projects)
  const resources = toIdMap(data.resources)
  const included = options.resourceIds && new Set(options.resourceIds)
  const assignments = groupBy(
    data.assignments.filter(
      ({ resourceId }) =>
        isWorkResource(resources.get(resourceId)) && (included?.has(resourceId) ?? true),
    ),
    ({ taskId }) => taskId,
  )
  const reservations = new Map<string, Reservation[]>()

  const getLoads = (task: GanttTask) => {
    const items = assignments.get(task.id) ?? []
    const total = items.reduce((sum, { units = 100 }) => sum + units, 0)
    const scheduled = base.tasks.get(task.id)!

    return items.map((assignment) => ({
      resource: resources.get(assignment.resourceId)!,
      units: getAssignmentUnits(task, scheduled, assignment, total),
    }))
  }

  const reserve = (
    loads: ReturnType<typeof getLoads>,
    segments: readonly { start: number; end: number }[],
  ) =>
    loads.forEach(({ resource, units }) => {
      const list = reservations.get(resource.id) ?? []

      list.push(...segments.map(({ start, end }) => ({ start, end, units })))
      reservations.set(resource.id, list)
    })

  /** End of the first reservation that leaves too little for a task, `null` if it fits. */
  const findObstacle = (
    loads: ReturnType<typeof getLoads>,
    segments: readonly { start: number; end: number }[],
  ): number | null => {
    for (const { resource, units } of loads) {
      const list = reservations.get(resource.id) ?? []

      for (const segment of segments) {
        const overlapping = list.filter(
          ({ start, end }) => start < segment.end && end > segment.start,
        )
        const times = [segment.start, ...overlapping.map(({ start }) => start)]
          .filter((time) => time >= segment.start)
          .sort((a, b) => a - b)

        for (const time of times) {
          const active = overlapping.filter(({ start, end }) => start <= time && end > time)
          const load = active.reduce((sum, item) => sum + item.units, 0)
          const capacity = getCapacity(resource, time)

          // More than a resource has at all never fits, so waiting would not help.
          if (active.length > 0 && load + units > capacity + 0.01 && units <= capacity + 0.01) {
            return Math.min(...active.map(({ end }) => end))
          }
        }
      }
    }

    return null
  }

  const isFixed = (task: GanttTask) => {
    const scheduled = base.tasks.get(task.id)!
    const project = projects.get(scheduled.projectId ?? '') ?? options.project

    return (
      scheduled.isManual ||
      (task.progress ?? 0) > 0 ||
      parseDate(task.actualStart) !== null ||
      (task.priority ?? DEFAULT_PRIORITY) >= FIXED_PRIORITY ||
      project?.direction === 'backward'
    )
  }

  const isRelevant = (task: GanttTask) => {
    const scheduled = base.tasks.get(task.id)!

    return (
      scheduled.scheduled &&
      !scheduled.isSummary &&
      !scheduled.isInactive &&
      assignments.has(task.id)
    )
  }

  data.tasks.forEach((task) => {
    if (isRelevant(task) && isFixed(task)) {
      const scheduled = base.tasks.get(task.id)!

      reserve(getLoads(task), scheduled.segments ?? [scheduled])
    }
  })

  const delays: Record<string, number | null> = {}

  data.tasks.forEach((task) => {
    if (task.levelingDelay) {
      delays[task.id] = null
    }
  })

  calculateSchedule(plain, {
    ...engineOptions,
    compare: (a, b) => {
      const first = base.tasks.get(a.id)!
      const second = base.tasks.get(b.id)!

      return (
        (b.priority ?? DEFAULT_PRIORITY) - (a.priority ?? DEFAULT_PRIORITY) ||
        first.start - second.start ||
        first.totalSlack - second.totalSlack
      )
    },
    place: (task, start, { getSpan, calendar }) => {
      if (!isRelevant(task) || isFixed(task)) {
        return start
      }

      const loads = getLoads(task)
      const { totalSlack, start: baseStart } = base.tasks.get(task.id)!
      let span = getSpan(start)

      for (;;) {
        const segments = span.segments ?? [span]
        const obstacle = findObstacle(loads, segments)

        if (obstacle === null) {
          break
        }

        // The obstacle may be in the way of a later segment.
        const next = getSpan(Math.max(obstacle, span.start + 1))

        if (next.start <= span.start) {
          break
        }

        span = next
      }

      if (options.withinSlack && calendar.between(baseStart, span.start) > totalSlack) {
        span = getSpan(start)
      }

      reserve(loads, span.segments ?? [span])

      const delay = round(calendar.between(start, span.start) / HOUR, 4)

      if (delay > 0) {
        delays[task.id] = delay
      }

      return span.start
    },
  })

  return delays
}
