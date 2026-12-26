<script setup lang="ts">
import { computed } from 'vue'
import { Notification } from '@mantine-vue/core'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfNotices' })

const { ui, labels, getStyles } = usePdfContext()
const COLORS = { success: 'teal', info: 'gray', error: 'red' } as const
const closeButtonProps = computed(() => ({ 'aria-label': labels.value.dismiss }) as any)
</script>

<template>
  <div v-bind="getStyles('notices')" aria-live="polite">
    <Notification
      v-for="notice in ui.notices.value"
      :key="notice.id"
      :color="COLORS[notice.kind]"
      :close-button-props="closeButtonProps"
      :role="notice.kind === 'error' ? 'alert' : 'status'"
      with-border
      @close="ui.dismiss(notice.id)"
    >
      {{ notice.message }}
    </Notification>
  </div>
</template>
