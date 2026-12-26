<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { Button, ColorInput, Group, NumberInput, Textarea } from '@mantine-vue/core'
import { dragHandle } from '../../composables/create-tools'
import type { PdfPageEdit } from '../../composables/create-content'
import type { PdfContentObject } from '../../engine/types'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfPage, PdfRect } from '../../types'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfContentLayer' })

const props = defineProps<{
  page: PdfPage
  layerStyle: Record<string, string>
  toStyle: (rect: PdfRect) => Record<string, string>
}>()

const { controller, ui, tools, labels, getStyles } = usePdfContext()
const objects = shallowRef<PdfContentObject[]>([])
const selected = ref<number | null>(null)
const moved = shallowRef<PdfRect | null>(null)
const text = ref('')
const color = ref('#000000')
const fontSize = ref<number | string>(12)
const editor = ref<HTMLElement | null>(null)

const items = computed(() =>
  objects.value.filter(
    ({ type, text: content, rect }) =>
      (type === 'text' ? !!content?.trim() : type === 'image') && rect.width > 1 && rect.height > 1,
  ),
)
const current = computed(() => items.value.find(({ index }) => index === selected.value) ?? null)

async function load() {
  selected.value = null
  moved.value = null
  objects.value =
    (await controller.attempt(() => controller.content.getObjects(props.page.id))) ?? []
}

// Every change creates a new file, in which the objects have other positions.
watch(() => controller.state.value.source, load, { immediate: true })

async function select(item: PdfContentObject) {
  selected.value = item.index
  moved.value = null
  text.value = item.text ?? ''
  color.value = item.color ?? '#000000'
  fontSize.value = Math.round((item.fontSize ?? 12) * 10) / 10

  if (item.type === 'text') {
    await nextTick()
    editor.value?.querySelector('textarea')?.focus()
  }
}

async function apply(edit: Record<string, unknown> & { type: PdfPageEdit['type'] }) {
  const result = await controller.attempt(() =>
    controller.content.edit([{ ...edit, pageId: props.page.id } as unknown as PdfPageEdit]),
  )

  if (result?.replacedFonts) {
    ui.notify(labels.value.contentFontReplaced)
  }
}

function saveText() {
  const { value: item } = current

  if (!item) {
    return
  }

  const size = Number(fontSize.value)

  void apply({
    type: 'setText',
    index: item.index,
    text: text.value,
    ...(color.value !== item.color ? { color: color.value } : undefined),
    ...(size > 0 && Math.abs(size - (item.fontSize ?? 0)) > 0.05 ? { fontSize: size } : undefined),
  })
}

function remove() {
  if (current.value) {
    void apply({ type: 'remove', index: current.value.index })
  }
}

function drag(event: PointerEvent, item: PdfContentObject, handle: string | null) {
  if (event.button !== 0 || (!handle && selected.value !== item.index)) {
    return
  }

  event.preventDefault()
  event.stopPropagation()

  const page = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-page-id]')!
  const start = tools.toPage(props.page.id, page, event)
  const { rect } = item

  const move = (next: PointerEvent) => {
    const point = tools.toPage(props.page.id, page, next)

    moved.value = handle
      ? dragHandle(rect, handle, point, {
          ratio: next.shiftKey ? undefined : rect.width / rect.height,
        })
      : { ...rect, x: rect.x + point.x - start.x, y: rect.y + point.y - start.y }
  }
  const stop = (next: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)

    const { value: target } = moved

    if (!target || next.type === 'pointercancel') {
      moved.value = null
      return
    }

    if (handle) {
      void apply({ type: 'resize', index: item.index, rect: target })
    } else if (Math.hypot(target.x - rect.x, target.y - rect.y) > 1) {
      void apply({ type: 'move', index: item.index, dx: target.x - rect.x, dy: target.y - rect.y })
    }
  }

  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}
</script>

<template>
  <div v-bind="getStyles('overlay')" :style="props.layerStyle" data-content>
    <div
      v-for="item in items"
      :key="item.index"
      v-bind="
        getStyles('contentObject', {
          style: props.toStyle(selected === item.index && moved ? moved : item.rect),
        })
      "
      role="button"
      tabindex="0"
      :aria-label="`${item.type === 'text' ? labels.contentText : labels.tool.image}: ${item.text ?? ''}`"
      :data-selected="selected === item.index || undefined"
      :data-type="item.type"
      data-interactive
      @click="selected === item.index || select(item)"
      @keydown.enter.self.prevent.stop="select(item)"
      @keydown.delete.self.prevent.stop="selected === item.index && remove()"
      @keydown.esc.stop.prevent="selected = null"
      @pointerdown="drag($event, item, null)"
    >
      <template v-if="selected === item.index && item.type === 'image'">
        <span
          v-for="handle in ['nw', 'ne', 'se', 'sw']"
          :key="handle"
          v-bind="getStyles('handle')"
          :data-handle="handle"
          @pointerdown="drag($event, item, handle)"
        />
      </template>
    </div>
    <div
      v-if="current"
      ref="editor"
      v-bind="
        getStyles('contentEditor', {
          style: {
            left: `max(4px, min(${props.toStyle(current.rect).left}, 100% - 340px))`,
            top: `calc(${props.toStyle(current.rect).top} + ${props.toStyle(current.rect).height} + 8px)`,
          },
        })
      "
      data-interactive
      @keydown.esc.stop.prevent="selected = null"
      @keydown.stop
    >
      <template v-if="current.type === 'text'">
        <Textarea
          v-model="text"
          :aria-label="labels.contentReplace"
          autosize
          :min-rows="1"
          :max-rows="4"
          size="xs"
          @keydown.enter.exact.prevent="saveText"
        />
        <Group gap="xs" wrap="nowrap">
          <ColorInput v-model="color" size="xs" :aria-label="labels.color" format="hex" />
          <NumberInput
            v-model="fontSize"
            size="xs"
            :min="1"
            :max="400"
            :aria-label="labels.fontSize"
            w="70"
          />
          <Button size="xs" :style="{ flexShrink: 0 }" @click="saveText">{{ labels.apply }}</Button>
          <PdfButton icon="trash" :label="labels.delete" :size="30" color="red" @click="remove" />
        </Group>
      </template>
      <PdfButton
        v-else
        icon="trash"
        :label="labels.delete"
        :size="30"
        color="red"
        @click="remove"
      />
    </div>
  </div>
</template>
