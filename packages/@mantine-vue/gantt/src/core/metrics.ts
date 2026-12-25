import type { GanttSchedule } from '../types'

/** Key figures of a plan, for comparing versions of it. */
export interface GanttPlanMetrics {
  start: number | null
  end: number | null

  /** Tasks without children. */
  taskCount: number
  criticalCount: number
  conflictCount: number
  completedCount: number

  /** Progress of all work in percent. */
  progress: number
  cost: number
  actualCost: number

  /** Work in ms. */
  effort: number
}

export function getPlanMetrics(schedule: GanttSchedule): GanttPlanMetrics {
  const metrics: GanttPlanMetrics = {
    start: schedule.start,
    end: schedule.end,
    taskCount: 0,
    criticalCount: 0,
    conflictCount: schedule.conflicts.length,
    completedCount: 0,
    progress: 0,
    cost: 0,
    actualCost: 0,
    effort: 0,
  }
  let work = 0
  let done = 0

  schedule.tasks.forEach((task) => {
    if (task.isSummary || task.isInactive) {
      return
    }

    metrics.taskCount += 1
    metrics.criticalCount += task.critical ? 1 : 0
    metrics.completedCount += task.progress >= 100 ? 1 : 0
    metrics.cost += task.cost
    metrics.actualCost += task.actualCost
    metrics.effort += task.effort
    work += task.duration
    done += task.duration * task.progress
  })
  metrics.progress = work > 0 ? done / work : 0

  return metrics
}
