<script setup lang="ts">
import { Kanban, type KanbanGrouping, type KanbanView } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'

const views: KanbanView[] = [
  { id: 'all', label: 'Everything', state: {} },
  { id: 'people', label: 'By assignee', state: { groupBy: ['assignee'] } },
  {
    id: 'urgent',
    label: 'Important first',
    state: {
      filters: { priorities: ['urgent', 'high'] },
      sort: { field: 'priority', direction: 'desc' },
      hiddenColumns: ['done'],
    },
  },
]

const groupings: KanbanGrouping[] = [
  {
    id: 'deadline',
    label: 'Deadline',
    getKey: (card) => (card.dueDate ? 'scheduled' : null),
    getTitle: (key) => (key ? 'With a deadline' : 'Without a deadline'),
  },
]
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :views="views"
    :groupings="groupings"
    persist-key="docs-kanban-views"
    :compact-breakpoint="480"
    style="height: 560px"
  />
</template>
