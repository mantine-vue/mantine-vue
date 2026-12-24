<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { Menu } from '@mantine-vue/core'
import { resolveGanttMenu, type GanttActionContext } from '../../actions'
import { createActionContext, useGanttContext } from '../../Gantt.context'
import GanttActionMenu from './GanttActionMenu.vue'

defineOptions({ name: 'GanttContextMenu' })

const ctx = useGanttContext()
const { controller, config, labels, ui } = ctx

const state = ui.contextMenu

// One menu for the whole chart. Thousands of rows do not need one each.
const context = computed<GanttActionContext>(() => {
  const menu = state.value
  const target = { date: menu?.time }

  switch (menu?.scope) {
    case 'column':
      return createActionContext(ctx, 'column', { column: controller.getColumn(menu.ids[0]) })
    case 'dependency':
      return createActionContext(ctx, 'dependency', {
        ...target,
        dependency: controller.getDependency(menu.ids[0]),
      })
    case 'timeline':
      return createActionContext(ctx, 'timeline', target)
    default:
      return createActionContext(ctx, 'task', {
        ...target,
        tasks: (menu?.ids ?? []).flatMap((id) => controller.getTask(id) ?? []),
      })
  }
})

const items = computed(() => {
  if (!state.value) {
    return []
  }

  const { taskMenu, columnMenu, dependencyMenu, timelineMenu, actions, resolveMenu } = config.value
  const menu = {
    task: taskMenu,
    column: columnMenu,
    dependency: dependencyMenu,
    timeline: timelineMenu,
  }[state.value.scope]

  return resolveGanttMenu(menu, context.value, actions, resolveMenu)
})

const anchorStyle = computed(() => ({
  position: 'fixed' as const,
  top: `${state.value?.y ?? 0}px`,
  left: `${state.value?.x ?? 0}px`,
  width: '0',
  height: '0',
}))

function onOpenedChange(opened: boolean) {
  const menu = state.value

  if (opened || !menu) {
    return
  }

  state.value = null

  void nextTick(() => {
    const { activeElement, body } = document

    // Actions that open something move the focus themselves.
    if (activeElement && activeElement !== body && activeElement.isConnected) {
      return
    }

    if (menu.trigger?.isConnected && menu.trigger.matches('button, [tabindex]')) {
      menu.trigger.focus({ preventScroll: true })
    } else if (menu.scope === 'task' && ui.activeCell.value) {
      void ui.focusCell(ui.activeCell.value)
    }
  })
}
</script>

<template>
  <Menu
    :with-initial-focus-placeholder="false"
    :opened="!!state && items.length > 0"
    position="bottom-start"
    shadow="md"
    width="max-content"
    :transition-props="{ duration: 0 }"
    :return-focus="false"
    :middlewares="{ flip: false, shift: { crossAxis: true, padding: 8 } }"
    @update:opened="onOpenedChange"
  >
    <Menu.Target>
      <!-- Only a position. The menu is labelled on its own. -->
      <span aria-hidden="true" :style="anchorStyle" />
    </Menu.Target>
    <Menu.Dropdown
      :aria-label="labels.moreActions"
      style="max-height: calc(100vh - 16px); overflow-y: auto"
    >
      <GanttActionMenu :items="items" :context="context" with-shortcuts />
    </Menu.Dropdown>
  </Menu>
</template>
