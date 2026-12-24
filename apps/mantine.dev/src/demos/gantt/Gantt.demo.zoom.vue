<script setup lang="ts">
import { ref } from 'vue'
import { SegmentedControl, Slider, Stack } from '@mantine-vue/core'
import { Gantt, type GanttZoomLevel } from '@mantine-vue/gantt'
import { plan, project } from './data'

const zoomLevels: GanttZoomLevel[] = [
  {
    id: 'plan',
    label: 'Quarters',
    dayWidth: 4,
    scales: [{ unit: 'quarter' }, { unit: 'month', format: { month: 'long' } }],
  },
  {
    id: 'sprints',
    label: 'Sprints',
    dayWidth: 12,
    scales: [
      { unit: 'month', format: { month: 'long', year: 'numeric' } },
      { unit: 'week', step: 2 },
      { unit: 'week', format: { day: 'numeric', month: 'short' } },
    ],
  },
  {
    id: 'shifts',
    label: 'Shifts',
    dayWidth: 120,
    scales: [
      { unit: 'day', format: { weekday: 'long', day: 'numeric', month: 'long' } },
      { unit: 'hour', step: 6, format: { hour: '2-digit', hourCycle: 'h23' } },
    ],
  },
]

const dayWidth = ref(12)
</script>

<template>
  <Stack mb="md">
    <div role="group" aria-label="Zoom level">
      <SegmentedControl
        :model-value="String(dayWidth)"
        :data="zoomLevels.map((level) => ({ value: String(level.dayWidth), label: level.label! }))"
        @update:model-value="(value: string) => (dayWidth = Number(value))"
      />
    </div>
    <Slider v-model="dayWidth" :min="4" :max="160" thumb-label="Width of a day" />
  </Stack>
  <Gantt
    v-model:day-width="dayWidth"
    :default-data="plan"
    :project="project"
    :zoom-levels="zoomLevels"
    :header-height="72"
    :columns="['name']"
    :grid-width="220"
    style="height: 560px"
  />
</template>
