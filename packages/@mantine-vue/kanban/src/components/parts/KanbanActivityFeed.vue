<script setup lang="ts">
import { computed } from 'vue'
import { useKanbanContext } from '../../Kanban.context'
import { getFieldLabel } from '../../labels'
import type { KanbanActivity } from '../../types'

defineOptions({ name: 'KanbanActivityFeed' })

const props = withDefaults(
  defineProps<{
    /** Limits the list to one card. */
    cardId?: string

    /** Records to show. */
    limit?: number
  }>(),
  { cardId: undefined, limit: 20 },
)

const { controller, labels, config, getStyles } = useKanbanContext()

const records = computed(() =>
  controller.activity.value
    .filter((record) => props.cardId === undefined || record.entityId === props.cardId)
    .slice(0, props.limit),
)

function describe(record: KanbanActivity) {
  const { activityActions, activityChanges } = labels.value

  return record.action === 'updated' && record.changes.length > 0
    ? activityChanges(
        record.changes.map((change) => getFieldLabel(labels.value, change.field)).join(', '),
      )
    : activityActions[record.action]
}
</script>

<template>
  <ol v-if="records.length > 0" v-bind="getStyles('activity')">
    <li v-for="record in records" :key="record.id" v-bind="getStyles('activityItem')">
      <span>
        <strong>{{
          controller.getUser(record.userId)?.name ??
          (record.userId === controller.currentUser.value?.id
            ? controller.currentUser.value?.name
            : undefined) ??
          labels.unknownUser
        }}</strong>
        {{ describe(record) }}
        <template v-if="props.cardId === undefined"> “{{ record.title }}”</template>
        <template v-if="labels.activitySources[record.source]">
          ({{ labels.activitySources[record.source] }})
        </template>
      </span>
      <time :datetime="record.timestamp">{{ config.formatDateTime(record.timestamp) }}</time>
    </li>
  </ol>
  <div v-else v-bind="getStyles('activityEmpty')">{{ labels.noActivity }}</div>
</template>
