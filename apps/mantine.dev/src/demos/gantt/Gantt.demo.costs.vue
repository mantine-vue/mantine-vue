<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { SimpleGrid, Text } from '@mantine-vue/core'
import { Gantt, getEarnedValue, type GanttExposed } from '@mantine-vue/gantt'
import { plan, project } from './data'

const gantt = useTemplateRef<GanttExposed>('gantt')
const currency = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

const figures = computed(() => {
  const controller = gantt.value?.controller

  if (!controller || controller.statusDate.value === null) {
    return []
  }

  const { plannedValue, earnedValue, actualCost, estimateAtCompletion } = getEarnedValue(
    controller.data.value,
    controller.schedule.value,
    { date: controller.statusDate.value },
  )

  return [
    ['Planned value', plannedValue],
    ['Earned value', earnedValue],
    ['Actual cost', actualCost],
    ['Estimate at completion', estimateAtCompletion],
  ] as const
})
</script>

<template>
  <SimpleGrid :cols="{ base: 2, sm: 4 }" mb="md">
    <div v-for="[label, value] in figures" :key="label">
      <Text size="sm" c="dimmed">{{ label }}</Text>
      <Text fw="600">{{ currency.format(value) }}</Text>
    </div>
  </SimpleGrid>
  <Gantt
    ref="gantt"
    :default-data="plan"
    :project="{ ...project, budget: 40000 }"
    currency="EUR"
    :columns="['name', 'cost', 'actualCost', 'budget']"
    :default-view="{ panel: 's-curve', dayWidth: 14 }"
    :grid-width="380"
    style="height: 680px"
  />
</template>
