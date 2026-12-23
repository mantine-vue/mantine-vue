<script setup lang="ts">
import {
  createDependencyRule,
  Kanban,
  type KanbanCard,
  type KanbanColumn,
  type KanbanView,
} from '@mantine-vue/kanban'
import { labels, users } from './data'

const columns: KanbanColumn[] = [
  { id: 'backlog', title: 'Backlog' },
  { id: 'doing', title: 'In progress', color: 'blue', limit: { max: 2 } },
  { id: 'done', title: 'Done', color: 'green', done: true },
]

const cards: KanbanCard[] = [
  {
    id: 'launch',
    columnId: 'backlog',
    title: 'Launch the new website',
    type: 'milestone',
    color: 'violet',
    dueDate: '2030-06-01',
    dependencies: [
      { cardId: 'content', type: 'blocked-by' },
      { cardId: 'design', type: 'blocked-by' },
    ],
  },
  {
    id: 'content',
    columnId: 'backlog',
    title: 'Write the content',
    parentId: 'launch',
    assigneeIds: ['cleo'],
    labelIds: ['docs'],
    startDate: '2030-04-01',
    dueDate: '2030-04-20',
  },
  {
    id: 'design',
    columnId: 'doing',
    title: 'Design system',
    parentId: 'launch',
    priority: 'high',
    assigneeIds: ['ann'],
    labelIds: ['design'],
    progress: 60,
    checklist: [
      { id: '1', text: 'Colors', done: true },
      { id: '2', text: 'Typography', done: true },
      { id: '3', text: 'Icons', done: false },
    ],
  },
  { id: 'kickoff', columnId: 'done', title: 'Kick-off meeting', assigneeIds: ['ann', 'bob'] },
]

const views: KanbanView[] = [
  { id: 'board', label: 'Board', state: {} },
  { id: 'team', label: 'Team', state: { groupBy: ['assignee'] } },
  { id: 'type', label: 'Type and priority', state: { groupBy: ['type', 'priority'] } },
  { id: 'blocked', label: 'Blocked', state: { filters: { blocked: true } } },
]
</script>

<template>
  <Kanban
    aria-label="Website relaunch"
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :current-user="users[0]"
    :views="views"
    :rules="[createDependencyRule({ message: 'Finish what blocks this card first.' })]"
    :sections="{ addColumn: true }"
    :compact-breakpoint="480"
    style="height: 600px"
  />
</template>
