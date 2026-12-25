<script setup lang="ts">
import { computed } from 'vue'
import { Button, Notification } from '@mantine-vue/core'
import type { GanttNoticeItem } from '../../composables/use-gantt-ui'
import { useGanttContext } from '../../Gantt.context'

defineOptions({ name: 'GanttNotices' })

const { ui, labels, getStyles } = useGanttContext()

const COLORS = { success: 'teal', info: 'gray', warning: 'yellow', error: 'red' } as const

const closeButtonProps = computed(() => ({ 'aria-label': labels.value.dismiss }) as any)

function runAction(notice: GanttNoticeItem) {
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
        size="compact-sm"
        mt="xs"
        @click="runAction(notice)"
      >
        {{ notice.action.label }}
      </Button>
    </Notification>
  </div>
</template>
