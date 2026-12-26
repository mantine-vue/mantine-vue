<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import {
  applyMatrix,
  getBounds,
  getLayerStyle,
  getPageMatrix,
  invertMatrix,
} from '../../core/geometry'
import type { PdfLayoutPage } from '../../core/layout'
import type { PdfTextItem } from '../../core/search'
import type { PdfTextLayer } from '../../engine/types'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfPage, PdfRect } from '../../types'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfAnnotationLayer from './PdfAnnotationLayer.vue'
import PdfCanvas from './PdfCanvas.vue'
import PdfContentLayer from './PdfContentLayer.vue'
import PdfFormLayer from './PdfFormLayer.vue'
import { PdfSlot } from './PdfSlot'
import textClasses from './PdfTextLayer.module.css'

defineOptions({ name: 'PdfPageView' })

const props = defineProps<{ page: PdfPage; place: PdfLayoutPage }>()

const { controller, ui, tools, labels, getStyles, slots } = usePdfContext()
const { core, view, annotations, forms, search } = controller

const box = computed(() => view.boxes.value[props.place.index]!)
const info = computed(() => {
  void core.revision.value

  return (
    core.getInfo(props.page)?.box ?? {
      x: 0,
      y: 0,
      width: props.page.size?.width ?? 595,
      height: props.page.size?.height ?? 842,
    }
  )
})
const label = computed(() => props.page.label ?? String(props.place.index + 1))
const error = shallowRef<unknown>(null)
const canvas = ref<InstanceType<typeof PdfCanvas> | null>(null)

/* Layers that rotate together with the page */

const layerStyle = computed(() =>
  getLayerStyle(box.value.box, box.value.rotation, view.scale.value, info.value),
)
const toStyle = (rect: PdfRect): Record<string, string> => {
  const scale = view.scale.value
  const full = info.value

  return {
    left: `${(rect.x - full.x) * scale}px`,
    top: `${(full.y + full.height - rect.y - rect.height) * scale}px`,
    width: `${rect.width * scale}px`,
    height: `${rect.height * scale}px`,
  }
}

/* Annotations and fields */

const isLoaded = ref(false)

watch(
  () => [props.page.source, props.page.index] as const,
  async () => {
    // A page is shown without its annotations rather than not at all.
    await annotations.load(props.page).catch(() => {})
    isLoaded.value = true
  },
  { immediate: true },
)

const hidden = computed(() => {
  const refs = new Set(annotations.getHiddenRefs(props.page.id))

  forms.getWidgetRefs(props.page).forEach((ref_) => refs.add(ref_))

  return refs
})

/* Text */

const textContainer = ref<HTMLElement | null>(null)
const textItems = shallowRef<PdfTextItem[]>([])
const textLayer = shallowRef<PdfTextLayer | null>(null)
let pendingText: PdfTextLayer | null = null
let textTimer: ReturnType<typeof setTimeout> | undefined

function clearText() {
  clearTimeout(textTimer)
  pendingText?.cancel()
  pendingText = null
  textLayer.value?.cancel()
  textLayer.value = null
  textContainer.value?.replaceChildren()
}

function renderText() {
  clearText()

  const { page } = props
  const file = page.source === null ? undefined : core.files.get(page.source)

  if (!file || !textContainer.value) {
    return
  }

  // Pages that are only passed while scrolling do not need their text.
  textTimer = setTimeout(async () => {
    const container = textContainer.value

    if (!container) {
      return
    }

    const layer = file.document.renderTextLayer({ pageIndex: page.index, container })

    pendingText = layer
    try {
      const [{ items }] = await Promise.all([controller.text.getPageText(page), layer.promise])

      if (pendingText === layer && textContainer.value === container) {
        pendingText = null
        textItems.value = items
        textLayer.value = layer
      }
    } catch {
      // Without its text, a page can still be read.
    }
  }, 60)
}

watch([() => props.page.source, () => props.page.index], renderText, { flush: 'post' })
onMounted(renderText)
onBeforeUnmount(clearText)

// DOM ranges include font metrics and transforms. Measure after Vue applies
// the layer's new scale and rotation, in the same CSS pixels as the SVG.
const markRects = shallowRef<(PdfRect & { key: string; active: boolean })[]>([])
const pageMatches = computed(() => search.byPage.value.get(props.page.id))
const activeId = computed(() =>
  search.active.value?.pageId === props.page.id ? search.active.value.id : null,
)

function measureMatches() {
  const matches = pageMatches.value
  const layer = textLayer.value
  const active = activeId.value
  const root = textContainer.value?.closest<HTMLElement>('[data-page-id]')
  if (!matches || !layer || !root) {
    markRects.value = []
    return
  }

  const bounds = root.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  const sx = props.place.width / bounds.width
  const sy = props.place.height / bounds.height
  const rects: typeof markRects.value = []
  const items = textItems.value
  let start = 0
  for (const [i, match] of matches.entries()) {
    if (i >= 500 && match.id !== active) continue
    while (start < items.length && items[start]!.start + items[start]!.text.length <= match.start)
      start++
    for (let index = start; index < items.length; index++) {
      const item = items[index]!
      if (item.start >= match.end) break
      const node = layer.elements[index]?.firstChild
      const from = Math.max(0, match.start - item.start)
      const to = Math.min(item.text.length, match.end - item.start)
      if (!node || from >= to || (node.nodeValue?.length ?? 0) < to) continue

      const range = document.createRange()
      range.setStart(node, from)
      range.setEnd(node, to)
      for (const rect of range.getClientRects()) {
        rects.push({
          key: match.id + ':' + rects.length,
          active: match.id === active,
          x: (rect.left - bounds.left) * sx,
          y: (rect.top - bounds.top) * sy,
          width: rect.width * sx,
          height: rect.height * sy,
        })
      }
    }
  }
  markRects.value = rects
}

watch([pageMatches, textLayer, layerStyle, activeId], measureMatches, { flush: 'post' })

watch(
  [markRects, () => view.scroll.value.width, () => view.scroll.value.height],
  () => {
    const active = markRects.value.filter((mark) => mark.active)
    if (!active.length) return
    const { box: visible, rotation } = box.value
    const inverse = invertMatrix(getPageMatrix(visible, rotation, view.scale.value))
    view.reveal(
      props.place.index,
      getBounds(
        active.flatMap((r) => [
          applyMatrix(inverse, r),
          applyMatrix(inverse, { x: r.x + r.width, y: r.y + r.height }),
        ]),
      ),
    )
  },
  { flush: 'post' },
)

/* Visible part */

const visible = computed(() => {
  const { left, top, width, height } = view.scroll.value
  const { x, y, width: pageWidth, height: pageHeight } = props.place
  const startX = Math.max(0, left - x)
  const startY = Math.max(0, top - y)

  return {
    x: startX,
    y: startY,
    width: Math.min(pageWidth, left + width - x) - startX,
    height: Math.min(pageHeight, top + height - y) - startY,
  }
})
const priority = computed(() =>
  Math.abs(
    props.place.y + props.place.height / 2 - view.scroll.value.top - view.scroll.value.height / 2,
  ),
)

const crop = computed(() =>
  ui.crop.value?.pageId === props.page.id ? toStyle(ui.crop.value.rect) : null,
)

function startCrop(event: PointerEvent, handle: string) {
  tools.startCrop(
    event,
    handle,
    (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-page-id]')!,
  )
}

const retry = () => {
  error.value = null
  canvas.value?.draw()
}
</script>

<template>
  <section
    v-bind="
      getStyles('page', {
        style: {
          left: `${props.place.x}px`,
          top: `${props.place.y}px`,
          width: `${props.place.width}px`,
          height: `${props.place.height}px`,
        },
      })
    "
    :aria-label="labels.page(label)"
    :data-page-id="props.page.id"
    :data-page-number="props.place.index + 1"
    @pointerdown="tools.handlePointerDown($event, props.page.id)"
    @pointermove="tools.handlePointerMove($event, props.page.id)"
    @pointerleave="tools.handlePointerLeave()"
    @dblclick="tools.handleDoubleClick($event, props.page.id)"
  >
    <PdfCanvas
      v-if="isLoaded"
      ref="canvas"
      v-bind="getStyles('canvas')"
      :page="props.page"
      :box="box.box"
      :rotation="box.rotation"
      :scale="view.scale.value"
      :hidden="hidden"
      :priority="priority"
      :visible="visible"
      cached
      @render="error = null"
      @error="error = $event"
    />
    <div v-if="error" v-bind="getStyles('pageError')" role="alert" data-interactive>
      <PdfActionIcon icon="warning" :size="24" />
      <span>{{ labels.pageError }}</span>
      <button type="button" @click="retry">{{ labels.retry }}</button>
    </div>

    <svg
      v-if="markRects.length > 0"
      v-bind="getStyles('marks')"
      :width="props.place.width"
      :height="props.place.height"
      aria-hidden="true"
    >
      <rect
        v-for="mark in markRects"
        :key="mark.key"
        :x="mark.x"
        :y="mark.y"
        :width="mark.width"
        :height="mark.height"
        :data-active="mark.active || undefined"
      />
    </svg>

    <div
      ref="textContainer"
      v-bind="getStyles('textLayer')"
      :class="textClasses.layer"
      :style="layerStyle"
      data-text-layer
    />

    <!-- Below the annotations, whose handles would be out of reach otherwise. -->
    <PdfFormLayer
      v-if="!view.presenting.value"
      :page="props.page"
      :scale="view.scale.value"
      :layer-style="layerStyle"
      :to-style="toStyle"
    />
    <PdfAnnotationLayer
      :page="props.page"
      :index="props.place.index"
      :box="box.box"
      :rotation="box.rotation"
      :scale="view.scale.value"
      :width="props.place.width"
      :height="props.place.height"
      :layer-style="layerStyle"
      :to-style="toStyle"
    />
    <PdfContentLayer
      v-if="ui.tool.value === 'content'"
      :page="props.page"
      :layer-style="layerStyle"
      :to-style="toStyle"
    />
    <div v-if="crop" v-bind="getStyles('overlay')" :style="layerStyle">
      <div
        v-bind="getStyles('crop', { style: crop })"
        data-interactive
        @pointerdown="startCrop($event, 'move')"
      >
        <span
          v-for="handle in ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']"
          :key="handle"
          v-bind="getStyles('handle')"
          :data-handle="handle"
          @pointerdown="startCrop($event, handle)"
        />
      </div>
    </div>
    <PdfSlot
      v-if="slots.pageOverlay"
      name="pageOverlay"
      :payload="{ page: props.page, index: props.place.index, scale: view.scale.value, controller }"
    />
  </section>
</template>
