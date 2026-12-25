<script setup lang="ts">
import { DirectionProvider } from '@mantine-vue/core'
import {
  Gantt,
  type GanttDependency,
  type GanttLabelsOverride,
  type GanttTask,
} from '@mantine-vue/gantt'

const labels: GanttLabelsOverride = {
  chart: 'مخطط المشروع',
  addTask: 'إضافة مهمة',
  search: 'بحث',
  columns: { name: 'المهمة', start: 'البداية', end: 'النهاية', duration: 'المدة' },
}

const tasks: GanttTask[] = [
  { id: 'design', name: 'التصميم', start: '2030-04-01', duration: 5, progress: 60 },
  { id: 'build', name: 'التنفيذ', duration: 7 },
  { id: 'launch', name: 'الإطلاق', type: 'milestone' },
]

const dependencies: GanttDependency[] = [
  { id: '1', from: 'design', to: 'build' },
  { id: '2', from: 'build', to: 'launch' },
]
</script>

<template>
  <DirectionProvider initial-direction="rtl" :detect-direction="false">
    <Gantt
      dir="rtl"
      lang="ar"
      locale="ar"
      :first-weekday="0"
      :labels="labels"
      :default-data="{ tasks, dependencies }"
      :project="{ start: '2030-04-01' }"
      :columns="['name', 'start', 'end']"
      :grid-width="340"
      style="height: 320px"
    />
  </DirectionProvider>
</template>
