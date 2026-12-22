<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { Menu } from '@mantine-vue/core'
import { resolveKanbanMenu, type KanbanActionContext } from '../../actions'
import { createActionContext, useKanbanContext } from '../../Kanban.context'
import KanbanActionMenu from './KanbanActionMenu.vue'

defineOptions({ name: 'KanbanContextMenu' })

const ctx = useKanbanContext()
const { controller, config, labels, ui } = ctx

const state = ui.contextMenu

// One menu for the whole board. Thousands of cards do not need one each.
const context = computed<KanbanActionContext>(() => {
  const menu = state.value

  switch (menu?.scope) {
    case 'column':
      return createActionContext(ctx, 'column', { column: controller.getColumn(menu.ids[0]) })
    case 'swimlane':
      return createActionContext(ctx, 'swimlane', {
        swimlane: controller.laneLayout.value.byId.get(menu.ids[0])?.swimlane,
      })
    default:
      return createActionContext(ctx, 'card', {
        cards: (menu?.ids ?? []).flatMap((id) => controller.getCard(id) ?? []),
      })
  }
})

const items = computed(() => {
  if (!state.value) {
    return []
  }

  const { cardMenu, columnMenu, swimlaneMenu, actions, resolveMenu } = config.value
  const menu = { card: cardMenu, column: columnMenu, swimlane: swimlaneMenu }[state.value.scope]

  return resolveKanbanMenu(menu, context.value, actions, resolveMenu)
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

    if (menu.trigger?.isConnected) {
      menu.trigger.focus()
    } else if (menu.scope === 'card') {
      ui.findCard(menu.ids[0])?.focus()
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
    @update:opened="onOpenedChange"
  >
    <Menu.Target>
      <!-- Only a position. The menu is labelled on its own. -->
      <span aria-hidden="true" :style="anchorStyle" />
    </Menu.Target>
    <Menu.Dropdown :aria-label="labels.moreActions">
      <KanbanActionMenu :items="items" :context="context" with-shortcuts />
    </Menu.Dropdown>
  </Menu>
</template>
