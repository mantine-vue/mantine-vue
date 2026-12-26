<script setup lang="ts">
import { computed, ref } from 'vue'
import { Menu, TextInput, UnstyledButton } from '@mantine-vue/core'
import type { PdfOutlineItem } from '../../types'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'

defineOptions({ name: 'PdfOutlineItems' })

const props = defineProps<{
  items: PdfOutlineItem[]
  editable: boolean
  collapsed: Set<string>
  level: number
}>()

const emit = defineEmits<{
  open: [item: PdfOutlineItem]
  toggle: [id: string]
  rename: [id: string, title: string]
  action: [id: string, action: 'up' | 'down' | 'indent' | 'outdent' | 'remove']
}>()

const { labels, getStyles } = usePdfContext()
const editing = ref<string | null>(null)
const title = ref('')
const isExpanded = computed(() => (id: string) => !props.collapsed.has(id))

function edit(item: PdfOutlineItem) {
  editing.value = item.id
  title.value = item.title
}

function finish(isCancelled = false) {
  if (editing.value && !isCancelled && title.value.trim()) {
    emit('rename', editing.value, title.value.trim())
  }

  editing.value = null
}
</script>

<template>
  <ul v-bind="getStyles('outlineList')" :data-root="props.level === 0 || undefined">
    <li v-for="(item, index) in props.items" :key="item.id">
      <div v-bind="getStyles('outlineItem')">
        <UnstyledButton
          v-if="item.children.length > 0"
          v-bind="getStyles('outlineToggle')"
          :aria-expanded="isExpanded(item.id)"
          :aria-label="item.title"
          @click="emit('toggle', item.id)"
        >
          <PdfActionIcon :icon="isExpanded(item.id) ? 'chevronDown' : 'chevronRight'" :size="14" />
        </UnstyledButton>
        <span v-else v-bind="getStyles('outlineToggle')" />
        <TextInput
          v-if="editing === item.id"
          v-model="title"
          size="xs"
          :aria-label="labels.bookmarkTitle"
          autofocus
          style="flex: 1"
          @blur="finish()"
          @keydown.enter.prevent="finish()"
          @keydown.esc.stop.prevent="finish(true)"
          @vue:mounted="({ el }: any) => el?.querySelector?.('input')?.focus()"
        />
        <UnstyledButton
          v-else
          v-bind="getStyles('outlineTitle')"
          dir="auto"
          :style="{
            fontWeight: item.bold ? 700 : undefined,
            fontStyle: item.italic ? 'italic' : undefined,
          }"
          @click="emit('open', item)"
          @dblclick="props.editable && edit(item)"
        >
          {{ item.title }}
        </UnstyledButton>
        <Menu
          v-if="props.editable"
          position="bottom-end"
          shadow="md"
          :with-initial-focus-placeholder="false"
        >
          <Menu.Target>
            <UnstyledButton
              v-bind="getStyles('outlineMenu')"
              :aria-label="`${labels.edit}: ${item.title}`"
            >
              <PdfActionIcon icon="dots" :size="14" />
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item @click="edit(item)">{{ labels.rename }}</Menu.Item>
            <Menu.Item :disabled="index === 0" @click="emit('action', item.id, 'up')">
              {{ labels.moveUp }}
            </Menu.Item>
            <Menu.Item
              :disabled="index === props.items.length - 1"
              @click="emit('action', item.id, 'down')"
            >
              {{ labels.moveDown }}
            </Menu.Item>
            <Menu.Item :disabled="index === 0" @click="emit('action', item.id, 'indent')">
              {{ labels.indent }}
            </Menu.Item>
            <Menu.Item :disabled="props.level === 0" @click="emit('action', item.id, 'outdent')">
              {{ labels.outdent }}
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item color="red" @click="emit('action', item.id, 'remove')">
              {{ labels.delete }}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
      <PdfOutlineItems
        v-if="item.children.length > 0 && isExpanded(item.id)"
        :items="item.children"
        :editable="props.editable"
        :collapsed="props.collapsed"
        :level="props.level + 1"
        @open="emit('open', $event)"
        @toggle="emit('toggle', $event)"
        @rename="(id, value) => emit('rename', id, value)"
        @action="(id, action) => emit('action', id, action)"
      />
    </li>
  </ul>
</template>
