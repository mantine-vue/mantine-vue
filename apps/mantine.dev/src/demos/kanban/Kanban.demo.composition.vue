<script setup lang="ts">
import { Group, Paper, Text, Title } from '@mantine-vue/core'
import { Kanban } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :current-user="users[0]"
    :compact-breakpoint="480"
    style="height: 640px"
  >
    <template #default="{ controller }">
      <Group justify="space-between" mb="md">
        <div>
          <Title :order="3">Website relaunch</Title>
          <Text size="sm">{{ controller.visibleCards.value.length }} cards</Text>
        </div>
        <Group gap="xs">
          <Kanban.Search />
          <Kanban.Filters />
          <Kanban.HistoryControls />
        </Group>
      </Group>
      <Kanban.Board />
      <Kanban.SelectionBar />
      <Paper with-border p="sm" mt="md" style="max-height: 160px; overflow: auto">
        <Kanban.ActivityFeed />
      </Paper>
    </template>
  </Kanban>
</template>
