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
    layout="compact"
    style="height: 600px"
  />
</template>
