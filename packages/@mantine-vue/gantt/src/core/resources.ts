import type {
  GanttAssignment,
  GanttConflict,
  GanttDataset,
  GanttResource,
  GanttSchedule,
  GanttScheduledTask,
  GanttTask,
} from '../types'
import { CalendarRegistry, type WorkCalendar } from './calendar'
import { HOUR, parseDate, parseEndDate } from './date'
import { findLast, groupBy, toIdMap } from './utils'

/** Stretch of time in which the load of a resource does not change. */
export interface GanttResourceUsage {
  start: number
  end: number

  /** Load in percent. */
  units: number
  capacity: number
  taskIds: string[]
}

export interface GanttResourceLoad {
  start: number
  end: number

  /** Assigned hours. */
  effort: number

  /** Available hours. */
  capacity: number

  /** Highest load in percent. */
  peak: number
  overallocated: boolean
}

export const isWorkResource = (resource: GanttResource | undefined): resource is GanttResource =>
  !!resource && (resource.type ?? 'work') === 'work'

/** Load that an assignment puts on its resource while the task is worked on, in percent. */
export function getAssignmentUnits(
  task: GanttTask,
  scheduled: GanttScheduledTask,
  assignment: GanttAssignment,
  totalUnits: number,
): number {
  const units = assignment.units ?? 100

  return task.effort == null || scheduled.duration === 0 || totalUnits === 0
    ? units
    : ((units / totalUnits) * task.effort * HOUR * 100) / scheduled.duration
}

/** Units that are available at a time, in percent. */
export function getCapacity(resource: GanttResource, time: number): number {
  const range = findLast(resource.availability ?? [], ({ start, end }) => {
    const from = parseDate(start)
    const to = parseEndDate(end)

    return from !== null && to !== null && time >= from && time < to
  })

  return range?.capacity ?? resource.capacity ?? 100
}

interface Interval {
  start: number
  end: number
  units: number
  taskId: string
}

/** Times at which every resource works on its tasks. */
function getIntervals(data: GanttDataset<any>, schedule: GanttSchedule) {
  const tasks = toIdMap(data.tasks)
  const resources = toIdMap(data.resources)
  const byTask = groupBy(
    data.assignments.filter(({ resourceId }) => isWorkResource(resources.get(resourceId))),
    ({ taskId }) => taskId,
  )
  const result = new Map<string, Interval[]>()

  byTask.forEach((assignments, taskId) => {
    const scheduled = schedule.tasks.get(taskId)
    const task = tasks.get(taskId)

    if (!task || !scheduled?.scheduled || scheduled.isSummary || scheduled.isInactive) {
      return
    }

    const total = assignments.reduce((sum, { units = 100 }) => sum + units, 0)

    assignments.forEach((assignment) => {
      const intervals = result.get(assignment.resourceId) ?? []
      const units = getAssignmentUnits(task, scheduled, assignment, total)

      ;(scheduled.segments ?? [scheduled]).forEach(({ start, end }) => {
        if (end > start) {
          intervals.push({ start, end, units, taskId })
        }
      })
      result.set(assignment.resourceId, intervals)
    })
  })

  return result
}

/** Load of every resource over time. */
export function getResourceUsage(
  data: GanttDataset<any>,
  schedule: GanttSchedule,
): Map<string, GanttResourceUsage[]> {
  const intervals = getIntervals(data, schedule)
  const result = new Map<string, GanttResourceUsage[]>()

  data.resources.filter(isWorkResource).forEach((resource) => {
    const items = (intervals.get(resource.id) ?? []).sort((a, b) => a.start - b.start)
    const limits = (resource.availability ?? []).flatMap(({ start, end }) => [
      parseDate(start) ?? [],
      parseEndDate(end) ?? [],
    ])
    const times = [
      ...new Set([...items.flatMap(({ start, end }) => [start, end]), ...limits.flat()]),
    ].sort((a, b) => a - b)
    const usage: GanttResourceUsage[] = []
    let active: Interval[] = []
    let next = 0

    times.forEach((start, index) => {
      active = active.filter(({ end }) => end > start)

      while (next < items.length && items[next].start <= start) {
        active.push(items[next])
        next += 1
      }

      const end = times[index + 1]

      if (active.length > 0 && end !== undefined) {
        usage.push({
          start,
          end,
          units: active.reduce((sum, { units }) => sum + units, 0),
          capacity: getCapacity(resource, start),
          taskIds: active.map(({ taskId }) => taskId),
        })
      }
    })
    result.set(resource.id, usage)
  })

  return result
}

const EXCESS = 0.01

export const isOverallocated = ({ units, capacity }: { units: number; capacity: number }) =>
  units > capacity + EXCESS

/** Load of a resource per period, for example per week. */
export function getResourceLoad(
  usage: readonly GanttResourceUsage[],
  resource: GanttResource,
  calendar: WorkCalendar,
  periods: readonly { start: number; end: number }[],
): GanttResourceLoad[] {
  let first = 0

  return periods.map(({ start, end }) => {
    while (first < usage.length && usage[first].end <= start) {
      first += 1
    }

    let effort = 0
    let peak = 0
    let overallocated = false

    for (let index = first; index < usage.length && usage[index].start < end; index += 1) {
      const item = usage[index]
      const work = calendar.between(Math.max(start, item.start), Math.min(end, item.end))

      if (work > 0) {
        effort += (work * item.units) / 100
        peak = Math.max(peak, item.units)
        overallocated ||= isOverallocated(item)
      }
    }

    let capacity = (calendar.between(start, end) * (resource.capacity ?? 100)) / 100

    if (resource.availability?.length) {
      capacity = 0
      calendar.forEachInterval(start, end, (from, to) => {
        capacity += ((to - from) * getCapacity(resource, from)) / 100
      })
    }

    return { start, end, effort: effort / HOUR, capacity: capacity / HOUR, peak, overallocated }
  })
}

/** Tasks that compete for a resource, one conflict per resource and task. */
export function findOverallocations(
  data: GanttDataset<any>,
  usage: ReadonlyMap<string, readonly GanttResourceUsage[]>,
  getCalendar: (resource: GanttResource) => WorkCalendar,
): GanttConflict[] {
  return data.resources.flatMap((resource) => {
    const calendar = getCalendar(resource)
    const tasks = new Map<string, number>()

    usage.get(resource.id)?.forEach((item) => {
      if (isOverallocated(item) && calendar.between(item.start, item.end) > 0) {
        item.taskIds.forEach((id) => {
          if (!tasks.has(id)) {
            tasks.set(id, item.start)
          }
        })
      }
    })

    return [...tasks].map(([taskId, date]) => ({
      id: `overallocation:${resource.id}:${taskId}`,
      type: 'overallocation' as const,
      taskId,
      resourceId: resource.id,
      date,
    }))
  })
}

export const getResourceCalendar = (
  registry: CalendarRegistry,
  resource: GanttResource,
  fallback?: string | null,
) => registry.get(registry.has(resource.calendarId) ? resource.calendarId : fallback)
