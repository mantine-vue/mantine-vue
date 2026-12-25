<script setup lang="ts">
import { computed } from 'vue'
import { Menu } from '@mantine-vue/core'
import { resolveGanttMenu, type GanttActionScope, type GanttMenuItem } from '../../actions'
import { createActionContext, useGanttContext } from '../../Gantt.context'
import type { GanttIconName } from '../../icons/icon-paths'
import GanttActionMenu from './GanttActionMenu.vue'
import GanttToolbarButton from './GanttToolbarButton.vue'

defineOptions({ name: 'GanttToolbarMenu' })

const props = withDefaults(
  defineProps<{
    icon: GanttIconName
    label: string
    items: GanttMenuItem[]
    value?: string | number | null
    scope?: GanttActionScope

    /** Whether the menu stays open after a choice. */
    keepOpen?: boolean
  }>(),
  { value: null, scope: 'chart', keepOpen: false },
)

const ctx = useGanttContext()

const context = computed(() => createActionContext(ctx, props.scope))
const actions = computed(() =>
  resolveGanttMenu(
    props.items,
    context.value,
    ctx.config.value.actions,
    ctx.config.value.resolveMenu,
  ),
)
</script>

<template>
  <Menu
    v-if="actions.length > 0"
    position="bottom-end"
    shadow="md"
    :close-on-item-click="!props.keepOpen"
  >
    <Menu.Target>
      <GanttToolbarButton :icon="props.icon" :label="props.label" :value="props.value" />
    </Menu.Target>
    <Menu.Dropdown style="max-height: min(480px, 70vh); overflow-y: auto">
      <GanttActionMenu :items="actions" :context="context" />
    </Menu.Dropdown>
  </Menu>
</template>
