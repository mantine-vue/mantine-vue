<script setup lang="ts">
import { Kanban } from '@mantine-vue/kanban'
import { columns, labels, users } from './data'

const cards = Array.from({ length: 10_000 }, (_, index) => ({
  id: String(index),
  columnId: columns[index % columns.length].id,
  title: `Card ${(index + 1).toLocaleString('en')}`,
  labelIds: index % 3 === 0 ? [labels[index % labels.length].id] : [],
  assigneeIds: [users[index % users.length].id],
}))
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :compact-breakpoint="480"
    style="height: 560px"
  />
</template>
