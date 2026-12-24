<script setup lang="ts">
import { computed } from 'vue'
import { ActionIcon, Group } from '@mantine-vue/core'
import type { GanttAction } from '../../actions'
import { MAX_DAY_WIDTH, MIN_DAY_WIDTH } from '../../composables/use-gantt-viewport'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttToolbarMenu from './GanttToolbarMenu.vue'

defineOptions({ name: 'GanttZoomControls' })

const { labels, viewport, compact } = useGanttContext()

const getLabel = (id: string, label?: string) => label ?? labels.value.zoomLevels[id] ?? id

const items = computed(() => [
  ...viewport.zoomLevels.value.map(
    (level): GanttAction => ({
      id: `zoom:${level.id}`,
      label: getLabel(level.id, level.label),
      checked: () => viewport.zoomLevel.value.id === level.id,
      run: () => viewport.setDayWidth(level.dayWidth),
    }),
  ),
  'divider',
  'zoomToFit',
  'today',
])
const current = computed(() => {
  const { id, label } = viewport.zoomLevel.value

  return getLabel(id, label)
})
</script>

<template>
  <Group gap="2" wrap="nowrap">
    <ActionIcon
      v-if="!compact"
      variant="subtle"
      color="gray"
      size="30"
      :disabled="viewport.dayWidth.value <= MIN_DAY_WIDTH"
      :aria-label="labels.zoomOut"
      :title="labels.zoomOut"
      @click="viewport.zoomOut()"
    >
      <GanttActionIcon icon="zoomOut" />
    </ActionIcon>
    <ActionIcon
      v-if="compact"
      variant="subtle"
      color="gray"
      size="30"
      :aria-label="labels.zoomToFit"
      :title="labels.zoomToFit"
      @click="viewport.fit()"
    >
      <GanttActionIcon icon="fit" />
    </ActionIcon>
    <GanttToolbarMenu icon="calendar" :label="current" :items="items" />
    <ActionIcon
      v-if="!compact"
      variant="subtle"
      color="gray"
      size="30"
      :disabled="viewport.dayWidth.value >= MAX_DAY_WIDTH"
      :aria-label="labels.zoomIn"
      :title="labels.zoomIn"
      @click="viewport.zoomIn()"
    >
      <GanttActionIcon icon="zoomIn" />
    </ActionIcon>
  </Group>
</template>
