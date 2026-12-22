<script setup lang="ts">
import { computed } from 'vue'
import type { KanbanLimitStatus } from '../../core/aggregate'
import { useKanbanContext } from '../../Kanban.context'

defineOptions({ name: 'KanbanLimitBadge' })

const props = defineProps<{
  status: KanbanLimitStatus
}>()

const { labels, getStyles } = useKanbanContext()

const text = computed(() => {
  const { count, min, max } = props.status

  if (max !== undefined) {
    return `${count}/${max}`
  }

  return min === undefined ? String(count) : `${count} (≥${min})`
})

/** Colors alone are not enough to tell that a limit is violated. */
const label = computed(() => {
  const { state, count, min, max } = props.status

  switch (state) {
    case 'above':
      return labels.value.limitAbove(count, max!)
    case 'below':
      return labels.value.limitBelow(count, min!)
    default:
      return max === undefined ? labels.value.cardCount(count) : `${count}/${max}`
  }
})
</script>

<template>
  <span
    v-bind="getStyles('count')"
    :data-state="props.status.state"
    role="img"
    :aria-label="label"
    :title="label"
  >
    {{ text }}
  </span>
</template>
