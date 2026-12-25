<script setup lang="ts">
import { Button, Group, Text } from '@mantine-vue/core'
import { formatGanttDate, Gantt, useGantt, type GanttOperation } from '@mantine-vue/gantt'
import { plan, project } from './data'

const gantt = useGantt({ defaultData: plan, project })

const addTraining = () =>
  gantt.addTask({ name: 'Training', duration: 2 }, { of: 'testing', placement: 'after' })

/** Several changes that are saved and undone together. */
function shortenDesign() {
  const operations: GanttOperation[] = [
    {
      type: 'task:update',
      updates: [
        { id: 'wireframes', changes: { duration: 4 } },
        { id: 'visuals', changes: { duration: 4 } },
      ],
    },
    { type: 'dependency:update', updates: [{ id: 'd6', changes: { lag: -1 } }] },
  ]

  return gantt.execute({ type: 'batch', operations })
}
</script>

<template>
  <Group mb="md">
    <Button @click="shortenDesign">Shorten the design</Button>
    <Button variant="default" @click="addTraining">Add a training</Button>
    <Button variant="default" :disabled="!gantt.canUndo.value" @click="gantt.undo">Undo</Button>
    <Text v-if="gantt.schedule.value.end" size="sm">
      Launch: {{ formatGanttDate(gantt.schedule.value.end) }}
    </Text>
  </Group>
  <Gantt :controller="gantt" :grid-width="300" style="height: 580px" />
</template>
