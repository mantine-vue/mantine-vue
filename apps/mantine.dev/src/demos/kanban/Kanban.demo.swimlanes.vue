<script setup lang="ts">
import { Kanban, type KanbanCard, type KanbanSwimlane } from '@mantine-vue/kanban'
import { columns, users } from './data'

const swimlanes: KanbanSwimlane[] = [
  { id: 'web', title: 'Web', color: 'blue' },
  { id: 'mobile', title: 'Mobile' },
  // Swimlanes nest. Only the innermost ones hold cards.
  { id: 'ios', title: 'iOS', parentId: 'mobile', color: 'grape' },
  { id: 'android', title: 'Android', parentId: 'mobile', color: 'teal', limit: { max: 2 } },
]

const cards: KanbanCard[] = [
  { id: '1', columnId: 'todo', swimlaneId: 'web', title: 'Dark mode', assigneeIds: ['ann'] },
  { id: '2', columnId: 'doing', swimlaneId: 'web', title: 'New navigation' },
  { id: '3', columnId: 'todo', swimlaneId: 'ios', title: 'Widgets', assigneeIds: ['cleo'] },
  { id: '4', columnId: 'todo', swimlaneId: 'android', title: 'Predictive back' },
  { id: '5', columnId: 'review', swimlaneId: 'android', title: 'Tablet layout' },
]
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :default-swimlanes="swimlanes"
    :users="users"
    :sections="{ addSwimlane: true, addColumn: true }"
    :compact-breakpoint="480"
    style="height: 560px"
  />
</template>
