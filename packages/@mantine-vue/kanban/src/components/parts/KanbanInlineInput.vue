<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { Textarea, TextInput } from '@mantine-vue/core'

defineOptions({ name: 'KanbanInlineInput' })

const props = defineProps<{
  value: string

  /** Accessible name of the field. */
  label: string
  placeholder?: string

  /** Whether long texts wrap. Enter still confirms. */
  multiline?: boolean
}>()

const emit = defineEmits<{
  /** Editing ended. `null` when it was cancelled or nothing changed. */
  finish: [value: string | null]
}>()

const text = ref(props.value)
const wrapper = ref<HTMLElement | null>(null)
let finished = false

onMounted(async () => {
  await nextTick()

  const input = wrapper.value?.querySelector<HTMLInputElement>('input, textarea')

  input?.focus()
  input?.select()
})

function finish(save: boolean) {
  if (finished) {
    return
  }

  finished = true

  const value = text.value.trim()

  emit('finish', save && value !== '' && value !== props.value ? value : null)
}

function onKeydown(event: KeyboardEvent) {
  event.stopPropagation()

  // Enter also confirms a suggestion of an input method.
  if (event.key === 'Enter' && !event.isComposing && !event.shiftKey) {
    event.preventDefault()
    finish(true)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    finish(false)
  }
}
</script>

<template>
  <div
    ref="wrapper"
    data-kanban-no-drag
    style="flex: 1; min-width: 0"
    @keydown="onKeydown"
    @click.stop
  >
    <component
      :is="props.multiline ? Textarea : TextInput"
      v-model="text"
      size="xs"
      :aria-label="props.label"
      :placeholder="props.placeholder"
      v-bind="props.multiline ? { autosize: true, minRows: 1 } : {}"
      @blur="finish(true)"
    />
  </div>
</template>
