<script setup lang="ts">
import { computed } from 'vue'
import { ActionIcon } from '@mantine-vue/core'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'

defineOptions({ name: 'GanttFullscreenButton' })

const { config, labels, ui } = useGanttContext()

const label = computed(() =>
  config.value.fullscreen ? labels.value.exitFullscreen : labels.value.fullscreen,
)
</script>

<template>
  <ActionIcon
    variant="subtle"
    color="gray"
    size="30"
    :aria-label="label"
    :title="label"
    @click="ui.actions.toggleFullscreen()"
  >
    <GanttActionIcon :icon="config.fullscreen ? 'exitFullscreen' : 'fullscreen'" />
  </ActionIcon>
</template>
