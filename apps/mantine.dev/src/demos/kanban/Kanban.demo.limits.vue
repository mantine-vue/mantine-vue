<script setup lang="ts">
import { Kanban, type KanbanAggregation, type KanbanColumn } from '@mantine-vue/kanban'

interface Task {
  points: number
}

const sumPoints = (cards: { data?: Task }[]) =>
  cards.reduce((total, card) => total + (card.data?.points ?? 0), 0)

const columns: KanbanColumn[] = [
  { id: 'ready', title: 'Ready', limit: { min: 2 } },
  { id: 'doing', title: 'Doing', color: 'blue', limit: { max: 2, mode: 'strict' } },
  { id: 'test', title: 'Test', color: 'grape', limit: { max: 8, measure: sumPoints } },
  { id: 'done', title: 'Done', color: 'green', done: true },
]

const cards = [
  { id: '1', columnId: 'ready', title: 'Payment reminders', data: { points: 5 } },
  { id: '2', columnId: 'doing', title: 'Invoice layout', data: { points: 3 } },
  { id: '3', columnId: 'doing', title: 'Tax rates', data: { points: 2 } },
  { id: '4', columnId: 'test', title: 'Currency rounding', data: { points: 8 } },
  { id: '5', columnId: 'test', title: 'Credit notes', data: { points: 3 } },
]

const aggregations: KanbanAggregation<Task>[] = [
  { id: 'points', label: 'Points', type: 'sum', field: 'data.points' },
]
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :aggregations="aggregations"
    :card-fields="['title', { name: 'data.points', label: 'Points' }]"
    :compact-breakpoint="480"
    style="height: 480px"
  />
</template>
