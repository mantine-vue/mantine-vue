<script setup lang="ts">
import { computed } from 'vue'
import type { GanttAction } from '../../actions'
import { getColumnHeader } from '../../columns'
import { useGanttContext } from '../../Gantt.context'
import GanttToolbarMenu from './GanttToolbarMenu.vue'

defineOptions({ name: 'GanttColumnsMenu' })

const { controller, labels } = useGanttContext()

const visible = computed(() => new Set(controller.visibleColumns.value.map(({ id }) => id)))

const items = computed<(GanttAction | string)[]>(() => [
  {
    id: 'columns:reset',
    label: labels.value.resetColumns,
    icon: 'undo',
    run: () => controller.resetColumns(),
  },
  'divider',
  ...controller.columns.value.map((column) => ({
    id: `columns:${column.id}`,
    label: getColumnHeader(column, labels.value),
    checked: () => visible.value.has(column.id),
    // Without the names nobody knows what a row is about.
    enabled: () =>
      column.id !== 'name' && (visible.value.size > 1 || !visible.value.has(column.id)),
    run: () => controller.toggleColumn(column.id),
  })),
])
</script>

<template>
  <GanttToolbarMenu icon="columns" :label="labels.columnSettings" :items="items" keep-open />
</template>
