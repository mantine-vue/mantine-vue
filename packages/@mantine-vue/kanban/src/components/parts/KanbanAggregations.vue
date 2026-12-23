<script setup lang="ts">
import type { KanbanAggregationResult } from '../../types'
import { useKanbanContext } from '../../Kanban.context'

defineOptions({ name: 'KanbanAggregations' })

const props = defineProps<{
  items: KanbanAggregationResult[]
}>()

const { getStyles } = useKanbanContext()
</script>

<template>
  <div v-if="props.items.length > 0" v-bind="getStyles('aggregations')">
    <span v-for="item in props.items" :key="item.id" :data-aggregation="item.id">
      {{ item.label }} <strong>{{ item.formatted }}</strong>
    </span>
  </div>
</template>
