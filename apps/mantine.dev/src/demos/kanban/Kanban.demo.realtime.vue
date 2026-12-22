<script setup lang="ts">
import { Button, Group } from '@mantine-vue/core'
import { createKanbanMemoryAdapter, Kanban } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'

const adapter = createKanbanMemoryAdapter({ cards, columns })
let count = 0

// `emit` stands in for the messages of a WebSocket or an event stream.
function moveSomething() {
  const board = adapter.getBoard()
  if (!board.cards.length || !board.columns.length) {
    return
  }

  const card = board.cards[count % board.cards.length]
  const index = board.columns.findIndex((column) => column.id === card.columnId)
  const { id: columnId } = board.columns[(index + 1) % board.columns.length]

  count += 1
  adapter.emit({ type: 'card:upsert', card: { ...card, columnId }, beforeId: null })
}

function addSomething() {
  const column = adapter.getBoard().columns[0]

  if (!column) {
    return
  }

  count += 1
  adapter.emit({
    type: 'card:upsert',
    card: { id: `new-${count}`, columnId: column.id, title: `Card ${count} of a colleague` },
    beforeId: null,
  })
}
</script>

<template>
  <Group mb="md">
    <Button variant="default" @click="moveSomething">A colleague moves a card</Button>
    <Button variant="default" @click="addSomething">A colleague adds a card</Button>
  </Group>
  <Kanban
    :adapter="adapter"
    :users="users"
    :label-options="labels"
    :compact-breakpoint="480"
    style="height: 520px"
  />
</template>
