<script setup lang="ts">
import { Badge, Group, Text } from '@mantine-vue/core'
import { Kanban, type KanbanExternalDrop } from '@mantine-vue/kanban'
import { columns } from './data'

const TYPE = 'application/x-request'
const requests = ['Export as PDF', 'Two-factor login', 'Weekly digest']

const onDragStart = (event: DragEvent, title: string) => event.dataTransfer?.setData(TYPE, title)

const externalDrop: KanbanExternalDrop = {
  accept: (event) => !!event.dataTransfer?.types.includes(TYPE),
  getCards: (event) => [{ title: event.dataTransfer!.getData(TYPE), type: 'request' }],
}
</script>

<template>
  <Text size="sm" mb="xs">Drag a request into a column:</Text>
  <Group gap="xs" mb="md">
    <Badge
      v-for="title in requests"
      :key="title"
      draggable="true"
      variant="default"
      size="lg"
      tt="none"
      style="cursor: grab"
      @dragstart="onDragStart($event, title)"
    >
      {{ title }}
    </Badge>
  </Group>
  <Kanban
    :default-cards="[]"
    :default-columns="columns"
    :external-drop="externalDrop"
    :sections="{ toolbar: false }"
    :compact-breakpoint="480"
    style="height: 320px"
  />
</template>
