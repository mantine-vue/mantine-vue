<script setup lang="ts">
import { Gantt, parseGanttEndDate, type GanttRule } from '@mantine-vue/gantt'
import { plan, project } from './data'

const latestLaunch = parseGanttEndDate('2030-04-26')!

const rules: GanttRule[] = [
  {
    id: 'launch',
    // Checks the calculated plan, so it also notices delays of tasks before the launch.
    validate: ({ schedule }) =>
      (schedule.tasks.get('launch')?.end ?? 0) <= latestLaunch ||
      'The website has to be launched by April 26.',
  },
  {
    id: 'done',
    on: ['task:delete'],
    validate: ({ operation, before }) =>
      operation.type !== 'task:delete' ||
      !before.tasks.some(({ id, progress }) => operation.ids.includes(id) && progress === 100) ||
      'Finished tasks cannot be deleted.',
  },
]
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    :rules="rules"
    :markers="[{ id: 'latest', date: '2030-04-27', label: 'Latest launch', color: 'red' }]"
    :grid-width="300"
    style="height: 580px"
  />
</template>
