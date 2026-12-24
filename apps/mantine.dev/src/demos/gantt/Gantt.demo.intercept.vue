<script setup lang="ts">
import { ref } from 'vue'
import { Button, Group, Modal, Text } from '@mantine-vue/core'
import { Gantt, type GanttInterceptor } from '@mantine-vue/gantt'
import { plan, project } from './data'

const question = ref<{ text: string; answer: (allowed: boolean) => void } | null>(null)

const beforeChange: GanttInterceptor = (operation) => {
  if (operation.type !== 'task:update' || !operation.updates.some(({ id }) => id === 'launch')) {
    return true
  }

  return new Promise<boolean>((resolve) => {
    question.value = { text: 'The launch was announced. Change it anyway?', answer: resolve }
  })
}

function answer(allowed: boolean) {
  question.value?.answer(allowed)
  question.value = null
}
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    :before-change="beforeChange"
    :grid-width="300"
    style="height: 580px"
  />
  <Modal :opened="question !== null" title="Change the launch" @close="answer(false)">
    <Text>{{ question?.text }}</Text>
    <Group justify="flex-end" mt="md">
      <Button variant="default" @click="answer(false)">Keep it</Button>
      <Button color="red" @click="answer(true)">Change it</Button>
    </Group>
  </Modal>
</template>
