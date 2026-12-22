<script setup lang="ts">
import { Kbd, Menu } from '@mantine-vue/core'
import type { KanbanActionContext, ResolvedKanbanAction } from '../../actions'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'

defineOptions({ name: 'KanbanActionMenu' })

const props = defineProps<{
  items: ResolvedKanbanAction[]

  context: KanbanActionContext

  /** Whether keyboard hints are shown. */
  withShortcuts?: boolean
}>()

const { ui } = useKanbanContext()

function onSelect(item: ResolvedKanbanAction) {
  void ui.keepFocus(
    props.context.cards.map((card) => card.id),
    () => item.action?.run?.(props.context),
  )
}
</script>

<template>
  <template v-for="item in props.items" :key="item.key">
    <Menu.Divider v-if="!item.action" />
    <Menu.Sub v-else-if="item.children">
      <Menu.Sub.Target>
        <Menu.Sub.Item :disabled="!item.enabled" :data-action="item.key">
          <template #leftSection>
            <KanbanActionIcon :icon="item.action.icon" />
          </template>
          {{ item.label }}
        </Menu.Sub.Item>
      </Menu.Sub.Target>
      <Menu.Sub.Dropdown style="max-height: min(360px, 70vh); overflow-y: auto">
        <KanbanActionMenu :items="item.children" :context="props.context" />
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
        <KanbanActionIcon :icon="item.action.icon" />
      </template>
      <template
        v-if="item.checked || (props.withShortcuts && item.action.shortcutLabel)"
        #rightSection
      >
        <KanbanActionIcon v-if="item.checked" icon="check" :size="14" />
        <Kbd v-else size="xs">{{ item.action.shortcutLabel }}</Kbd>
      </template>
      {{ item.label }}
    </Menu.Item>
  </template>
</template>
