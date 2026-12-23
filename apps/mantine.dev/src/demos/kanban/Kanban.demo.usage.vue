<script setup lang="ts">
import { ref } from 'vue'
import { Kanban, type KanbanCard, type KanbanColumn } from '@mantine-vue/kanban'

const columns = ref<KanbanColumn[]>([
  { id: 'todo', title: 'To do' },
  { id: 'doing', title: 'In progress' },
  { id: 'done', title: 'Done', done: true },
])

const cards = ref<KanbanCard[]>([
  { id: '1', columnId: 'todo', title: 'Write the brief', priority: 'high' },
  { id: '2', columnId: 'todo', title: 'Invite the team' },
  { id: '3', columnId: 'doing', title: 'Design the landing page', dueDate: '2030-04-12' },
  { id: '4', columnId: 'done', title: 'Book the venue' },
])
</script>

<template>
  <Kanban
    v-model:cards="cards"
    v-model:columns="columns"
    :compact-breakpoint="480"
    style="height: 480px"
  />
</template>
