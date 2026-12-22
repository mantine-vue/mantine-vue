<script setup lang="ts">
import { ActionIcon, Group } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'

defineOptions({ name: 'KanbanHistoryControls' })

const { controller, labels } = useKanbanContext()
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
      <KanbanActionIcon icon="undo" />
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
      <KanbanActionIcon icon="redo" />
    </ActionIcon>
  </Group>
</template>
