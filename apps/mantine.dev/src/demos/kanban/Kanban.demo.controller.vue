<script setup lang="ts">
import { Button, Group, Text } from '@mantine-vue/core'
import { Kanban, useKanban } from '@mantine-vue/kanban'
import { cards, columns, labels, users } from './data'

const board = useKanban({
  defaultCards: cards,
  defaultColumns: columns,
  users,
  labelOptions: labels,
  currentUser: users[0],
})

const addCard = () => board.addCard({ columnId: 'todo', title: 'Added from outside' })

const finishReviews = () =>
  board.batch(() => {
    const ids = board.getColumnCards('review').map((card) => card.id)

    void board.moveCards(ids, { columnId: 'done' })
    void board.updateCards(ids.map((id) => ({ id, changes: { progress: 100 } })))
  })
</script>

<template>
  <Group mb="md">
    <Button @click="addCard">Add a card</Button>
    <Button
      variant="default"
      :disabled="board.getColumnCards('review').length === 0"
      @click="finishReviews"
    >
      Finish reviews
    </Button>
    <Button variant="default" :disabled="!board.canUndo.value" @click="board.undo">Undo</Button>
    <Text size="sm">{{ board.cards.value.length }} cards</Text>
  </Group>
  <Kanban :controller="board" :compact-breakpoint="480" style="height: 520px" />
</template>
