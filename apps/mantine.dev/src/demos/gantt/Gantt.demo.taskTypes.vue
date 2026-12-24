<script setup lang="ts">
import { Gantt, type GanttTask, type GanttTaskTypeOption } from '@mantine-vue/gantt'

const taskTypes: GanttTaskTypeOption[] = [
  { id: 'review', label: 'Review', color: 'orange' },
  { id: 'gate', label: 'Gate', color: 'red', base: 'milestone' },
]

const tasks: GanttTask[] = [
  { id: 'summary', name: 'Summary task' },
  {
    id: 'task',
    parentId: 'summary',
    name: 'Task',
    start: '2030-04-01',
    duration: 4,
    progress: 50,
    rollup: true,
  },
  {
    id: 'milestone',
    parentId: 'summary',
    name: 'Milestone',
    type: 'milestone',
    start: '2030-04-08',
  },
  {
    id: 'split',
    name: 'Split task',
    segments: [
      { start: '2030-04-01', end: '2030-04-03' },
      { start: '2030-04-09', end: '2030-04-11' },
    ],
  },
  {
    id: 'recurring',
    name: 'Weekly meeting',
    start: '2030-04-02',
    duration: 2,
    durationUnit: 'hour',
    recurrence: { frequency: 'weekly', weekdays: [2, 4], count: 6 },
  },
  { id: 'review', name: 'Custom type', type: 'review', start: '2030-04-04', duration: 3 },
  { id: 'gate', name: 'Custom milestone', type: 'gate', start: '2030-04-10' },
  {
    id: 'indicators',
    name: 'Task with indicators',
    start: '2030-04-01',
    duration: 9,
    deadline: '2030-04-12',
    indicators: [{ id: 'visit', date: '2030-04-05', label: 'Inspection', color: 'grape' }],
  },
  { id: 'inactive', name: 'Inactive task', start: '2030-04-03', duration: 4, inactive: true },
  { id: 'unscheduled', name: 'Task without dates' },
]
</script>

<template>
  <Gantt
    :default-data="{ tasks }"
    :task-types="taskTypes"
    :columns="['name', 'type', 'start', 'end', 'duration']"
    :grid-width="300"
    :default-view="{ dayWidth: 32 }"
    style="height: 520px"
  />
</template>
