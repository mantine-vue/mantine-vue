<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getLayerStyle } from '../../core/geometry'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfPage } from '../../types'
import PdfCanvas from './PdfCanvas.vue'

defineOptions({ name: 'PdfThumbnail' })

const props = defineProps<{
  page: PdfPage
  index: number

  /** Width in pixels. Higher pages are made narrower. */
  width: number
}>()

const { controller, getStyles } = usePdfContext()
const root = ref<HTMLElement | null>(null)
const isVisible = ref(false)
const geometry = computed(() => controller.core.geometries.value[props.index]!)
const scale = computed(() =>
  Math.min(props.width / geometry.value.width, (props.width * 1.42) / geometry.value.height),
)
// Rotate the existing bitmap immediately while a sharper preview is queued.
const canvasStyle = computed(() => {
  const { box, rotation } = geometry.value
  return rotation
    ? {
        ...getLayerStyle(box, rotation, scale.value, box),
        transformOrigin: '0 0',
        inset: '0 auto auto 0',
      }
    : {}
})
const nothing: ReadonlySet<string> = new Set()
let observer: IntersectionObserver | undefined

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') {
    isVisible.value = true
    return
  }

  // Virtualize within the list even when the entire viewer is offscreen.
  observer = new IntersectionObserver(
    (entries) => {
      isVisible.value = !!entries.at(-1)?.isIntersecting
    },
    { root: root.value!.closest('[role="listbox"]'), rootMargin: '300px' },
  )
  observer.observe(root.value!)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <span
    ref="root"
    v-bind="
      getStyles('thumbnail', {
        style: {
          width: `${Math.round(geometry.width * scale)}px`,
          height: `${Math.round(geometry.height * scale)}px`,
        },
      })
    "
  >
    <PdfCanvas
      v-if="isVisible"
      v-bind="getStyles('canvas', { style: canvasStyle })"
      :page="props.page"
      :box="geometry.box"
      :rotation="0"
      :scale="scale"
      :hidden="nothing"
      :priority="1e6 + Math.abs(props.index - controller.view.pageIndex.value)"
      cached
    />
  </span>
</template>
