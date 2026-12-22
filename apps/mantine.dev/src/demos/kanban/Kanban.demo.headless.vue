<script setup lang="ts">
import { ActionIcon, Card, Group, SimpleGrid, Text, Title } from '@mantine-vue/core'
import { ROOT_LANE_ID, useKanban } from '@mantine-vue/kanban'
import { cards, columns } from './data'

const board = useKanban({ defaultCards: cards, defaultColumns: columns })

const move = (id: string, columnIndex: number, step: number) =>
  board.moveCards(id, { columnId: board.columns.value[columnIndex + step].id })
</script>

<template>
  <SimpleGrid :cols="{ base: 1, sm: 2, lg: 4 }">
    <section v-for="(column, index) in board.columns.value" :key="column.id">
      <Title :order="4" mb="xs">{{ column.title }}</Title>
      <Card
        v-for="card in board.getCellCards(ROOT_LANE_ID, column.id)"
        :key="card.id"
        with-border
        padding="xs"
        mb="xs"
      >
        <Text size="sm">{{ card.title }}</Text>
        <Group gap="xs" mt="xs">
          <ActionIcon
            variant="default"
            :disabled="index === 0"
            :aria-label="`Move ${card.title} back`"
            @click="move(card.id, index, -1)"
          >
            ←
          </ActionIcon>
          <ActionIcon
            variant="default"
            :disabled="index === board.columns.value.length - 1"
            :aria-label="`Move ${card.title} forward`"
            @click="move(card.id, index, 1)"
          >
            →
          </ActionIcon>
        </Group>
      </Card>
    </section>
  </SimpleGrid>
</template>
