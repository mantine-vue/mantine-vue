<script setup lang="ts">
import { Kanban, type KanbanCardTemplate } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'

const templates: KanbanCardTemplate[] = [
  {
    id: 'bug',
    label: 'Bug report',
    description: 'Urgent, with steps to reproduce',
    card: {
      type: 'bug',
      priority: 'urgent',
      labelIds: ['bug'],
      description: 'Steps to reproduce:',
    },
  },
  {
    id: 'release',
    label: 'Release',
    card: () => ({
      checklist: ['Changelog', 'Tag', 'Announcement'].map((text) => ({
        id: text,
        text,
        done: false,
      })),
    }),
  },
]
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :current-user="users[0]"
    :templates="templates"
    :compact-breakpoint="480"
    style="height: 560px"
  />
</template>
