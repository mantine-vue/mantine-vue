<script setup lang="ts">
import { computed, ref } from 'vue'
import { SegmentedControl, Text } from '@mantine-vue/core'
import { createRolePermissions, Kanban } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'

const userId = ref('bob')
const currentUser = computed(() => users.find((user) => user.id === userId.value)!)

const permissions = createRolePermissions({
  manager: '*',
  member: [
    'card:create',
    'card:comment',
    {
      action: ['card:update', 'card:move'],
      when: ({ card, user }) => !!user && !!card?.assigneeIds?.includes(user.id),
    },
  ],
  viewer: [],
})
</script>

<template>
  <SegmentedControl
    v-model="userId"
    :data="users.map((user) => ({ value: user.id, label: `${user.name} (${user.roles?.[0]})` }))"
    style="margin-bottom: var(--mantine-spacing-xs)"
  />
  <Text size="sm" mb="md">Members can only move and edit cards that are assigned to them.</Text>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :current-user="currentUser"
    :permissions="permissions"
    :history-limit="0"
    :compact-breakpoint="480"
    style="height: 520px"
  />
</template>
