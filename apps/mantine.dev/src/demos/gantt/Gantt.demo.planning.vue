<script setup lang="ts">
import {
  Gantt,
  type GanttAssignment,
  type GanttProject,
  type GanttResource,
  type GanttTask,
} from '@mantine-vue/gantt'

const projects: GanttProject[] = [
  { id: 'shop', name: 'Online shop', color: 'blue' },
  { id: 'intranet', name: 'Intranet', color: 'grape' },
  { id: 'support', name: 'Support', color: 'teal' },
]

const resources: GanttResource[] = [
  { id: 'ines', name: 'Ines Costa', group: 'Design', color: 'pink' },
  {
    id: 'jon',
    name: 'Jon Berg',
    group: 'Development',
    color: 'blue',
    // Works half the time from the middle of April.
    availability: [{ start: '2030-04-15', end: '2030-05-31', capacity: 50 }],
  },
  { id: 'mei', name: 'Mei Tan', group: 'Development', color: 'teal' },
]

const bookings: [
  name: string,
  project: string,
  person: string,
  from: string,
  days: number,
  units: number,
][] = [
  ['Shop design', 'shop', 'ines', '2030-04-01', 8, 100],
  ['Intranet design', 'intranet', 'ines', '2030-04-10', 6, 50],
  ['Checkout', 'shop', 'jon', '2030-04-03', 10, 100],
  ['Directory', 'intranet', 'jon', '2030-04-12', 6, 50],
  ['Search', 'shop', 'mei', '2030-04-01', 7, 60],
  ['Support duty', 'support', 'mei', '2030-04-08', 5, 60],
]

const tasks: GanttTask[] = bookings.map(([name, projectId, , start, duration], index) => ({
  id: String(index),
  name,
  projectId,
  start,
  duration,
}))

const assignments: GanttAssignment[] = bookings.map(([, , resourceId, , , units], index) => ({
  id: String(index),
  taskId: String(index),
  resourceId,
  units,
}))
</script>

<template>
  <Gantt
    :default-data="{ projects, tasks, resources, assignments }"
    :columns="['name', 'project', 'resources']"
    :default-view="{ groupBy: 'resources', panel: 'utilization', dayWidth: 34 }"
    :sections="{ addRow: false }"
    :panel-height="180"
    :grid-width="320"
    style="height: 640px"
  />
</template>
