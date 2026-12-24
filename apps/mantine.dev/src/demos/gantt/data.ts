import type {
  GanttAssignment,
  GanttDependency,
  GanttProject,
  GanttResource,
  GanttTask,
} from '@mantine-vue/gantt'

export const project: Partial<GanttProject> = {
  name: 'Website relaunch',
  start: '2030-03-04',
  statusDate: '2030-03-20',
}

export const tasks: GanttTask[] = [
  { id: 'discovery', name: 'Discovery' },
  { id: 'interviews', parentId: 'discovery', name: 'Interviews', duration: 4, progress: 100 },
  { id: 'brief', parentId: 'discovery', name: 'Brief', duration: 3, progress: 100 },
  { id: 'signed', parentId: 'discovery', name: 'Brief signed', type: 'milestone' },
  { id: 'design', name: 'Design' },
  { id: 'wireframes', parentId: 'design', name: 'Wireframes', duration: 5, progress: 70 },
  {
    id: 'visuals',
    parentId: 'design',
    name: 'Visual design',
    duration: 6,
    progress: 10,
    color: 'violet',
    deadline: '2030-04-02',
  },
  { id: 'development', name: 'Development' },
  { id: 'cms', parentId: 'development', name: 'Content system', duration: 7 },
  { id: 'frontend', parentId: 'development', name: 'Front end', duration: 9 },
  { id: 'content', parentId: 'development', name: 'Move the content', duration: 5 },
  { id: 'testing', name: 'Testing', duration: 4 },
  { id: 'launch', name: 'Launch', type: 'milestone' },
]

export const dependencies: GanttDependency[] = [
  { id: 'd1', from: 'interviews', to: 'brief' },
  { id: 'd2', from: 'brief', to: 'signed' },
  { id: 'd3', from: 'signed', to: 'wireframes' },
  { id: 'd4', from: 'wireframes', to: 'visuals' },
  { id: 'd5', from: 'signed', to: 'cms', lag: 2 },
  { id: 'd6', from: 'visuals', to: 'frontend' },
  { id: 'd7', from: 'cms', to: 'content' },
  { id: 'd8', from: 'frontend', to: 'testing' },
  { id: 'd9', from: 'content', to: 'testing' },
  { id: 'd10', from: 'testing', to: 'launch' },
]

export const resources: GanttResource[] = [
  { id: 'ada', name: 'Ada Novak', color: 'blue', rate: 90 },
  { id: 'ben', name: 'Ben Okafor', color: 'grape', rate: 75 },
  { id: 'cleo', name: 'Cleo Martin', color: 'teal', rate: 80 },
]

export const assignments: GanttAssignment[] = [
  { id: 'a1', taskId: 'interviews', resourceId: 'ada' },
  { id: 'a2', taskId: 'brief', resourceId: 'ada' },
  { id: 'a3', taskId: 'wireframes', resourceId: 'ben' },
  { id: 'a4', taskId: 'visuals', resourceId: 'ben' },
  { id: 'a5', taskId: 'cms', resourceId: 'cleo' },
  { id: 'a6', taskId: 'frontend', resourceId: 'cleo' },
  { id: 'a7', taskId: 'content', resourceId: 'ada', units: 50 },
  { id: 'a8', taskId: 'testing', resourceId: 'ada' },
  { id: 'a9', taskId: 'testing', resourceId: 'ben', units: 50 },
]

export const plan = { tasks, dependencies, resources, assignments }
