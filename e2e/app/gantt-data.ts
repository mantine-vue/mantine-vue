import type {
  GanttAssignment,
  GanttDataset,
  GanttDependency,
  GanttResource,
  GanttTask,
} from '@mantine-vue/gantt'

export const GANTT_TASKS: GanttTask[] = [
  { id: 'plan', name: 'Planning' },
  {
    id: 'survey',
    parentId: 'plan',
    name: 'Site survey',
    start: '2030-04-01',
    duration: 3,
    progress: 100,
  },
  {
    id: 'permit',
    parentId: 'plan',
    name: 'Building permit',
    start: '2030-04-04',
    duration: 5,
    progress: 60,
    deadline: '2030-04-12',
  },
  { id: 'approved', parentId: 'plan', name: 'Permit granted', type: 'milestone' },
  { id: 'shell', name: 'Shell' },
  { id: 'foundation', parentId: 'shell', name: 'Foundation', duration: 5, progress: 20 },
  { id: 'walls', parentId: 'shell', name: 'Walls', duration: 8, color: 'teal' },
  { id: 'roof', parentId: 'shell', name: 'Roof', duration: 4, note: 'Order the tiles early.' },
  { id: 'interior', name: 'Interior' },
  { id: 'wiring', parentId: 'interior', name: 'Wiring', duration: 4 },
  { id: 'painting', parentId: 'interior', name: 'Painting', duration: 3 },
  { id: 'handover', name: 'Handover', type: 'milestone' },
]

export const GANTT_DEPENDENCIES: GanttDependency[] = [
  { id: 'l1', from: 'survey', to: 'permit' },
  { id: 'l2', from: 'permit', to: 'approved' },
  { id: 'l3', from: 'approved', to: 'foundation' },
  { id: 'l4', from: 'foundation', to: 'walls', lag: 2, lagElapsed: true },
  { id: 'l5', from: 'walls', to: 'roof' },
  { id: 'l6', from: 'walls', to: 'wiring', type: 'SS', lag: 4 },
  { id: 'l7', from: 'wiring', to: 'painting' },
  { id: 'l8', from: 'roof', to: 'handover' },
  { id: 'l9', from: 'painting', to: 'handover' },
]

export const GANTT_RESOURCES: GanttResource[] = [
  { id: 'ann', name: 'Ann Lee', rate: 80, color: 'blue' },
  { id: 'bob', name: 'Bob Stone', rate: 60, color: 'grape' },
  { id: 'concrete', name: 'Concrete', type: 'material', unit: 'm³', rate: 120 },
]

export const GANTT_ASSIGNMENTS: GanttAssignment[] = [
  { id: 'a1', taskId: 'survey', resourceId: 'ann' },
  { id: 'a2', taskId: 'permit', resourceId: 'ann', units: 50 },
  { id: 'a3', taskId: 'foundation', resourceId: 'bob' },
  { id: 'a4', taskId: 'foundation', resourceId: 'concrete', quantity: 40 },
  { id: 'a5', taskId: 'walls', resourceId: 'bob' },
  { id: 'a6', taskId: 'wiring', resourceId: 'bob' },
  { id: 'a7', taskId: 'painting', resourceId: 'ann' },
]

export const GANTT_DATA: Partial<GanttDataset> = {
  tasks: GANTT_TASKS,
  dependencies: GANTT_DEPENDENCIES,
  resources: GANTT_RESOURCES,
  assignments: GANTT_ASSIGNMENTS,
}

/** Phases of ten tasks each, linked one after another. */
export function createLargePlan(count: number): Partial<GanttDataset> {
  const tasks: GanttTask[] = []
  const dependencies: GanttDependency[] = []

  for (let index = 0; tasks.length < count; index += 1) {
    const phase = `phase-${index}`
    const start = new Date(Date.UTC(2030, 0, 7 + (index % 200) * 3)).toISOString().slice(0, 10)

    tasks.push({ id: phase, name: `Phase ${index}` })

    for (let step = 0; step < 9 && tasks.length < count; step += 1) {
      const id = `${phase}-${step}`

      tasks.push({
        id,
        parentId: phase,
        name: `Task ${index}.${step}`,
        start,
        duration: (step % 4) + 1,
        progress: (step * 37) % 100,
      })

      if (step > 0) {
        dependencies.push({ id: `${id}-link`, from: `${phase}-${step - 1}`, to: id })
      }
    }
  }

  return { tasks, dependencies }
}
