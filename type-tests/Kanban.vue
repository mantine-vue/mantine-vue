<script setup lang="ts">
import { ref } from 'vue'
import { Kanban, type KanbanCard, type KanbanColumn } from '@mantine-vue/kanban'

interface Deal {
  amount: number
}

const cards = ref<KanbanCard<Deal>[]>([])
const columns = ref<KanbanColumn[]>([])
const total = ref(0)

const onOpen = (card: KanbanCard<Deal>) => {
  total.value = card.data?.amount ?? 0
}
</script>

<template>
  <Kanban
    aria-label="Deals"
    dir="rtl"
    lang="ar"
    v-model:cards="cards"
    v-model:columns="columns"
    radius="md"
    @card-open="onOpen"
  >
    <template #card="{ card, controller }">
      {{ card.data?.amount.toFixed(2) }} {{ controller.cards.value.length }}
    </template>
    <template #columnHeader="{ column, status }">{{ column.title }} {{ status.count }}</template>
  </Kanban>

  <!-- @vue-expect-error not a radius the board knows how to use -->
  <Kanban :cards="cards" :radius="{}" />

  <Kanban :default-cards="cards">
    <Kanban.Toolbar />
    <Kanban.Board />
  </Kanban>
</template>
