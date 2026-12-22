<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { startPointerSession, type PointerSession } from '../../core/dnd/pointer-session'
import { clamp } from '../../core/utils'
import { useKanbanContext } from '../../Kanban.context'

defineOptions({ name: 'KanbanResizeHandle' })

const props = defineProps<{
  axis: 'x' | 'y'

  /** Accessible name. */
  label: string

  /** Current size in px. `null` when the size follows the content. */
  value: number | null
  min: number
  max: number

  /** Element that gets a new size, to measure it. */
  getElement: () => HTMLElement | null
}>()

const emit = defineEmits<{
  /** `null` goes back to the default size. */
  resize: [size: number | null]
}>()

const { getStyles, isRtl } = useKanbanContext()

const STEP = 16
let session: PointerSession | null = null

const measure = () => {
  const rect = props.getElement()?.getBoundingClientRect()

  return props.value ?? (props.axis === 'x' ? rect?.width : rect?.height) ?? props.min
}

const measured = ref<number | null>(null)

const resizeTo = (size: number) => emit('resize', clamp(size, props.min, props.max))

function onPointerdown(event: PointerEvent) {
  if (event.button !== 0) {
    return
  }

  event.preventDefault()
  event.stopPropagation()

  const size = measure()
  const origin = props.axis === 'x' ? event.clientX : event.clientY
  const direction = props.axis === 'x' && isRtl() ? -1 : 1

  session = startPointerSession(event, {
    distance: 0,
    touchDelay: 0,
    onStart: () => {},
    onMove: ({ x, y }) => {
      resizeTo(size + ((props.axis === 'x' ? x : y) - origin) * direction)
    },
    onEnd: (cancelled) => {
      session = null

      if (cancelled) {
        resizeTo(size)
      }
    },
  })
}

function onKeydown(event: KeyboardEvent) {
  const forward = props.axis === 'y' ? 'ArrowDown' : isRtl() ? 'ArrowLeft' : 'ArrowRight'
  const backward = props.axis === 'y' ? 'ArrowUp' : isRtl() ? 'ArrowRight' : 'ArrowLeft'

  switch (event.key) {
    case forward:
      resizeTo(measure() + STEP)
      break
    case backward:
      resizeTo(measure() - STEP)
      break
    case 'Home':
      resizeTo(props.min)
      break
    case 'End':
      resizeTo(props.max)
      break
    case 'Enter':
      emit('resize', null)
      break
    default:
      return
  }

  event.preventDefault()
  event.stopPropagation()
}

onBeforeUnmount(() => session?.cancel())
</script>

<template>
  <div
    v-bind="getStyles('resizeHandle')"
    :data-axis="props.axis"
    data-kanban-no-drag
    role="separator"
    tabindex="0"
    :aria-orientation="props.axis === 'x' ? 'vertical' : 'horizontal'"
    :aria-label="props.label"
    :aria-valuemin="props.min"
    :aria-valuemax="props.max"
    :aria-valuenow="Math.round(props.value ?? measured ?? props.min)"
    @pointerdown="onPointerdown"
    @keydown="onKeydown"
    @focus="measured = measure()"
    @dblclick.stop="emit('resize', null)"
  />
</template>
