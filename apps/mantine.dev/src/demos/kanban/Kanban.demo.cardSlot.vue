<script setup lang="ts">
import { Avatar, Group, Progress, Text } from '@mantine-vue/core'
import { Kanban, type KanbanCard } from '@mantine-vue/kanban'

interface Course {
  teacher: string
  seats: number
  taken: number
}

const columns = [
  { id: 'draft', title: 'Draft' },
  { id: 'open', title: 'Open for booking', color: 'teal' },
  { id: 'closed', title: 'Closed' },
]

const cards: KanbanCard<Course>[] = [
  {
    id: '1',
    columnId: 'open',
    title: 'Watercolor basics',
    data: { teacher: 'Ida Holm', seats: 12, taken: 9 },
  },
  {
    id: '2',
    columnId: 'open',
    title: 'Pottery weekend',
    data: { teacher: 'Sam Reed', seats: 8, taken: 3 },
  },
  {
    id: '3',
    columnId: 'draft',
    title: 'Life drawing',
    data: { teacher: 'Ida Holm', seats: 10, taken: 0 },
  },
]
</script>

<template>
  <Kanban
    :default-cards="cards"
    :sections="{ addCard: false }"
    :default-columns="columns"
    :compact-breakpoint="480"
    style="height: 440px"
  >
    <template #card="{ card }">
      <Group gap="xs" wrap="nowrap">
        <Avatar :name="card.data?.teacher" size="sm" />
        <div>
          <Text fw="600" size="sm">{{ card.title }}</Text>
          <Text size="xs">{{ card.data?.teacher }}</Text>
        </div>
      </Group>
      <Progress
        :value="((card.data?.taken ?? 0) / (card.data?.seats ?? 1)) * 100"
        :aria-label="`Booked seats of ${card.title}`"
        size="sm"
        mt="sm"
      />
      <Text size="xs" mt="4">{{ card.data?.taken }} of {{ card.data?.seats }} seats booked</Text>
    </template>
  </Kanban>
</template>
