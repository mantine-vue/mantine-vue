import { formatDate } from '../core/date'
import { calculateSchedule, type GanttScheduleOptions } from '../core/engine'
import type { GanttDataset, GanttDependency, GanttDependencyType, GanttTask } from '../types'

export const createDataset = (data: Partial<GanttDataset> = {}): GanttDataset => ({
  tasks: [],
  dependencies: [],
  resources: [],
  assignments: [],
  calendars: [],
  projects: [],
  baselines: [],
  ...data,
})

/** Task of one day that starts on Monday, 2030-04-01. */
export const createTask = (id: string, changes: Partial<GanttTask> = {}): GanttTask => ({
  id,
  name: `Task ${id}`,
  start: '2030-04-01T09:00',
  duration: 1,
  ...changes,
})

/** `link('a', 'b', 'SS', 2)` */
export const link = (
  from: string,
  to: string,
  type: GanttDependencyType = 'FS',
  lag = 0,
  changes: Partial<GanttDependency> = {},
): GanttDependency => ({ id: `${from}-${to}`, from, to, type, lag, ...changes })

export const run = (data: Partial<GanttDataset>, options?: GanttScheduleOptions) => {
  const schedule = calculateSchedule(createDataset(data), options)

  return {
    ...schedule,
    get: (id: string) => schedule.tasks.get(id)!,

    /** `04-01 09:00 > 04-01 17:00` */
    dates: (id: string) => {
      const { start, end } = schedule.tasks.get(id)!
      const format = (time: number) => formatDate(time).slice(5).replace('T', ' ')

      return `${format(start)} > ${format(end)}`
    },
    conflictIds: schedule.conflicts.map(({ id }) => id),
  }
}

/** Plan of a small construction project with phases, dependencies and people. */
export const createPlan = (): GanttDataset =>
  createDataset({
    tasks: [
      { id: 'design', name: 'Design' },
      createTask('survey', { parentId: 'design', name: 'Survey', duration: 2, progress: 100 }),
      createTask('drawings', { parentId: 'design', name: 'Drawings', duration: 3, progress: 50 }),
      { id: 'build', name: 'Build' },
      createTask('foundation', { parentId: 'build', name: 'Foundation', duration: 4 }),
      createTask('walls', { parentId: 'build', name: 'Walls', duration: 5 }),
      createTask('garden', { parentId: 'build', name: 'Garden', duration: 1 }),
      { id: 'handover', name: 'Handover', type: 'milestone' },
    ],
    dependencies: [
      link('survey', 'drawings'),
      link('drawings', 'foundation'),
      link('foundation', 'walls'),
      link('drawings', 'garden'),
      link('walls', 'handover'),
      link('garden', 'handover'),
    ],
    resources: [
      { id: 'ann', name: 'Ann', rate: 50 },
      { id: 'bob', name: 'Bob', rate: 40 },
      { id: 'concrete', name: 'Concrete', type: 'material', rate: 100, unit: 'm³' },
    ],
    assignments: [
      { id: '1', taskId: 'survey', resourceId: 'ann' },
      { id: '2', taskId: 'drawings', resourceId: 'ann', units: 50 },
      { id: '3', taskId: 'foundation', resourceId: 'bob' },
      { id: '4', taskId: 'foundation', resourceId: 'concrete', quantity: 12 },
      { id: '5', taskId: 'walls', resourceId: 'bob' },
    ],
  })
