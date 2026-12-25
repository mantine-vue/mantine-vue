<script setup lang="ts">
import { ref } from 'vue'
import { Gantt, type GanttDependency, type GanttTask } from '@mantine-vue/gantt'

const tasks = ref<GanttTask[]>([
  { id: 'prepare', name: 'Preparation' },
  {
    id: 'brief',
    parentId: 'prepare',
    name: 'Write the brief',
    start: '2030-04-01',
    duration: 3,
    progress: 100,
  },
  { id: 'design', parentId: 'prepare', name: 'Design', duration: 5, progress: 40 },
  { id: 'build', name: 'Build', duration: 8 },
  { id: 'release', name: 'Release', type: 'milestone' },
])

const dependencies = ref<GanttDependency[]>([
  { id: '1', from: 'brief', to: 'design' },
  { id: '2', from: 'design', to: 'build' },
  { id: '3', from: 'build', to: 'release' },
])
</script>

<template>
  <Gantt
    v-model:tasks="tasks"
    v-model:dependencies="dependencies"
    :project="{ start: '2030-04-01' }"
    :grid-width="320"
    style="height: 420px"
  />
</template>
