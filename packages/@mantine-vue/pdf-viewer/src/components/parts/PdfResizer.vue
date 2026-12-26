<script setup lang="ts">
import { useDirection } from '@mantine-vue/core'
import { clamp } from '../../core/utils'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfResizer' })

const props = defineProps<{
  modelValue: number
  side: 'start' | 'end'
}>()

const emit = defineEmits<{ 'update:modelValue': [width: number] }>()
const { labels, getStyles } = usePdfContext()
const { dir } = useDirection()
const MIN = 180
const MAX = 560

/** Direction in pixels that makes the panel wider. */
const getSign = () => ((props.side === 'start') === (dir.value === 'ltr') ? 1 : -1)
const set = (width: number) => emit('update:modelValue', Math.round(clamp(width, MIN, MAX)))

function start(event: PointerEvent) {
  if (event.button !== 0) {
    return
  }

  event.preventDefault()

  const { clientX } = event
  const { modelValue } = props
  const move = (next: PointerEvent) => set(modelValue + (next.clientX - clientX) * getSign())
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
  }

  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}

function handleKeydown(event: KeyboardEvent) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0

  if (step) {
    event.preventDefault()
    event.stopPropagation()
    set(props.modelValue + step * getSign() * 16)
  }
}
</script>

<template>
  <div
    v-bind="getStyles('resizer')"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    :aria-label="labels.resizePanel"
    :aria-valuenow="props.modelValue"
    :aria-valuemin="MIN"
    :aria-valuemax="MAX"
    :data-side="props.side"
    @pointerdown="start"
    @keydown="handleKeydown"
  />
</template>
