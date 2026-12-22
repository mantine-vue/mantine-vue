<script setup lang="ts">
import { ref } from 'vue'
import { Switch } from '@mantine-vue/core'
import { createKanbanMemoryAdapter, Kanban } from '@mantine-vue/kanban'
import { columns, users } from './data'

const offline = ref(false)

const adapter = createKanbanMemoryAdapter({
  columns,
  users,
  cards: Array.from({ length: 400 }, (_, index) => ({
    id: String(index),
    columnId: columns[index % columns.length].id,
    title: `Ticket ${index + 1}`,
    assigneeIds: [users[index % users.length].id],
  })),
  latency: 400,
  pageSize: 25,
  onPersist: () => {
    if (offline.value) {
      throw new Error('The server cannot be reached')
    }
  },
})
</script>

<template>
  <Switch v-model:checked="offline" label="Let saving fail" mb="md" />
  <Kanban
    :adapter="adapter"
    :users="users"
    server-side
    :compact-breakpoint="480"
    style="height: 480px"
  />
</template>
