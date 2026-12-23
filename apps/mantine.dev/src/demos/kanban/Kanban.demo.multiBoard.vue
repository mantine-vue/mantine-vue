<script setup lang="ts">
import { Stack } from '@mantine-vue/core'
import { Kanban, type KanbanCard } from '@mantine-vue/kanban'
import { columns } from './data'

const teamCards: KanbanCard[] = [
  { id: '1', columnId: 'todo', title: 'Drag me to the other board' },
  { id: '2', columnId: 'doing', title: 'Or select several of us', labelIds: [] },
  { id: '3', columnId: 'doing', title: 'With Ctrl or Shift' },
]

const personalColumns = [
  { id: 'today', title: 'Today' },
  { id: 'later', title: 'Later' },
]

const mapIncomingCard = (card: KanbanCard) => ({ ...card, color: 'grape' })
</script>

<template>
  <Stack>
    <Kanban
      aria-label="Team"
      :default-cards="teamCards"
      :default-columns="columns"
      :sections="{ toolbar: false }"
      drag-group="tasks"
      :compact-breakpoint="480"
      style="height: 300px"
    />
    <Kanban
      aria-label="Personal"
      :default-cards="[]"
      :default-columns="personalColumns"
      :sections="{ toolbar: false }"
      drag-group="tasks"
      :map-incoming-card="mapIncomingCard"
      :compact-breakpoint="480"
      fluid-columns
      style="height: 240px"
    />
  </Stack>
</template>
