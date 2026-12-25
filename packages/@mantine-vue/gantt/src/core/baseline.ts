import type { GanttBaseline, GanttDataset, GanttSchedule, GanttScheduledTask } from '../types'
import { CalendarRegistry, type WorkCalendar } from './calendar'
import { DAY, formatDate, HOUR, parseEndDate, parseDate } from './date'
import { createGanttId, round } from './utils'

/** Keeps the current dates and costs to compare with later. */
export function createBaseline(
  schedule: GanttSchedule,
  { id = createGanttId(), name }: { id?: string; name: string },
): GanttBaseline {
  return {
    id,
    name,
    createdAt: new Date().toISOString(),
    tasks: Object.fromEntries(
      [...schedule.tasks.values()].flatMap((task) =>
        task.scheduled && !task.isInactive
          ? [
              [
                task.id,
                {
                  start: formatDate(task.start),
                  end: formatDate(task.end),
                  duration: round(task.duration / HOUR, 4),
                  progress: task.progress,
                  cost: round(task.cost),
                  effort: round(task.effort / HOUR, 4),
                },
              ],
            ]
          : [],
      ),
    ),
  }
}

export interface GanttVariance {
  /** Working time in ms, positive when later than planned. */
  start: number
  end: number
  duration: number
  cost: number
}

/** Difference to a baseline, `null` for tasks it does not contain. */
export function getVariance(
  scheduled: GanttScheduledTask,
  baseline: GanttBaseline | undefined,
  calendar: WorkCalendar,
): GanttVariance | null {
  const planned = baseline?.tasks[scheduled.id]
  const start = parseDate(planned?.start)
  const end = parseEndDate(planned?.end)

  if (!planned || start === null || end === null || !scheduled.scheduled) {
    return null
  }

  return {
    start: calendar.between(start, scheduled.start),
    end: calendar.between(end, scheduled.end),
    duration: scheduled.duration - planned.duration * HOUR,
    cost: scheduled.cost - planned.cost,
  }
}

export interface GanttEarnedValue {
  /** Planned cost of all work. */
  budget: number

  /** Planned cost of the work that should be done by now. */
  plannedValue: number

  /** Planned cost of the work that is done. */
  earnedValue: number
  actualCost: number
  scheduleVariance: number
  costVariance: number

  /** Below 1 when behind schedule, `null` while nothing was planned. */
  schedulePerformance: number | null

  /** Below 1 when over budget, `null` while nothing was spent. */
  costPerformance: number | null

  /** Expected cost at the end when work goes on like this. */
  estimateAtCompletion: number
}

/** Tasks that carry work, with their planned values. */
function getPlannedTasks(
  data: GanttDataset<any>,
  schedule: GanttSchedule,
  baseline: GanttBaseline | undefined,
) {
  const parents = new Set(data.tasks.map(({ parentId }) => parentId))

  return data.tasks.flatMap(({ id }) => {
    const scheduled = schedule.tasks.get(id)

    if (!scheduled || scheduled.isInactive || parents.has(id) || !scheduled.scheduled) {
      return []
    }

    const planned = baseline?.tasks[id]

    if (baseline && !planned) {
      return []
    }

    return [
      {
        scheduled,
        start: planned ? parseDate(planned.start)! : scheduled.start,
        end: planned ? parseEndDate(planned.end)! : scheduled.end,
        cost: planned?.cost ?? scheduled.cost,
        effort: planned
          ? planned.effort || planned.duration
          : (scheduled.effort || scheduled.duration) / HOUR,
      },
    ]
  })
}

function getPlannedShare(start: number, end: number, time: number, calendar: WorkCalendar) {
  if (time >= end) {
    return 1
  }

  const total = calendar.between(start, end)

  return time <= start || total <= 0 ? 0 : calendar.between(start, time) / total
}

/** Earned value analysis at a date, compared with a baseline or the current plan. */
export function getEarnedValue(
  data: GanttDataset<any>,
  schedule: GanttSchedule,
  options: {
    baseline?: GanttBaseline
    date: number

    /** Working time of the project. Defaults to the standard week. */
    calendar?: WorkCalendar
  },
): GanttEarnedValue {
  const { baseline, date, calendar = new CalendarRegistry(data.calendars).get(null) } = options
  let budget = 0
  let plannedValue = 0
  let earnedValue = 0
  let actualCost = 0

  getPlannedTasks(data, schedule, baseline).forEach(({ scheduled, start, end, cost }) => {
    budget += cost
    plannedValue += cost * getPlannedShare(start, end, date, calendar)
    earnedValue += (cost * scheduled.progress) / 100
    actualCost += scheduled.actualCost
  })

  const costPerformance = actualCost > 0 ? earnedValue / actualCost : null

  return {
    budget,
    plannedValue,
    earnedValue,
    actualCost,
    scheduleVariance: earnedValue - plannedValue,
    costVariance: earnedValue - actualCost,
    schedulePerformance: plannedValue > 0 ? earnedValue / plannedValue : null,
    costPerformance,
    estimateAtCompletion: costPerformance ? budget / costPerformance : budget,
  }
}

export interface GanttSCurvePoint {
  time: number

  /** Share of all work in percent. */
  planned: number

  /** `null` after the status date. */
  completed: number | null
}

/** Planned and completed work over time, weighted by effort or cost. */
export function getSCurve(
  data: GanttDataset<any>,
  schedule: GanttSchedule,
  options: {
    baseline?: GanttBaseline
    date: number

    /** Working time of the project. Defaults to the standard week. */
    calendar?: WorkCalendar
    measure?: 'effort' | 'cost'

    /** Number of points. @default 60 */
    points?: number
  },
): GanttSCurvePoint[] {
  const { baseline, date, measure = 'effort', points = 60 } = options
  const calendar = options.calendar ?? new CalendarRegistry(data.calendars).get(null)
  const tasks = getPlannedTasks(data, schedule, baseline)
  const total = tasks.reduce((sum, task) => sum + task[measure], 0)

  if (tasks.length === 0 || total === 0) {
    return []
  }

  let first = Infinity
  let last = -Infinity

  tasks.forEach((task) => {
    first = Math.min(first, task.start, task.scheduled.start)
    last = Math.max(last, task.end, task.scheduled.end)
  })
  last = Math.max(last, first + DAY)

  const times = Array.from(
    { length: points + 1 },
    (_, index) => first + ((last - first) * index) / points,
  )

  if (date > first && date < last) {
    times.push(date)
    times.sort((a, b) => a - b)
  }

  return times.map((time) => {
    let planned = 0
    let completed = 0

    tasks.forEach((task) => {
      const { start, end, progress } = task.scheduled
      const weight = task[measure]

      planned += weight * getPlannedShare(task.start, task.end, time, calendar)

      if (progress > 0) {
        // Only the progress is known, so it is spread evenly between the start and the status date.
        // Work on a task that should not have started yet counts from the status date on.
        const share =
          start >= date
            ? Number(time >= date)
            : getPlannedShare(start, Math.min(end, date), time, calendar)

        completed += (weight * share * progress) / 100
      }
    })

    return {
      time,
      planned: (planned / total) * 100,
      completed: time <= date ? (completed / total) * 100 : null,
    }
  })
}
