<script setup lang="ts">
import { ActionIcon, Group } from '@mantine-vue/core'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'

defineOptions({ name: 'GanttHistoryControls' })

const { controller, labels } = useGanttContext()
</script>

<template>
  <Group gap="2" wrap="nowrap">
    <ActionIcon
      variant="subtle"
      color="gray"
      size="30"
      :disabled="!controller.canUndo.value"
      :aria-label="labels.undo"
      :title="labels.undo"
      @click="controller.undo()"
    >
      <GanttActionIcon icon="undo" />
    </ActionIcon>
    <ActionIcon
      variant="subtle"
      color="gray"
      size="30"
      :disabled="!controller.canRedo.value"
      :aria-label="labels.redo"
      :title="labels.redo"
      @click="controller.redo()"
    >
      <GanttActionIcon icon="redo" />
    </ActionIcon>
  </Group>
</template>
