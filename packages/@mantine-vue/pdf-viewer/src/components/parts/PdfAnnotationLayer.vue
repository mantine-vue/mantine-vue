<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { isMarkup, isPath, isResizable, isRotatable } from '../../core/annotations'
import { getPageMatrix } from '../../core/geometry'
import { FONT_FAMILIES } from '../../core/text'
import { LINE_HEIGHT } from '../../core/scene'
import type { PdfHandle } from '../../composables/create-tools'
import { describeAnnotation } from '../../labels'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfAnnotation, PdfPage, PdfRect } from '../../types'
import PdfDecorations from './PdfDecorations.vue'
import PdfShapes from './PdfShapes.vue'

defineOptions({ name: 'PdfAnnotationLayer' })

const props = defineProps<{
  page: PdfPage
  index: number
  box: PdfRect
  rotation: number
  scale: number
  width: number
  height: number

  /** Places a layer that is not rotated over the page. */
  layerStyle: Record<string, string>

  /** Position in pixels of that layer. */
  toStyle: (rect: PdfRect) => Record<string, string>
}>()

const { controller, ui, tools, labels, getStyles, followLink } = usePdfContext()
const { annotations } = controller
const transform = computed(
  () => `matrix(${getPageMatrix(props.box, props.rotation, props.scale).join(' ')})`,
)

const all = computed(() => annotations.forPage(props.page.id))

/** What the drawing of the page does not contain. */
const drawn = computed(() => {
  const changes = controller.state.value.annotations

  return all.value.filter(({ id, hasAppearance }) => id in changes || !hasAppearance)
})

function loadAppearance(annotation: PdfAnnotation) {
  const file = props.page.source === null ? undefined : controller.core.files.get(props.page.source)

  return (
    file?.document.renderAnnotation(props.page.index, annotation.origin!.ref, 3) ??
    Promise.resolve(null)
  )
}

const selected = computed(() =>
  annotations.selected.value.filter(({ pageId }) => pageId === props.page.id),
)
const links = computed(() =>
  ['edit', 'annotate'].includes(ui.mode.value) || ui.tool.value !== 'select'
    ? []
    : all.value.filter(({ type, link }) => type === 'link' && link),
)
const draft = computed(() =>
  tools.draft.value?.pageId === props.page.id ? tools.draft.value : null,
)
const ghost = computed(() => {
  const { value: item } = ui.placement
  const { value: hover } = tools.hover

  if (
    !item ||
    hover?.pageId !== props.page.id ||
    !['stamp', 'image', 'signature'].includes(ui.tool.value)
  ) {
    return null
  }

  return {
    image: item.image,
    text: item.text,
    style: props.toStyle({
      x: hover.at.x - item.width / 2,
      y: hover.at.y - item.height / 2,
      width: item.width,
      height: item.height,
    }),
  }
})

const HANDLES: PdfHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

const getHandles = (annotation: PdfAnnotation): PdfHandle[] =>
  selected.value.length !== 1 || !tools.canEdit(annotation)
    ? []
    : [
        ...(isResizable(annotation) ? HANDLES : []),
        ...(isRotatable(annotation) ? (['rotate'] as const) : []),
      ]

/** Points of a line that can be moved on their own. */
const vertices = computed(() => {
  const [annotation] = selected.value

  if (selected.value.length !== 1 || !annotation || !tools.canEdit(annotation)) {
    return []
  }

  return isPath(annotation.type) && annotation.type !== 'ink'
    ? (annotation.paths?.[0] ?? []).map((point, index) => ({
        id: annotation.id,
        index,
        style: props.toStyle({ ...point, width: 0, height: 0 }),
      }))
    : []
})

function startHandle(event: PointerEvent, id: string, handle: PdfHandle) {
  tools.startHandle(
    event,
    id,
    handle,
    (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-page-id]')!,
  )
}

function startMove(event: PointerEvent, annotation: PdfAnnotation) {
  if (
    event.button !== 0 ||
    event.shiftKey ||
    !tools.canEdit(annotation) ||
    ui.tool.value !== 'select'
  ) {
    return
  }

  event.preventDefault()
  event.stopPropagation()
  tools.startMove(
    event,
    props.page.id,
    (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-page-id]')!,
  )
}

/* Text boxes */

const input = ref<HTMLTextAreaElement | null>(null)
const text = ref('')
/** Height of the text in pixels, which can be more than the box had at first. */
const textHeight = ref(0)
const editing = computed(() => {
  const annotation = annotations.editingId.value
    ? annotations.get(annotations.editingId.value)
    : undefined

  return annotation?.type === 'text' && annotation.pageId === props.page.id ? annotation : null
})

watch(
  () => editing.value?.id,
  async (id) => {
    if (id) {
      text.value = editing.value!.text ?? ''
      textHeight.value = 0
      await nextTick()
      input.value?.focus()
      input.value?.select()
    }
  },
  { immediate: true },
)

function measureText() {
  textHeight.value = input.value?.scrollHeight ?? 0
}

function finishEditing() {
  const { value: annotation } = editing

  if (!annotation) {
    return
  }

  annotations.editingId.value = null

  const next = text.value.trimEnd()

  if (next === '') {
    annotations.remove(annotation.id)
  } else if (next !== annotation.text) {
    const { rect } = annotation
    // The box grows with its text.
    const height = Math.max(rect.height, textHeight.value / props.scale)

    annotations.update(annotation.id, {
      text: next,
      rect: annotation.rotation ? rect : { ...rect, y: rect.y + rect.height - height, height },
    })
  }
}

const guides = computed(() => {
  const { value } = tools.guides

  return value?.pageId === props.page.id
    ? [
        ...(value.x === null
          ? []
          : [{ x: value.x, y: props.box.y, width: 0, height: props.box.height }]),
        ...(value.y === null
          ? []
          : [{ x: props.box.x, y: value.y, width: props.box.width, height: 0 }]),
      ].map(props.toStyle)
    : []
})
</script>

<template>
  <svg
    v-bind="getStyles('annotations')"
    :width="props.width"
    :height="props.height"
    aria-hidden="true"
  >
    <g :transform="transform">
      <PdfDecorations :page="props.page" :index="props.index" />
      <template v-for="annotation in drawn" :key="annotation.id">
        <PdfShapes
          v-if="editing?.id !== annotation.id"
          :annotation="annotation"
          :load-appearance="loadAppearance"
          :data-annotation-id="annotation.id"
        />
      </template>
      <PdfShapes v-if="draft" :annotation="draft" />
    </g>
  </svg>

  <div v-bind="getStyles('overlay')" :style="props.layerStyle">
    <a
      v-for="link in links"
      :key="link.id"
      v-bind="getStyles('link', { style: props.toStyle(link.rect) })"
      :href="link.link?.type === 'url' ? link.link.url : '#'"
      :aria-label="
        link.link?.type === 'url'
          ? labels.openLink(link.link.url)
          : describeAnnotation(labels, link)
      "
      :title="link.link?.type === 'url' ? link.link.url : undefined"
      rel="noopener noreferrer nofollow"
      data-interactive
      @click.prevent="followLink(link.id)"
    />

    <div
      v-for="annotation in selected"
      :key="annotation.id"
      v-bind="
        getStyles('selection', {
          style: {
            ...props.toStyle(annotation.rect),
            transform: annotation.rotation ? `rotate(${annotation.rotation}deg)` : undefined,
          },
        })
      "
      :data-movable="(!isMarkup(annotation.type) && tools.canEdit(annotation)) || undefined"
      :data-locked="annotation.locked || undefined"
      data-selection
      @pointerdown="startMove($event, annotation)"
    >
      <span
        v-for="handle in getHandles(annotation)"
        :key="handle"
        v-bind="getStyles('handle')"
        :data-handle="handle"
        :title="handle === 'rotate' ? labels.rotateAnnotation : undefined"
        data-interactive
        @pointerdown="startHandle($event, annotation.id, handle)"
      />
    </div>
    <span
      v-for="vertex in vertices"
      :key="`${vertex.id}:${vertex.index}`"
      v-bind="getStyles('handle', { style: vertex.style })"
      :title="labels.movePoint"
      data-handle="vertex"
      data-interactive
      @pointerdown="startHandle($event, vertex.id, vertex.index)"
    />

    <textarea
      v-if="editing"
      ref="input"
      v-model="text"
      v-bind="
        getStyles('textEditor', {
          style: {
            ...props.toStyle(editing.rect),
            minHeight: `${textHeight}px`,
            transform: editing.rotation ? `rotate(${editing.rotation}deg)` : undefined,
            fontSize: `${editing.style.fontSize * props.scale}px`,
            lineHeight: String(LINE_HEIGHT),
            fontFamily: FONT_FAMILIES[editing.style.fontFamily],
            fontWeight: editing.style.bold ? 700 : 400,
            fontStyle: editing.style.italic ? 'italic' : 'normal',
            textAlign: editing.style.align,
            color: editing.style.color,
            background: editing.style.fill ?? undefined,
            padding: `${(2 + (editing.style.fill ? 2 : 0)) * props.scale}px`,
          },
        })
      "
      :aria-label="labels.annotationTypes.text"
      dir="auto"
      data-interactive
      @input="measureText"
      @blur="finishEditing"
      @keydown.esc.stop.prevent="finishEditing"
      @keydown.stop
    />

    <div
      v-if="tools.box.value?.pageId === props.page.id"
      v-bind="getStyles('marquee', { style: props.toStyle(tools.box.value.rect) })"
      :data-tool="tools.box.value.tool"
    />
    <div
      v-for="(guide, position) in guides"
      :key="position"
      v-bind="getStyles('guide', { style: guide })"
    />
    <div v-if="ghost" v-bind="getStyles('ghost', { style: ghost.style })">
      <img v-if="ghost.image" :src="ghost.image" alt="" />
      <template v-else>{{ ghost.text }}</template>
    </div>
  </div>
</template>
