<script setup lang="ts">
import { computed } from 'vue'
import { ActionIcon, Menu } from '@mantine-vue/core'
import { resolveGanttMenu } from '../../actions'
import { createActionContext, useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttActionMenu from './GanttActionMenu.vue'

defineOptions({ name: 'GanttMoreMenu' })

const ctx = useGanttContext()
const { config, labels } = ctx

const context = computed(() => createActionContext(ctx, 'chart'))
const items = computed(() =>
  resolveGanttMenu(
    config.value.moreMenu,
    context.value,
    config.value.actions,
    config.value.resolveMenu,
  ),
)
</script>

<template>
  <Menu
    v-if="items.length > 0"
    :with-initial-focus-placeholder="false"
    position="bottom-end"
    shadow="md"
  >
    <Menu.Target>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="30"
        :aria-label="labels.more"
        :title="labels.more"
      >
        <GanttActionIcon icon="dots" />
      </ActionIcon>
    </Menu.Target>
    <Menu.Dropdown>
      <GanttActionMenu :items="items" :context="context" />
    </Menu.Dropdown>
  </Menu>
</template>
