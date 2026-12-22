<script setup lang="ts">
import { computed } from 'vue'
import { ActionIcon, Menu } from '@mantine-vue/core'
import { resolveKanbanMenu } from '../../actions'
import { createActionContext, useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanActionMenu from './KanbanActionMenu.vue'

defineOptions({ name: 'KanbanBoardMenu' })

const ctx = useKanbanContext()
const { config, labels } = ctx

const context = computed(() => createActionContext(ctx, 'board'))
const items = computed(() =>
  resolveKanbanMenu(
    config.value.boardMenu,
    context.value,
    config.value.actions,
    config.value.resolveMenu,
  ),
)
</script>

<template>
  <Menu
    :with-initial-focus-placeholder="false"
    v-if="items.length > 0"
    position="bottom-end"
    shadow="md"
  >
    <Menu.Target>
      <ActionIcon variant="subtle" color="gray" size="30" :aria-label="labels.moreActions">
        <KanbanActionIcon icon="dots" />
      </ActionIcon>
    </Menu.Target>
    <Menu.Dropdown>
      <KanbanActionMenu :items="items" :context="context" />
    </Menu.Dropdown>
  </Menu>
</template>
