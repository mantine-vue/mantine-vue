<script setup lang="ts">
import { Gantt, type GanttDependency, type GanttTask } from '@mantine-vue/gantt'

const tasks: GanttTask[] = [
  { id: 'order', name: 'Order parts', start: '2030-04-01', duration: 2 },
  { id: 'delivery', name: 'Delivery', duration: 3 },
  { id: 'pour', name: 'Pour the concrete', duration: 1 },
  { id: 'assembly', name: 'Assembly', duration: 4 },
  {
    id: 'manual',
    name: 'Fixed appointment',
    scheduling: 'manual',
    start: '2030-04-17',
    duration: 1,
  },
  {
    id: 'permit',
    name: 'Not before the permit',
    duration: 3,
    constraint: { type: 'snet', date: '2030-04-10' },
  },
  { id: 'cleanup', name: 'As late as possible', duration: 2, constraint: { type: 'alap' } },
  { id: 'opening', name: 'Opening', type: 'milestone', deadline: '2030-04-19' },
]

const dependencies: GanttDependency[] = [
  { id: '1', from: 'order', to: 'delivery', lag: 1 },
  { id: '2', from: 'order', to: 'pour', type: 'SS', lag: 1 },
  // Concrete dries on weekends too.
  { id: '3', from: 'pour', to: 'assembly', lag: 4, lagElapsed: true },
  { id: '4', from: 'delivery', to: 'permit', lag: -1 },
  { id: '5', from: 'assembly', to: 'opening' },
  { id: '6', from: 'permit', to: 'opening' },
  { id: '7', from: 'cleanup', to: 'opening' },
]
</script>

<template>
  <Gantt
    :default-data="{ tasks, dependencies }"
    :project="{ start: '2030-04-01' }"
    :columns="['name', 'predecessors', 'constraint', 'constraintDate', 'scheduling']"
    :grid-width="360"
    style="height: 440px"
  />
</template>
