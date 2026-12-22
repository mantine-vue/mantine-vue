<script setup lang="ts">
import { Kanban } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    color="violet"
    radius="lg"
    density="comfortable"
    :classNames="{ card: 'demoCard' }"
    :styles="{
      cell: { backgroundColor: 'transparent' },
      columnHeader: { backgroundColor: 'transparent' },
      columnTitle: { textTransform: 'uppercase', letterSpacing: '0.04em' },
    }"
    :compact-breakpoint="480"
    style="height: 560px"
  />
</template>

<style>
.demoCard:hover {
  box-shadow: var(--mantine-shadow-md);
}
</style>
