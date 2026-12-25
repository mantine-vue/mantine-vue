<script setup lang="ts">
import { Gantt, parseGanttDate } from '@mantine-vue/gantt'
import { plan, project } from './data'

const from = parseGanttDate('2030-03-13')!
const to = parseGanttDate('2030-03-27')!
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    :columns="['name']"
    :default-view="{ dayWidth: 22 }"
    :grid-width="220"
    style="height: 580px"
  >
    <template #timeline="{ axis, rowHeight, rowIndexes }">
      <svg
        v-if="rowIndexes.has('wireframes') && rowIndexes.has('visuals')"
        aria-hidden="true"
        :style="{ position: 'absolute', overflow: 'visible', pointerEvents: 'none' }"
      >
        <rect
          :x="axis.toX(from) - 6"
          :y="rowIndexes.get('wireframes')! * rowHeight + 2"
          :width="axis.toX(to) - axis.toX(from) + 12"
          :height="(rowIndexes.get('visuals')! - rowIndexes.get('wireframes')! + 1) * rowHeight - 4"
          rx="8"
          fill="none"
          stroke="var(--mantine-color-orange-6)"
          stroke-dasharray="6 4"
          stroke-width="2"
        />
      </svg>
    </template>
  </Gantt>
</template>
