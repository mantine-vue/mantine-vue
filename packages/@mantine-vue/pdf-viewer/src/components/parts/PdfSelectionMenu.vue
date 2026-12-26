<script setup lang="ts">
import { computed } from 'vue'
import { getVisibleBounds } from '../../core/annotations'
import { applyMatrix, getBounds, getCorners, getPageMatrix, unionRects } from '../../core/geometry'
import { usePdfContext } from '../../PdfViewer.context'
import type { PdfRect } from '../../types'
import type { PdfTool } from '../../composables/create-ui'
import PdfButton from './PdfButton.vue'
import PdfColorPopover from './PdfColorPopover.vue'
import { PdfSlot } from './PdfSlot'

defineOptions({ name: 'PdfSelectionMenu' })

const props = defineProps<{ dir: string }>()

const { controller, ui, tools, labels, config, getStyles, slots } = usePdfContext()
const { annotations, view, core } = controller

const selection = computed(() =>
  annotations.selected.value.length > 0 ? annotations.selected.value : null,
)
const text = computed(() => (ui.tool.value === 'select' ? tools.textSelection.value : null))

/** Place on the pages, in pixels of the document. */
const anchor = computed(() => {
  if (tools.isDragging.value || annotations.editingId.value) {
    return null
  }

  const target: { pageId: string; rect: PdfRect } | null = text.value
    ? { pageId: text.value.parts[0]!.pageId, rect: unionRects(text.value.parts[0]!.rects) }
    : selection.value
      ? {
          pageId: selection.value[0]!.pageId,
          rect: unionRects(
            selection.value
              .filter(({ pageId }) => pageId === selection.value![0]!.pageId)
              .map(getVisibleBounds),
          ),
        }
      : null
  const index = target ? core.pageIndexes.value.get(target.pageId) : undefined
  const page = view.layout.value.pages.find((item) => item.index === index)
  const box = index === undefined ? undefined : view.boxes.value[index]

  if (!target || !page || !box) {
    return null
  }

  const matrix = getPageMatrix(box.box, box.rotation, view.scale.value)
  const bounds = getBounds(getCorners(target.rect).map((corner) => applyMatrix(matrix, corner)))
  const { left, top, width, height } = view.scroll.value
  const isAbove = page.y + bounds.y - 64 > top
  const y = isAbove
    ? page.y + bounds.y - (selection.value ? 36 : 12)
    : Math.min(page.y + bounds.y + bounds.height + 12, top + height - 60)

  return {
    left: `${Math.min(Math.max(page.x + bounds.x + bounds.width / 2, left + 130), left + width - 130)}px`,
    top: `${y}px`,
    isAbove,
  }
})

const canDelete = computed(() =>
  selection.value?.every(
    (annotation) => !annotation.locked && controller.can('annotation:delete', annotation),
  ),
)
const canChange = computed(() => selection.value?.every(tools.canEdit))
const hasColor = computed(
  () =>
    canChange.value &&
    selection.value!.some(
      ({ type }) => !['image', 'signature', 'link', 'other', 'attachment'].includes(type),
    ),
)

const TEXT_ACTIONS: { tool: PdfTool; icon: 'highlight' | 'underline' | 'strikeout' }[] = [
  { tool: 'highlight', icon: 'highlight' },
  { tool: 'underline', icon: 'underline' },
  { tool: 'strikeout', icon: 'strikeout' },
]

async function copyText() {
  await controller.attempt(async () => {
    core.assertCan('copy')
    await navigator.clipboard.writeText(text.value!.text)
    core.log('copy')
    ui.notify(labels.value.textCopied, 'success')
  })
}

function comment() {
  const added = tools.markSelection('highlight')

  if (added[0]) {
    annotations.select(added[0].id)
    annotations.editingId.value = added[0].id
    ui.panel.value = 'comments'
  }
}

function openComments() {
  ui.panel.value = 'comments'
}

function search() {
  const query = text.value!.text.trim().slice(0, 100)

  ui.panel.value = 'search'
  void controller.search.run(query, { from: view.pageIndex.value })
}

function remove() {
  const { size } = annotations.selection.value

  void controller.attempt(() => {
    annotations.remove(annotations.selection.value)
    ui.announce(labels.value.announceRemoved(size))
  })
}
</script>

<template>
  <div
    v-if="anchor && (text || selection)"
    v-bind="getStyles('selectionMenu', { style: { left: anchor.left, top: anchor.top } })"
    role="toolbar"
    :aria-label="labels.tools"
    :dir="props.dir"
    :data-above="anchor.isAbove || undefined"
    data-interactive
    @pointerdown.stop
    @pointerup.stop
    @mousedown="!($event.target as Element).closest('input') && $event.preventDefault()"
  >
    <template v-if="text">
      <template v-if="controller.can('annotate')">
        <PdfButton
          v-for="item in TEXT_ACTIONS"
          :key="item.tool"
          :icon="item.icon"
          :label="labels.tool[item.tool]"
          @click="tools.markSelection(item.tool)"
        />
      </template>
      <PdfButton
        v-if="controller.can('comment') && controller.can('annotate') && config.sections.comments"
        icon="comments"
        :label="labels.addComment"
        @click="comment"
      />
      <PdfButton
        v-if="ui.mode.value === 'protect' && controller.security.canRedact.value"
        icon="redactText"
        :label="labels.tool.redactText"
        @click="tools.markSelection('redactText')"
      />
      <PdfButton v-if="controller.can('copy')" icon="copy" :label="labels.copy" @click="copyText" />
      <PdfButton
        v-if="config.sections.search"
        icon="search"
        :label="labels.search"
        @click="search"
      />
    </template>
    <template v-else-if="selection">
      <PdfColorPopover
        v-if="hasColor"
        :label="labels.color"
        :model-value="selection[0]!.style.color"
        @update:model-value="
          $event &&
          controller.attempt(() =>
            annotations.update(
              annotations.selection.value,
              { style: { color: $event } },
              { mergeKey: 'color' },
            ),
          )
        "
      />
      <PdfButton
        v-if="config.sections.comments && selection.length === 1"
        icon="comments"
        :label="labels.comment"
        @click="openComments"
      />
      <PdfButton
        v-if="canChange"
        icon="sliders"
        :label="labels.panels.properties"
        @click="ui.panel.value = 'properties'"
      />
      <PdfButton
        v-if="canChange && controller.can('annotate')"
        icon="copy"
        :label="labels.duplicate"
        @click="controller.attempt(() => annotations.duplicate())"
      />
      <PdfButton v-if="canDelete" icon="trash" color="red" :label="labels.delete" @click="remove" />
    </template>
    <PdfSlot
      v-if="slots.selectionMenu"
      name="selectionMenu"
      :payload="{ annotations: selection ?? [], text, controller }"
    />
  </div>
</template>
