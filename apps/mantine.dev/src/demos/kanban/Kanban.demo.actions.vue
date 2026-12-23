<script setup lang="ts">
import { ref } from 'vue'
import { Text } from '@mantine-vue/core'
import { DEFAULT_CARD_MENU, Kanban, type KanbanAction } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'

const message = ref('Open the menu of a card, or press S while it is focused.')

const actions: KanbanAction[] = [
  {
    id: 'share',
    label: ({ cards: selected }) =>
      selected.length > 1 ? `Share ${selected.length} cards` : 'Share',
    icon: 'link',
    shortcutLabel: 'S',
    enabled: ({ cards: selected }) => selected.length > 0,
    run: ({ cards: selected }) => {
      message.value = `Shared: ${selected.map((card) => card.title).join(', ')}`
    },
  },
]
</script>

<template>
  <Text size="sm" mb="md" aria-live="polite">{{ message }}</Text>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :label-options="labels"
    :actions="actions"
    :card-menu="['share', 'divider', ...DEFAULT_CARD_MENU]"
    :selection-actions="['share', 'moveTo', 'delete']"
    :shortcuts="{ share: 'S' }"
    :compact-breakpoint="480"
    style="height: 520px"
  />
</template>
