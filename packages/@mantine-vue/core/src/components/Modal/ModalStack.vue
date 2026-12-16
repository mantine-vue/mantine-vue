<script setup lang="ts">
import { reactive, ref } from 'vue'
import { getDefaultZIndex } from '../../core'
import { provideModalStackContext, type ModalStackContextValue } from './Modal.context'
import type { ModalStackSlots } from './Modal.types'

defineOptions({
  name: 'ModalStack',
})

defineSlots<ModalStackSlots>()

const stack = ref<string[]>([])
const maxZIndex = ref<string | number>(getDefaultZIndex('modal'))
const handledEscapeEvents = new WeakSet<KeyboardEvent>()

const ctx: ModalStackContextValue = reactive({
  get stack() {
    return stack.value
  },
  addModal(id: string, zIndex: string | number) {
    // A `Set` keeps the order while making a repeated open a no-op.
    stack.value = [...new Set([...stack.value, id])]

    // A modal asking for a higher z-index raises the whole stack, so the ordering
    // between the stacked modals is preserved.
    if (typeof zIndex === 'number' && typeof maxZIndex.value === 'number') {
      maxZIndex.value = Math.max(maxZIndex.value, zIndex)
    }
  },
  removeModal(id: string) {
    stack.value = stack.value.filter((currentId) => currentId !== id)
  },
  getZIndex(id: string) {
    return `calc(${maxZIndex.value} + ${stack.value.indexOf(id)} + 1)`
  },
  get currentId() {
    return stack.value[stack.value.length - 1] ?? ''
  },
  get maxZIndex() {
    return maxZIndex.value
  },
  handledEscapeEvents,
})

provideModalStackContext(ctx)
</script>

<template>
  <slot />
</template>
