<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { PdfRenderTask } from '../../engine/types'
import { usePdfRenderContext } from '../../render-context'
import type { PdfPage, PdfRect } from '../../types'

defineOptions({ name: 'PdfCanvas' })

const props = defineProps<{
  page: PdfPage
  box: PdfRect
  rotation: number

  /** Pixels on the screen for each point. */
  scale: number

  /** References of what the viewer draws itself. */
  hidden: ReadonlySet<string>

  /** Smaller numbers are drawn first. */
  priority: number

  /** Visible part of the page in pixels, for sharp details at a high zoom. */
  visible?: { x: number; y: number; width: number; height: number }

  /** Whether a drawing is kept for the time when the page is not on the screen. */
  cached?: boolean
}>()

const emit = defineEmits<{ render: []; error: [error: unknown] }>()

const { controller, maxPixels, queue, cache } = usePdfRenderContext()
const { core } = controller
const host = ref<HTMLElement | null>(null)
const detailHost = ref<HTMLElement | null>(null)
const isRendered = ref(false)
const detailStyle = shallowRef<Record<string, string>>({})
const pixelRatio = ref(1)

/** Scale of the drawing, which is limited by the size of a canvas that browsers can handle. */
const renderScale = computed(() => {
  const wanted = props.scale * pixelRatio.value
  const pixels = props.box.width * props.box.height * wanted * wanted

  return pixels > maxPixels() ? wanted * Math.sqrt(maxPixels() / pixels) : wanted
})
const isLimited = computed(() => renderScale.value < props.scale * pixelRatio.value * 0.999)
/** Drawings of another shape cannot be shown in the meantime. */
const shape = computed(() => `${props.rotation}|${Object.values(props.box).join()}`)
const content = computed(() =>
  [props.page.source, props.page.index, core.renderKey.value, shape.value].join('|'),
)
const key = computed(
  () => `${content.value}|${renderScale.value.toFixed(4)}|${[...props.hidden].sort().join()}`,
)
const file = computed(() =>
  props.page.source === null ? undefined : core.files.get(props.page.source),
)

let current: { key: string; content: string; shape: string; canvas: HTMLCanvasElement } | null =
  null
let task: PdfRenderTask | null = null
let takeBack: (() => void) | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let detailTask: PdfRenderTask | null = null
let detailTimer: ReturnType<typeof setTimeout> | undefined
let isMounted = false

function show(next: NonNullable<typeof current>) {
  const previous = current

  current = next
  host.value?.replaceChildren(next.canvas)
  isRendered.value = true

  if (previous && previous.canvas !== next.canvas) {
    previous.canvas.width = 0
  }

  emit('render')
}

function stop() {
  clearTimeout(timer)
  takeBack?.()
  takeBack = null
  task?.cancel()
  task = null
}

function draw() {
  stop()

  const { value: source } = file
  const wanted = key.value

  if (!isMounted || !host.value || !source || current?.key === wanted) {
    return
  }

  const kept = cache.take(wanted)

  if (kept) {
    show({ key: wanted, content: content.value, shape: shape.value, canvas: kept })
    return
  }

  if (current && current.shape !== shape.value) {
    host.value.replaceChildren()
    isRendered.value = false
    current = null
  }

  const start = () => {
    takeBack = queue.add({
      priority: () => props.priority,
      async run() {
        takeBack = null

        if (!isMounted || key.value !== wanted) {
          return
        }

        const canvas = document.createElement('canvas')

        canvas.setAttribute('aria-hidden', 'true')

        const own = source.document.render({
          pageIndex: props.page.index,
          canvas,
          box: props.box,
          rotation: props.rotation,
          scale: renderScale.value,
          hiddenAnnotations: props.hidden,
          background: '#ffffff',
        })

        task = own

        try {
          await own.promise

          if (task === own) {
            task = null
            show({ key: wanted, content: content.value, shape: shape.value, canvas })
          }
        } catch (error) {
          canvas.width = 0

          if (task === own) {
            task = null
            emit('error', error)
          }
        }
      },
    })
  }

  // While the user zooms, the old drawing is stretched.
  if (current && current.content === content.value) {
    timer = setTimeout(start, 120)
  } else {
    start()
  }
}

function drawDetail() {
  clearTimeout(detailTimer)
  detailTask?.cancel()
  detailTask = null

  const { visible } = props

  if (!isLimited.value || !visible || visible.width <= 0 || visible.height <= 0 || !file.value) {
    detailHost.value?.replaceChildren()
    return
  }

  detailTimer = setTimeout(() => {
    const ratio = pixelRatio.value
    const canvas = document.createElement('canvas')
    const own = file.value!.document.render({
      pageIndex: props.page.index,
      canvas,
      box: props.box,
      rotation: props.rotation,
      scale: props.scale * ratio,
      tile: {
        x: Math.floor(visible.x * ratio),
        y: Math.floor(visible.y * ratio),
        width: Math.ceil(visible.width * ratio),
        height: Math.ceil(visible.height * ratio),
      },
      hiddenAnnotations: props.hidden,
      background: '#ffffff',
    })

    detailTask = own
    canvas.setAttribute('aria-hidden', 'true')
    own.promise
      .then(() => {
        if (detailTask === own) {
          detailTask = null
          detailStyle.value = {
            left: `${Math.floor(visible.x * ratio) / ratio}px`,
            top: `${Math.floor(visible.y * ratio) / ratio}px`,
            width: `${visible.width}px`,
            height: `${visible.height}px`,
          }
          detailHost.value?.replaceChildren(canvas)
        }
      })
      // The whole page is visible with less detail.
      .catch(() => {})
  }, 160)
}

watch([key, file], draw, { flush: 'post' })
watch([() => props.visible, () => props.scale, key], drawDetail, { flush: 'post' })

onMounted(() => {
  isMounted = true
  pixelRatio.value = window.devicePixelRatio || 1
  draw()
  drawDetail()
})
onBeforeUnmount(() => {
  isMounted = false
  stop()
  clearTimeout(detailTimer)
  detailTask?.cancel()

  if (current) {
    if (props.cached) {
      cache.put(current.key, current.canvas)
    } else {
      current.canvas.width = 0
    }
  }
})

defineExpose({ draw })
</script>

<template>
  <div data-pdf-canvas :data-rendered="isRendered || props.page.source === null || undefined">
    <div ref="host" data-pdf-canvas-base />
    <div ref="detailHost" data-pdf-canvas-detail :style="detailStyle" />
  </div>
</template>
