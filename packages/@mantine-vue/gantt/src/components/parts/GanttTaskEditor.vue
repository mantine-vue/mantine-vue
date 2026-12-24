<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Drawer, Modal } from '@mantine-vue/core'
import { useGanttContext } from '../../Gantt.context'
import GanttTaskForm from './GanttTaskForm.vue'

defineOptions({ name: 'GanttTaskEditor' })

const { controller, labels, config, ui, viewport, compact, getStyles } = useGanttContext()

const state = ui.editor
const isDirty = ref(false)

const isModal = computed(() => config.value.editor === 'modal')
const title = computed(() => {
  if (state.value?.mode !== 'edit') {
    return labels.value.createTask
  }

  return controller.getScheduled(state.value.taskId)?.isMilestone
    ? labels.value.editMilestone
    : labels.value.editTask
})
const attrs = computed(() =>
  isModal.value
    ? { size: 640, fullScreen: compact.value }
    : { size: compact.value ? '100%' : 520, position: 'right' as const },
)

function close(focusId = state.value?.mode === 'edit' ? state.value.taskId : null) {
  state.value = null
  isDirty.value = false

  const index = focusId ? viewport.taskRows.value.get(focusId) : undefined

  // The row may have moved, which replaces the element that had the focus.
  if (index !== undefined) {
    void ui.focusRow(controller.rows.value[index].key)
  }
}

function onSaved(id: string) {
  controller.reveal(id)
  ui.announce(labels.value.announceSaved(controller.getTask(id)?.name ?? ''))
  close(id)
}

function requestClose() {
  if (!isDirty.value) {
    close()
    return
  }

  ui.confirmation.value = {
    title: labels.value.discardTitle,
    message: labels.value.discardMessage,
    confirmLabel: labels.value.discard,
    onConfirm: () => close(),
  }
}

// Somebody else may delete the task while it is open.
watch(
  () => state.value?.mode === 'edit' && !controller.getTask(state.value.taskId),
  (isGone) => {
    if (isGone) {
      state.value = null
      isDirty.value = false
      ui.notify({ status: 'warning', message: labels.value.rejections['not-found'] })
    }
  },
)

watch(
  () => (state.value?.mode === 'edit' ? state.value.taskId : null),
  (id) => controller.setPresence(id),
)
</script>

<template>
  <component
    :is="isModal ? Modal : Drawer"
    v-bind="{ ...getStyles('portal'), ...attrs }"
    :opened="!!state"
    :title="title"
    :close-button-props="{ 'aria-label': labels.close }"
    @close="requestClose"
  >
    <GanttTaskForm
      v-if="state"
      :key="state.mode === 'edit' ? state.taskId : 'new'"
      :state="state"
      @dirty="isDirty = $event"
      @close="requestClose"
      @saved="onSaved"
    />
  </component>
</template>
