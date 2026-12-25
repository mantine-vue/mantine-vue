<script setup lang="ts">
import { computed } from 'vue'
import { ActionIcon, Button, CloseButton, Menu } from '@mantine-vue/core'
import { resolveGanttMenu, type ResolvedGanttAction } from '../../actions'
import { createActionContext, useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttActionMenu from './GanttActionMenu.vue'

defineOptions({ name: 'GanttSelectionBar' })

const ctx = useGanttContext()
const { controller, config, labels, ui, compact, getStyles } = ctx

const tasks = computed(() =>
  [...controller.selectedIds.value].flatMap((id) => controller.getTask(id) ?? []),
)
const context = computed(() => createActionContext(ctx, 'selection', { tasks: tasks.value }))
const items = computed(() =>
  tasks.value.length < 2
    ? []
    : resolveGanttMenu(
        config.value.selectionActions,
        context.value,
        config.value.actions,
        config.value.resolveMenu,
      ).filter((item) => item.action),
)

function run(item: ResolvedGanttAction) {
  void ui.keepFocus(() => item.action?.run?.(context.value))
}

function clear() {
  controller.setSelection([])

  // The bar disappears together with the button that has the focus.
  if (ui.activeCell.value) {
    void ui.focusRow(ui.activeCell.value.key)
  }
}
</script>

<template>
  <div
    v-if="tasks.length > 1"
    v-bind="getStyles('selectionBar')"
    role="toolbar"
    :aria-label="labels.moreActions"
  >
    <CloseButton size="sm" :aria-label="labels.clearSelection" @click="clear" />
    <span v-bind="getStyles('selectionCount')" role="status">
      {{ labels.selection(tasks.length) }}
    </span>
    <template v-for="item in items" :key="item.key">
      <Menu v-if="item.children" position="top" shadow="md">
        <Menu.Target>
          <ActionIcon
            v-if="compact"
            variant="subtle"
            color="gray"
            :disabled="!item.enabled"
            :aria-label="item.label"
          >
            <GanttActionIcon :icon="item.action!.icon" />
          </ActionIcon>
          <Button
            v-else
            variant="subtle"
            color="gray"
            size="compact-sm"
            :disabled="!item.enabled"
            :data-action="item.key"
          >
            <template #leftSection>
              <GanttActionIcon :icon="item.action!.icon" :size="14" />
            </template>
            {{ item.label }}
          </Button>
        </Menu.Target>
        <Menu.Dropdown style="max-height: min(360px, 60vh); overflow-y: auto">
          <GanttActionMenu :items="item.children" :context="context" />
        </Menu.Dropdown>
      </Menu>
      <ActionIcon
        v-else-if="compact"
        variant="subtle"
        :color="item.action!.color ?? 'gray'"
        :disabled="!item.enabled"
        :aria-label="item.label"
        @click="run(item)"
      >
        <GanttActionIcon :icon="item.action!.icon" />
      </ActionIcon>
      <Button
        v-else
        variant="subtle"
        :color="item.action!.color ?? 'gray'"
        size="compact-sm"
        :disabled="!item.enabled"
        :data-action="item.key"
        @click="run(item)"
      >
        <template #leftSection>
          <GanttActionIcon :icon="item.action!.icon" :size="14" />
        </template>
        {{ item.label }}
      </Button>
    </template>
  </div>
</template>
