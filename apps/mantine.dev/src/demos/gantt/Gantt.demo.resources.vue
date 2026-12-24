<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Button, Group } from '@mantine-vue/core'
import { Gantt, type GanttExposed } from '@mantine-vue/gantt'
import { dependencies, project, resources, tasks } from './data'

const gantt = useTemplateRef<GanttExposed>('gantt')

// Cleo works on the front end and the content at the same time.
const assignments = [
  { id: '1', taskId: 'wireframes', resourceId: 'ben' },
  { id: '2', taskId: 'visuals', resourceId: 'ben' },
  { id: '3', taskId: 'cms', resourceId: 'ben' },
  { id: '4', taskId: 'frontend', resourceId: 'cleo' },
  { id: '5', taskId: 'content', resourceId: 'cleo', units: 50 },
  { id: '6', taskId: 'testing', resourceId: 'ada' },
]
</script>

<template>
  <Group mb="md">
    <Button @click="gantt?.controller.levelResources()">Level the resources</Button>
    <Button variant="default" @click="gantt?.controller.clearLeveling()">Clear the leveling</Button>
  </Group>
  <Gantt
    ref="gantt"
    :default-data="{ tasks, dependencies, resources, assignments }"
    :project="project"
    :columns="['name', 'resources']"
    :default-view="{ panel: 'utilization', dayWidth: 34 }"
    :panel-height="170"
    initial-date="2030-03-13"
    :grid-width="300"
    style="height: 620px"
  />
</template>
