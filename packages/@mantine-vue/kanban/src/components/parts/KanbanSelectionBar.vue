<script setup lang="ts">
import { computed } from 'vue'
import { ActionIcon, Button, CloseButton, Menu } from '@mantine-vue/core'
import { resolveKanbanMenu, type ResolvedKanbanAction } from '../../actions'
import { createActionContext, useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanActionMenu from './KanbanActionMenu.vue'

defineOptions({ name: 'KanbanSelectionBar' })

const ctx = useKanbanContext()
const { controller, config, labels, ui, compact, getStyles } = ctx

const cards = computed(() => controller.selectedCards.value)
const context = computed(() => createActionContext(ctx, 'selection', { cards: cards.value }))
const items = computed(() =>
  cards.value.length === 0
    ? []
    : resolveKanbanMenu(
        config.value.selectionActions,
        context.value,
        config.value.actions,
        config.value.resolveMenu,
      ).filter((item) => item.action),
)

function run(item: ResolvedKanbanAction) {
  void ui.keepFocus(
    cards.value.map((card) => card.id),
    () => item.action?.run?.(context.value),
  )
}

function clear() {
  const [first] = cards.value

  controller.clearSelection()

  // The bar disappears together with the button that has the focus.
  if (first) {
    void ui.focusCard(first.id)
  }
}
</script>

<template>
  <div
    v-if="cards.length > 0"
    v-bind="getStyles('selectionBar')"
    role="toolbar"
    :aria-label="labels.selection"
  >
    <CloseButton size="sm" :aria-label="labels.clearSelection" @click="clear" />
    <span v-bind="getStyles('selectionCount')" role="status">
      {{ labels.cardCount(cards.length) }}
    </span>
    <template v-for="item in items" :key="item.key">
      <Menu :with-initial-focus-placeholder="false" v-if="item.children" position="top" shadow="md">
        <Menu.Target>
          <ActionIcon
            v-if="compact"
            variant="subtle"
            color="gray"
            :disabled="!item.enabled"
            :aria-label="item.label"
          >
            <KanbanActionIcon :icon="item.action!.icon" />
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
              <KanbanActionIcon :icon="item.action!.icon" :size="14" />
            </template>
            {{ item.label }}
          </Button>
        </Menu.Target>
        <Menu.Dropdown style="max-height: min(360px, 60vh); overflow-y: auto">
          <KanbanActionMenu :items="item.children" :context="context" />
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
        <KanbanActionIcon :icon="item.action!.icon" />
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
          <KanbanActionIcon :icon="item.action!.icon" :size="14" />
        </template>
        {{ item.label }}
      </Button>
    </template>
  </div>
</template>
