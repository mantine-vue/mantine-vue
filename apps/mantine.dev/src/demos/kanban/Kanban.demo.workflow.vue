<script setup lang="ts">
import {
  createDependencyRule,
  Kanban,
  type KanbanRule,
  type KanbanTransition,
} from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'

const transitions: KanbanTransition[] = [
  { from: 'todo', to: 'doing', requiredFields: ['assigneeIds'] },
  { from: 'doing', to: ['todo', 'review'] },
  { from: 'review', to: 'doing' },
  {
    from: 'review',
    to: 'done',
    roles: ['manager'],
    message: 'Only managers can finish cards.',
  },
]

const rules: KanbanRule[] = [
  createDependencyRule(),
  // Automations belong to the same undo step as the change.
  {
    id: 'progress',
    effect: ({ card, previous }) =>
      card.columnId !== previous?.columnId && card.columnId === 'review' ? { progress: 100 } : null,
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
    :transitions="transitions"
    :rules="rules"
    :compact-breakpoint="480"
    style="height: 560px"
  />
</template>
