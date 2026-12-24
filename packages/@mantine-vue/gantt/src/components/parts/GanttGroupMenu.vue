<script setup lang="ts">
import { computed } from 'vue'
import type { GanttAction } from '../../actions'
import { getColumnHeader } from '../../columns'
import { useGanttContext } from '../../Gantt.context'
import GanttToolbarMenu from './GanttToolbarMenu.vue'

defineOptions({ name: 'GanttGroupMenu' })

const { controller, config, labels } = useGanttContext()
const { view } = controller

const columns = computed(() =>
  config.value.groupOptions.flatMap((id) => controller.getColumn(id) ?? []),
)
const items = computed<GanttAction[]>(() => [
  {
    id: 'group:none',
    label: labels.value.noGrouping,
    checked: () => !view.groupBy,
    run: () => {
      view.groupBy = null
    },
  },
  ...columns.value.map((column) => ({
    id: `group:${column.id}`,
    label: getColumnHeader(column, labels.value),
    checked: () => view.groupBy === column.id,
    run: () => {
      view.groupBy = column.id
    },
  })),
])
const current = computed(() => {
  const column = view.groupBy ? controller.getColumn(view.groupBy) : undefined

  return column ? getColumnHeader(column, labels.value) : null
})
</script>

<template>
  <GanttToolbarMenu
    v-if="columns.length > 0"
    icon="group"
    :label="labels.groupBy"
    :value="current"
    :items="items"
  />
</template>
