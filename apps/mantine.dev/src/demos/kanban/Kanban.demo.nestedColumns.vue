<script setup lang="ts">
import { Kanban, type KanbanColumn } from '@mantine-vue/kanban'
import { cards, labels, users } from './data'

const columns: KanbanColumn[] = [
  // Cards with the status `backlog` or `todo` are shown here. Dropped cards get `todo`.
  { id: 'todo', title: 'Planned', keys: ['backlog'] },
  { id: 'development', title: 'Development', color: 'blue', limit: { max: 3 } },
  { id: 'doing', title: 'Coding', parentId: 'development' },
  { id: 'review', title: 'Review', parentId: 'development' },
  { id: 'done', title: 'Done', color: 'green', done: true },
]
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :compact-breakpoint="480"
    style="height: 520px"
  />
</template>
