<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Drawer, Modal } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import KanbanCardForm from './KanbanCardForm.vue'

defineOptions({ name: 'KanbanCardEditor' })

const { controller, labels, config, ui, compact, getStyles } = useKanbanContext()

const state = ui.editor
const isDirty = ref(false)

const isModal = computed(() => config.value.editor === 'modal')
const title = computed(() =>
  state.value?.mode === 'create' ? labels.value.newCard : labels.value.editCard,
)
const attrs = computed(() =>
  isModal.value
    ? { size: 'lg', fullScreen: compact.value }
    : { size: compact.value ? '100%' : 460, position: 'right' as const },
)

function close() {
  const card = state.value?.mode === 'edit' ? state.value.cardId : null

  state.value = null
  isDirty.value = false

  // The card may have moved, which replaces the element that had the focus.
  if (card) {
    void nextTick(() => ui.focusCard(card))
  }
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
    onConfirm: close,
  }
}

// Somebody else may delete the card while it is open.
watch(
  () => state.value?.mode === 'edit' && !controller.getCard(state.value.cardId),
  (isGone) => {
    if (isGone) {
      state.value = null
      isDirty.value = false
      ui.notify({ status: 'warning', message: labels.value.rejections['not-found'] })
    }
  },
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
    <KanbanCardForm
      v-if="state"
      :key="state.mode === 'edit' ? state.cardId : 'new'"
      :card-id="state.mode === 'edit' ? state.cardId : undefined"
      :initial="state.mode === 'create' ? state.card : undefined"
      @dirty="isDirty = $event"
      @done="requestClose"
    />
  </component>
</template>
