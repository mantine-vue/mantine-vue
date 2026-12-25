<script setup lang="ts">
import { Kbd, Menu } from '@mantine-vue/core'
import type { GanttActionContext, ResolvedGanttAction } from '../../actions'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'

defineOptions({ name: 'GanttActionMenu' })

const props = defineProps<{
  items: ResolvedGanttAction[]

  context: GanttActionContext

  /** Whether keyboard hints are shown. */
  withShortcuts?: boolean
}>()

const { ui } = useGanttContext()

function onSelect(item: ResolvedGanttAction) {
  void ui.keepFocus(() => item.action?.run?.(props.context))
}
</script>

<template>
  <template v-for="item in props.items" :key="item.key">
    <Menu.Divider v-if="!item.action" />
    <Menu.Sub v-else-if="item.children" floating-strategy="fixed">
      <Menu.Sub.Target>
        <Menu.Sub.Item :disabled="!item.enabled" :data-action="item.key">
          <template #leftSection>
            <GanttActionIcon :icon="item.action.icon" />
          </template>
          {{ item.label }}
        </Menu.Sub.Item>
      </Menu.Sub.Target>
      <Menu.Sub.Dropdown style="max-height: min(360px, 70vh); overflow-y: auto">
        <GanttActionMenu :items="item.children" :context="props.context" />
      </Menu.Sub.Dropdown>
    </Menu.Sub>
    <Menu.Item
      v-else
      :disabled="!item.enabled"
      :color="item.action.color"
      :role="item.checked === undefined ? undefined : 'menuitemcheckbox'"
      :aria-checked="item.checked"
      :data-action="item.key"
      @click="onSelect(item)"
    >
      <template v-if="item.action.icon" #leftSection>
        <GanttActionIcon :icon="item.action.icon" />
      </template>
      <template
        v-if="item.checked || (props.withShortcuts && item.action.shortcutLabel)"
        #rightSection
      >
        <GanttActionIcon v-if="item.checked" icon="check" :size="14" />
        <Kbd v-else size="xs">{{ item.action.shortcutLabel }}</Kbd>
      </template>
      {{ item.label }}
    </Menu.Item>
  </template>
</template>
