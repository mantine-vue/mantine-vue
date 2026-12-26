<script lang="ts">
import { createVarsResolver } from '@mantine-vue/core'

const defaultProps = {
  color: '#1a1a1a',
  lineWidth: 2.5,
  height: 180,
  label: 'Drawing area for the signature',
} as const

const varsResolver = createVarsResolver<any>((_, { height }) => ({
  root: { '--pdf-pad-height': height === undefined ? undefined : `${height}px` },
}))

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue'
import { Box, useProps, useStyles } from '@mantine-vue/core'
import { drawInkLine, trimCanvas, type PdfInkPoint } from '../../core/signature-image'
import type {
  PdfSignaturePadEmits,
  PdfSignaturePadExposed,
  PdfSignaturePadOwnProps,
} from './PdfSignaturePad.types'
import classes from './PdfSignaturePad.module.css'

defineOptions({ name: 'PdfSignaturePad', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PdfSignaturePadOwnProps>(), {
  color: undefined,
  lineWidth: undefined,
  height: undefined,
  label: undefined,
  disabled: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
  unstyled: undefined,
})

const emit = defineEmits<PdfSignaturePadEmits>()
const attrs = useAttrs()
const props = useProps('PdfSignaturePad', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'PdfSignaturePad',
  props,
  classes,
  get className() {
    return attrs.class
  },
  get style() {
    return attrs.style as any
  },
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

const canvas = ref<HTMLCanvasElement | null>(null)
let lines: PdfInkPoint[][] = []
let current: PdfInkPoint[] | null = null
let observer: ResizeObserver | undefined

const getRatio = () => Math.max(2, window.devicePixelRatio || 1)

function paint(target: HTMLCanvasElement, ratio: number) {
  const context = target.getContext('2d')

  if (!context) {
    return
  }

  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, target.width, target.height)
  context.strokeStyle = props.color!
  context.fillStyle = props.color!
  lines.forEach((line) => drawInkLine(context, line, props.lineWidth!))
}

function resize() {
  const { value: element } = canvas

  if (element) {
    const { width, height } = element.getBoundingClientRect()

    element.width = Math.max(1, Math.round(width * getRatio()))
    element.height = Math.max(1, Math.round(height * getRatio()))
    paint(element, getRatio())
  }
}

function getImage() {
  return lines.length > 0 && canvas.value ? trimCanvas(canvas.value) : null
}

function getPoint(event: PointerEvent): PdfInkPoint {
  const rect = canvas.value!.getBoundingClientRect()

  return {
    // A dialog may still grow while it opens.
    x: ((event.clientX - rect.left) * canvas.value!.offsetWidth) / rect.width,
    y: ((event.clientY - rect.top) * canvas.value!.offsetHeight) / rect.height,
    pressure: event.pointerType === 'pen' ? event.pressure : 0.5,
  }
}

function start(event: PointerEvent) {
  if (props.disabled || event.button !== 0) {
    return
  }

  event.preventDefault()
  canvas.value!.setPointerCapture?.(event.pointerId)
  current = [getPoint(event)]
  lines.push(current)
  paint(canvas.value!, getRatio())
}

function move(event: PointerEvent) {
  if (!current) {
    return
  }

  const events = event.getCoalescedEvents?.() ?? []

  current.push(...(events.length > 0 ? events : [event]).map(getPoint))
  paint(canvas.value!, getRatio())
}

function stop() {
  if (current) {
    current = null
    emit('change', getImage())
  }
}

function clear() {
  lines = []
  resize()
  emit('change', null)
}

function undo() {
  lines.pop()
  resize()
  emit('change', getImage())
}

watch(
  () => [props.color, props.lineWidth],
  () => {
    resize()

    if (lines.length > 0) {
      emit('change', getImage())
    }
  },
)

onMounted(() => {
  resize()
  observer = new ResizeObserver(resize)
  observer.observe(canvas.value!)
})
onBeforeUnmount(() => observer?.disconnect())

const rootAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})

defineExpose<PdfSignaturePadExposed>({ clear, undo, isEmpty: () => lines.length === 0, getImage })
</script>

<template>
  <Box v-bind="{ ...rootAttrs, ...getStyles('root') }" :mod="{ disabled: props.disabled }">
    <div v-bind="getStyles('line')" />
    <canvas
      ref="canvas"
      v-bind="getStyles('canvas')"
      role="img"
      :aria-label="props.label"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="stop"
      @pointercancel="stop"
    />
  </Box>
</template>
