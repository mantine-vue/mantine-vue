<script lang="ts">
const defaultProps = {
  page: 1,
  rotation: 0,
  maxCanvasPixels: 16_000_000,
} as const

export { defaultProps }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue'
import { Box, useProps, useStyles } from '@mantine-vue/core'
import { useResizeObserver } from '@mantine-vue/hooks'
import { usePdfViewer } from '../../composables/use-pdf-viewer'
import {
  applyMatrix,
  getBounds,
  getCorners,
  getLayerStyle,
  getPageMatrix,
  normalizeRotation,
} from '../../core/geometry'
import { getPageGeometry } from '../../core/pages'
import { createCanvasCache, createQueue } from '../../core/queue'
import type { PdfTextLayer } from '../../engine/types'
import { DEFAULT_PDF_LABELS } from '../../labels'
import { providePdfRenderContext } from '../../render-context'
import { PdfError, type PdfRect } from '../../types'
import PdfCanvas from '../parts/PdfCanvas.vue'
import textClasses from '../parts/PdfTextLayer.module.css'
import type { PdfPageEmits, PdfPageOwnProps, PdfPageSlots } from './PdfPage.types'
import classes from './PdfPage.module.css'

defineOptions({ name: 'PdfPage', inheritAttrs: false })

const rawProps = withDefaults(defineProps<PdfPageOwnProps>(), {
  source: undefined,
  controller: undefined,
  engine: undefined,
  password: undefined,
  page: undefined,
  width: undefined,
  rotation: undefined,
  withTextLayer: undefined,
  label: undefined,
  maxCanvasPixels: undefined,
  classNames: undefined,
  styles: undefined,
  unstyled: undefined,
})

const emit = defineEmits<PdfPageEmits>()
defineSlots<PdfPageSlots>()

const attrs = useAttrs()
const props = useProps('PdfPage', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'PdfPage',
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
})

const controller =
  props.controller ??
  usePdfViewer({
    source: () => props.source,
    password: () => props.password,
    engine: props.engine,
    readOnly: true,
  })
const { core } = controller

const cache = createCanvasCache(() => 0)

providePdfRenderContext({
  controller,
  maxPixels: () => props.maxCanvasPixels!,
  queue: createQueue(1),
  cache,
})

const page = computed(() => controller.pageList.value[props.page! - 1])
const info = computed(() => {
  void core.revision.value

  return page.value ? core.getInfo(page.value) : undefined
})
const geometry = computed(() => (page.value ? getPageGeometry(page.value, info.value) : null))
const rotation = computed(() =>
  normalizeRotation((geometry.value?.rotation ?? 0) + props.rotation!),
)
const size = computed(() => {
  const box = geometry.value?.box ?? { width: 595, height: 842 }

  return rotation.value % 180 === 0
    ? { width: box.width, height: box.height }
    : { width: box.height, height: box.width }
})

const { ref: root, rect } = useResizeObserver<HTMLElement>()
const setRootElement = (node: unknown) => {
  root.value = ((node as any)?.$el ?? node) as HTMLElement | null
}
const width = computed(() => props.width ?? rect.value.width)
const scale = computed(() => width.value / size.value.width)

const toStyle = (area: PdfRect): Record<string, string> => {
  if (!geometry.value) {
    return {}
  }

  const matrix = getPageMatrix(geometry.value.box, rotation.value, scale.value)
  const bounds = getBounds(getCorners(area).map((corner) => applyMatrix(matrix, corner)))

  return {
    position: 'absolute',
    left: `${bounds.x}px`,
    top: `${bounds.y}px`,
    width: `${bounds.width}px`,
    height: `${bounds.height}px`,
  }
}

const layerStyle = computed(() =>
  geometry.value && scale.value > 0
    ? getLayerStyle(
        geometry.value.box,
        rotation.value,
        scale.value,
        info.value?.box ?? geometry.value.box,
      )
    : undefined,
)

/* Text */

const textContainer = ref<HTMLElement | null>(null)
let textLayer: PdfTextLayer | null = null

function renderText() {
  textLayer?.cancel()
  textLayer = null
  textContainer.value?.replaceChildren()

  const { value: current } = page
  const file = current?.source ? core.files.get(current.source) : undefined

  if (file && textContainer.value) {
    textLayer = file.document.renderTextLayer({
      pageIndex: current!.index,
      container: textContainer.value,
    })
    textLayer.promise.catch(() => {})
  }
}

watch([page, textContainer], renderText, { flush: 'post' })

/* Visibility. Pages further down in a list are drawn when they come close. */

const isVisible = ref(false)
let observer: IntersectionObserver | undefined

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') {
    isVisible.value = true
    return
  }

  observer = new IntersectionObserver(
    ([entry]) => {
      isVisible.value = !!entry?.isIntersecting
    },
    { rootMargin: '400px' },
  )
  observer.observe(root.value!)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  textLayer?.cancel()
  cache.clear()
})

/* Events */

watch(
  controller.status,
  (status) => {
    if (status === 'ready') {
      emit('load', { pageCount: controller.pageList.value.length })
    } else if (status === 'error') {
      emit('error', controller.error.value ?? new PdfError('failed', 'The document did not open.'))
    }
  },
  { immediate: true },
)

const rootAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})
const nothing: ReadonlySet<string> = new Set()

const onError = (reason: unknown) =>
  emit(
    'error',
    reason instanceof PdfError
      ? reason
      : new PdfError('failed', 'The page could not be drawn.', { cause: reason }),
  )
</script>

<template>
  <Box
    v-bind="{
      ...rootAttrs,
      ...getStyles('root', {
        style: {
          width: props.width === undefined ? undefined : `${props.width}px`,
          aspectRatio: `${size.width} / ${size.height}`,
        },
      }),
    }"
    :ref="setRootElement"
    :role="props.withTextLayer ? 'group' : 'img'"
    :aria-label="props.label ?? DEFAULT_PDF_LABELS.page(page?.label ?? String(props.page))"
    :aria-busy="controller.status.value === 'loading' || undefined"
  >
    <PdfCanvas
      v-if="page && geometry && isVisible && width > 0"
      v-bind="getStyles('canvas')"
      :page="page"
      :box="geometry.box"
      :rotation="rotation"
      :scale="scale"
      :hidden="nothing"
      :priority="props.page!"
      @render="emit('render')"
      @error="onError"
    />
    <div
      v-if="props.withTextLayer && isVisible && layerStyle"
      ref="textContainer"
      v-bind="getStyles('textLayer')"
      :class="textClasses.layer"
      :style="layerStyle"
    />
    <div v-if="controller.status.value === 'error'" v-bind="getStyles('error')" role="alert">
      {{ DEFAULT_PDF_LABELS.errors[controller.error.value?.code ?? 'failed'] }}
    </div>
    <slot v-if="geometry && scale > 0" :scale="scale" :to-style="toStyle" />
  </Box>
</template>
