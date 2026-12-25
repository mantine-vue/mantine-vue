<script setup lang="ts">
import { calculateSchedule, completeDataset, createBaseline, Gantt } from '@mantine-vue/gantt'
import { dependencies, plan, project, tasks } from './data'

const baseline = createBaseline(calculateSchedule(completeDataset(plan), { project }), {
  id: 'original',
  name: 'Original plan',
})

// Since then the design turned out to take longer.
const delayed = tasks.map((task) => (task.id === 'visuals' ? { ...task, duration: 9 } : task))
</script>

<template>
  <Gantt
    :default-data="{ tasks: delayed, dependencies, baselines: [baseline] }"
    :project="project"
    :columns="['name', 'baselineEnd', 'end', 'endVariance']"
    :default-view="{
      baselineId: 'original',
      features: { progressLine: true },
      dayWidth: 18,
    }"
    density="comfortable"
    :grid-width="400"
    style="height: 640px"
  />
</template>
