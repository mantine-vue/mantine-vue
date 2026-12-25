<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { Button, Group, Modal, Text } from '@mantine-vue/core'
import type { GanttConfirmRequest } from '../../composables/use-gantt-ui'
import { useGanttContext } from '../../Gantt.context'

defineOptions({ name: 'GanttDialogs' })

const { labels, ui, getStyles } = useGanttContext()

/** Keeps the texts while the dialog fades out. */
const request = shallowRef<GanttConfirmRequest | null>(null)

watch(ui.confirmation, (value) => {
  request.value = value ?? request.value
})

const close = () => {
  ui.confirmation.value = null
}

function confirm() {
  const { value } = ui.confirmation

  close()
  value?.onConfirm()
}
</script>

<template>
  <Modal
    v-bind="getStyles('portal')"
    :opened="!!ui.confirmation.value"
    :title="request?.title"
    :close-button-props="{ 'aria-label': labels.close }"
    size="sm"
    centered
    @close="close"
  >
    <Text size="sm">{{ request?.message }}</Text>
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" size="sm" data-autofocus @click="close">{{ labels.cancel }}</Button>
      <Button color="red" size="sm" @click="confirm">{{ request?.confirmLabel }}</Button>
    </Group>
  </Modal>
</template>
