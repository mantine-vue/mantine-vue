<script setup lang="ts">
import { Gantt, type GanttMarker, type GanttTimeRange } from '@mantine-vue/gantt'
import { plan, project } from './data'

const markers: GanttMarker[] = [
  { id: 'board', date: '2030-03-28', label: 'Board meeting', color: 'grape' },
]

const timeRanges: GanttTimeRange[] = [
  { id: 'freeze', start: '2030-04-08', end: '2030-04-12', label: 'Code freeze', color: 'orange' },
]
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    :markers="markers"
    :time-ranges="timeRanges"
    :default-view="{ features: { progressLine: true }, layout: 'timeline', dayWidth: 24 }"
    style="height: 600px"
  />
</template>
