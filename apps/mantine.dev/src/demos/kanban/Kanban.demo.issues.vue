<script setup lang="ts">
import {
  createKanbanMemoryAdapter,
  Kanban,
  type KanbanCard,
  type KanbanColumn,
} from '@mantine-vue/kanban'
import { labels, users } from './data'

const columns: KanbanColumn[] = [
  { id: 'triage', title: 'Triage', color: 'red' },
  { id: 'open', title: 'Open' },
  { id: 'fixing', title: 'Fixing', color: 'blue', limit: { max: 4, scope: 'cell' } },
  { id: 'closed', title: 'Closed', color: 'green', done: true, keys: ['wontfix', 'duplicate'] },
]

const titles = [
  'Crash when a file is dropped twice',
  'Wrong total in the footer',
  'Search ignores accents',
  'Tooltip stays open',
  'Export contains empty rows',
  'Slow start on older phones',
]

const issues: KanbanCard[] = Array.from({ length: 180 }, (_, index) => ({
  id: `${index + 1}`,
  columnId: ['triage', 'open', 'open', 'fixing', 'closed', 'wontfix'][index % 6],
  title: `#${index + 1} ${titles[index % titles.length]}`,
  type: index % 4 === 0 ? 'feature' : 'bug',
  priority: ['urgent', 'high', 'medium', 'low'][index % 4],
  labelIds: index % 4 === 0 ? ['backend'] : ['bug'],
  assigneeIds: index % 5 === 0 ? [] : [users[index % users.length].id],
  votes: index % 7 === 0 ? ['ann', 'cleo'] : [],
}))

const adapter = createKanbanMemoryAdapter({
  cards: issues,
  columns,
  users,
  labelOptions: labels,
  latency: 250,
  pageSize: 20,
})
</script>

<template>
  <Kanban
    aria-label="Issues"
    :adapter="adapter"
    server-side
    :users="users"
    :label-options="labels"
    :current-user="users[1]"
    :card-fields="['title', 'labels', 'priority', 'votes', 'assignees']"
    :templates="[
      {
        id: 'bug',
        label: 'Bug',
        card: { type: 'bug', labelIds: ['bug'], description: 'Steps to reproduce:' },
      },
      { id: 'feature', label: 'Feature request', card: { type: 'feature' } },
    ]"
    :views="[
      { id: 'all', label: 'All issues', state: {} },
      { id: 'bugs', label: 'Bugs', state: { filters: { types: ['bug'] } } },
      { id: 'mine', label: 'Mine', state: { filters: { assigneeIds: ['bob'] } } },
    ]"
    density="compact"
    :compact-breakpoint="480"
    style="height: 600px"
  />
</template>
