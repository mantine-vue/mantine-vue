import type { GanttConflict, GanttOperation, GanttSchedule, GanttTask } from '../types'
import { formatDate } from './date'

export type GanttResolutionId =
  | 'remove-dependency'
  | 'deactivate-dependency'
  | 'schedule-automatically'
  | 'remove-constraint'
  | 'move-deadline'
  | 'follow-dependency'
  | 'level-resource'

export interface GanttConflictResolution {
  id: GanttResolutionId

  /** `null` for solutions that need more than one change of data, such as leveling. */
  operation: GanttOperation<any> | null
}

/** Changes that would solve a conflict. The first one is the most common choice. */
export function getConflictResolutions(
  conflict: GanttConflict,
  context: {
    getTask: (id: string) => GanttTask<any> | undefined
    schedule: GanttSchedule
  },
): GanttConflictResolution[] {
  const { type, taskId, dependencyId, date } = conflict
  const task = taskId ? context.getTask(taskId) : undefined
  const scheduled = taskId ? context.schedule.tasks.get(taskId) : undefined
  const update = (changes: Partial<GanttTask>): GanttOperation => ({
    type: 'task:update',
    updates: [{ id: taskId!, changes }],
  })
  const removal: GanttConflictResolution[] = dependencyId
    ? [
        {
          id: 'remove-dependency',
          operation: { type: 'dependency:delete', ids: [dependencyId] },
        },
        {
          id: 'deactivate-dependency',
          operation: {
            type: 'dependency:update',
            updates: [{ id: dependencyId, changes: { inactive: true } }],
          },
        },
      ]
    : []

  if (type === 'overallocation') {
    return [{ id: 'level-resource', operation: null }]
  }

  if (!task || !scheduled) {
    return removal
  }

  const release: GanttConflictResolution[] = [
    ...(scheduled.isManual && !scheduled.isSummary
      ? [{ id: 'schedule-automatically' as const, operation: update({ scheduling: 'auto' }) }]
      : []),
    ...(task.constraint?.date
      ? [{ id: 'remove-constraint' as const, operation: update({ constraint: null }) }]
      : []),
  ]

  switch (type) {
    case 'dependency':
      return [
        ...(scheduled.isManual && date !== undefined && date > scheduled.start
          ? [
              {
                id: 'follow-dependency' as const,
                operation: update({
                  start: formatDate(date),
                  duration: task.duration ?? undefined,
                }),
              },
            ]
          : []),
        ...release,
        ...removal,
      ]
    case 'cycle':
    case 'unsupported-dependency':
      return removal
    case 'deadline':
      return [
        { id: 'move-deadline', operation: update({ deadline: formatDate(scheduled.end) }) },
        ...release,
      ]
    default:
      return release
  }
}
