<script setup lang="ts">
import { ref } from 'vue'
import { Button, Group, Modal, Text } from '@mantine-vue/core'
import { Kanban, type KanbanOperation } from '@mantine-vue/kanban'
import { cards, columns, users } from './data'

const question = ref<((confirmed: boolean) => void) | null>(null)

function answer(confirmed: boolean) {
  question.value?.(confirmed)
  question.value = null
}

// Nothing changes until the promise is settled. Resolving with `false` cancels the change.
function beforeChange(operation: KanbanOperation) {
  const finishing =
    (operation.type === 'card:move' && operation.to.columnId === 'done') ||
    (operation.type === 'card:update' &&
      operation.updates.some(({ changes }) => changes.columnId === 'done'))

  if (!finishing) {
    return true
  }

  return new Promise<boolean>((resolve) => {
    question.value?.(false)
    question.value = resolve
  })
}
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :before-change="beforeChange"
    :compact-breakpoint="480"
    style="height: 480px"
  />
  <Modal :opened="question !== null" title="Finish the card?" centered @close="answer(false)">
    <Text size="sm">Move the selected work to Done?</Text>
    <Group justify="flex-end" mt="md">
      <Button variant="default" @click="answer(false)">Cancel</Button>
      <Button @click="answer(true)">Finish</Button>
    </Group>
  </Modal>
</template>
