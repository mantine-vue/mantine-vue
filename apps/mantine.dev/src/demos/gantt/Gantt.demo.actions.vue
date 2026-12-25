<script setup lang="ts">
import { ref } from 'vue'
import { Text } from '@mantine-vue/core'
import { DEFAULT_TASK_MENU, Gantt, type GanttAction } from '@mantine-vue/gantt'
import { plan, project } from './data'

const message = ref('Open the menu of a task, or press Alt + F while a row is focused.')

const actions: GanttAction[] = [
  {
    id: 'finish',
    label: ({ tasks }) => (tasks.length > 1 ? `Finish ${tasks.length} tasks` : 'Finish'),
    icon: 'check',
    shortcutLabel: 'Alt + F',
    enabled: ({ tasks }) => tasks.some(({ progress }) => progress !== 100),
    run: async ({ controller, tasks }) => {
      const { ok } = await controller.updateTasks(
        tasks.map(({ id }) => id),
        { progress: 100 },
      )

      message.value = ok ? `Finished: ${tasks.map(({ name }) => name).join(', ')}` : 'Not possible'
    },
  },
]
</script>

<template>
  <Text size="sm" mb="md" aria-live="polite">{{ message }}</Text>
  <Gantt
    :default-data="plan"
    :project="project"
    :actions="actions"
    :task-menu="['finish', 'divider', ...DEFAULT_TASK_MENU]"
    :selection-actions="['finish', 'link', 'delete']"
    :shortcuts="{ finish: 'alt+F' }"
    :grid-width="300"
    style="height: 580px"
  />
</template>
