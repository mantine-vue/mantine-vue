<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Button, Loader } from '@mantine-vue/core'
import {
  getCollapsedIds,
  moveOutlineItem,
  updateOutlineItem,
  type PdfOutlineMove,
} from '../../core/outline'
import { createId } from '../../core/utils'
import type { PdfOutlineItem } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfOutlineItems from './PdfOutlineItems.vue'

defineOptions({ name: 'PdfOutline' })

const { controller, labels, getStyles, ui, openUrl } = usePdfContext()
const { content, view } = controller
const collapsed = ref(new Set<string>())
const editable = computed(() => controller.can('editContent'))

onMounted(() => controller.attempt(content.loadOutline))
watch(controller.core.file, () => controller.attempt(content.loadOutline))
watch(
  content.outlineLoaded,
  () => {
    collapsed.value = new Set(getCollapsedIds(content.outline.value))
  },
  { immediate: true },
)

function open(item: PdfOutlineItem) {
  if (item.url) {
    openUrl(item.url)
    return
  }

  const index = item.pageId && controller.core.pageIndexes.value.get(item.pageId)

  if (typeof index === 'number') {
    view.goTo({ pageIndex: index, at: item.top === undefined ? undefined : { y: item.top } })
  }
}

function toggle(id: string) {
  const next = new Set(collapsed.value)

  if (!next.delete(id)) {
    next.add(id)
  }

  collapsed.value = next
}

const change = (items: PdfOutlineItem[]) => controller.attempt(() => content.setOutline(items))

function add() {
  const center = ui.getVisibleCenter()

  if (center) {
    void change([
      ...content.outline.value,
      {
        id: createId('bookmark'),
        title: labels.value.page(view.pageLabel.value),
        pageId: center.pageId,
        top: center.at.y,
        children: [],
      },
    ])
  }
}

const rename = (id: string, title: string) =>
  change(updateOutlineItem(content.outline.value, id, (item) => ({ ...item, title })))
const act = (id: string, action: PdfOutlineMove) =>
  change(moveOutlineItem(content.outline.value, id, action))
</script>

<template>
  <div v-bind="getStyles('panelBody')">
    <Loader v-if="!content.outlineLoaded.value && content.outline.value.length === 0" size="sm" />
    <p v-else-if="content.outline.value.length === 0" v-bind="getStyles('empty')">
      {{ labels.noOutline }}
    </p>
    <PdfOutlineItems
      v-else
      :items="content.outline.value"
      :editable="editable"
      :collapsed="collapsed"
      :level="0"
      @open="open"
      @toggle="toggle"
      @rename="rename"
      @action="act"
    />
    <Button v-if="editable" variant="subtle" size="compact-sm" mt="xs" @click="add">
      <template #leftSection><PdfActionIcon icon="plus" :size="14" /></template>
      {{ labels.addBookmark }}
    </Button>
  </div>
</template>
