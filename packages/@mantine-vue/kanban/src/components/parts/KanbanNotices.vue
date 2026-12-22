<script setup lang="ts">
import { computed } from 'vue'
import { Button, Notification } from '@mantine-vue/core'
import type { KanbanNoticeItem } from '../../composables/use-kanban-ui'
import { useKanbanContext } from '../../Kanban.context'

defineOptions({ name: 'KanbanNotices' })

const { ui, labels, getStyles } = useKanbanContext()

const COLORS = { success: 'teal', info: 'gray', warning: 'yellow', error: 'red' } as const

const closeButtonProps = computed(() => ({ 'aria-label': labels.value.dismiss }) as any)

function runAction(notice: KanbanNoticeItem) {
  ui.dismissNotice(notice.id)
  notice.action?.run()
}
</script>

<template>
  <div v-bind="getStyles('notices')" aria-live="polite">
    <Notification
      v-for="notice in ui.notices.value"
      :key="notice.id"
      :color="COLORS[notice.status]"
      :close-button-props="closeButtonProps"
      :role="notice.status === 'error' ? 'alert' : 'status'"
      :data-status="notice.status"
      with-border
      @close="ui.dismissNotice(notice.id)"
    >
      <span v-bind="getStyles('noticeText')">{{ notice.message }}</span>
      <Button
        v-if="notice.action"
        variant="default"
        size="compact-xs"
        mt="xs"
        @click="runAction(notice)"
      >
        {{ notice.action.label }}
      </Button>
    </Notification>
  </div>
</template>
