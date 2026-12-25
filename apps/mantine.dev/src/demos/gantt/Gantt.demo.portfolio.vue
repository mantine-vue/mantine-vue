<script setup lang="ts">
import { Gantt, type GanttDependency, type GanttProject, type GanttTask } from '@mantine-vue/gantt'

const projects: GanttProject[] = [
  { id: 'app', name: 'Mobile app', start: '2030-04-01', color: 'blue' },
  { id: 'api', name: 'Public API', start: '2030-04-03', color: 'teal' },
  // Planned from the day of the fair back to today.
  { id: 'fair', name: 'Trade fair', end: '2030-05-10', direction: 'backward', color: 'orange' },
]

const tasks: GanttTask[] = [
  { id: 'login', projectId: 'app', name: 'Login', duration: 4 },
  { id: 'sync', projectId: 'app', name: 'Synchronization', duration: 6 },
  { id: 'contract', projectId: 'api', name: 'Contract', duration: 3 },
  { id: 'endpoints', projectId: 'api', name: 'Endpoints', duration: 5 },
  { id: 'booth', projectId: 'fair', name: 'Build the booth', duration: 5 },
  { id: 'demo', projectId: 'fair', name: 'Prepare the demo', duration: 3 },
]

const dependencies: GanttDependency[] = [
  { id: '1', from: 'login', to: 'sync' },
  { id: '2', from: 'contract', to: 'endpoints' },
  // The app waits for a task of another project.
  { id: '3', from: 'endpoints', to: 'sync' },
  { id: '4', from: 'sync', to: 'demo' },
  { id: '5', from: 'booth', to: 'demo' },
]
</script>

<template>
  <Gantt
    :default-data="{ projects, tasks, dependencies }"
    :columns="['name', 'start', 'end', 'project']"
    :default-view="{ groupBy: 'project', dayWidth: 20 }"
    :grid-width="320"
    style="height: 480px"
  />
</template>
