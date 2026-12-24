<script setup lang="ts">
import { computed } from 'vue'
import { ActionIcon, Button } from '@mantine-vue/core'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttColumnsMenu from './GanttColumnsMenu.vue'
import GanttConflicts from './GanttConflicts.vue'
import GanttFilters from './GanttFilters.vue'
import GanttFullscreenButton from './GanttFullscreenButton.vue'
import GanttGroupMenu from './GanttGroupMenu.vue'
import GanttHistoryControls from './GanttHistoryControls.vue'
import GanttMoreMenu from './GanttMoreMenu.vue'
import GanttPlanMenu from './GanttPlanMenu.vue'
import GanttSearch from './GanttSearch.vue'
import { GanttSlot } from './GanttSlot'
import GanttViewMenu from './GanttViewMenu.vue'
import GanttZoomControls from './GanttZoomControls.vue'

defineOptions({ name: 'GanttToolbar' })

const { controller, config, labels, ui, layout, getStyles, slots, compact } = useGanttContext()

const canAdd = computed(
  () =>
    config.value.sections.addTask &&
    config.value.editable &&
    !controller.readOnly.value &&
    controller.can('task:create'),
)

const layoutIcons = { grid: 'columns', split: 'panes', timeline: 'timeline' } as const

function add() {
  const active = ui.activeCell.value ? ui.getRow(ui.activeCell.value.key) : undefined
  const isPlanOrder = controller.view.sort.length === 0 && !controller.view.groupBy

  void ui.actions.addTask(
    {},
    active?.type === 'task' && isPlanOrder ? { of: active.id, placement: 'after' } : undefined,
  )
}
</script>

<template>
  <div v-bind="getStyles('toolbar')" role="group" :aria-label="labels.toolbar">
    <slot>
      <GanttSlot v-if="slots.toolbarStart" name="toolbarStart" :payload="{ controller }" />
      <template v-if="canAdd">
        <ActionIcon
          v-if="compact"
          size="30"
          :aria-label="labels.addTask"
          :title="labels.addTask"
          @click="add"
        >
          <GanttActionIcon icon="plus" />
        </ActionIcon>
        <Button v-else size="xs" @click="add">
          <template #leftSection><GanttActionIcon icon="plus" :size="14" /></template>
          {{ labels.addTask }}
        </Button>
      </template>
      <GanttHistoryControls v-if="config.sections.history && !controller.readOnly.value" />
      <GanttSearch v-if="config.sections.search" />
      <div
        v-if="config.sections.filters || (config.sections.groupBy && layout !== 'timeline')"
        data-tools
      >
        <GanttFilters v-if="config.sections.filters" />
        <GanttGroupMenu v-if="config.sections.groupBy && layout !== 'timeline'" />
      </div>
      <GanttMoreMenu v-if="compact && config.sections.more" />
      <div v-bind="getStyles('toolbarEnd')">
        <GanttSlot v-if="slots.toolbarEnd" name="toolbarEnd" :payload="{ controller }" />
        <div
          v-if="compact && config.sections.view"
          role="group"
          :aria-label="labels.layout"
          data-layout-switch
        >
          <ActionIcon
            v-for="(icon, mode) in layoutIcons"
            :key="mode"
            size="30"
            :variant="layout === mode ? 'filled' : 'subtle'"
            :color="layout === mode ? undefined : 'gray'"
            :aria-pressed="layout === mode"
            :aria-label="labels.layouts[mode]"
            :title="labels.layouts[mode]"
            @click="controller.view.layout = mode"
          >
            <GanttActionIcon :icon="icon" />
          </ActionIcon>
        </div>
        <GanttConflicts v-if="config.sections.conflicts" />
        <GanttZoomControls v-if="config.sections.zoom && layout !== 'grid'" />
        <div data-tools>
          <GanttViewMenu v-if="config.sections.view" />
          <GanttColumnsMenu
            v-if="
              config.sections.columns && layout !== 'timeline' && (!compact || layout === 'grid')
            "
          />
        </div>
        <GanttPlanMenu v-if="config.sections.plan" />
        <GanttFullscreenButton v-if="config.sections.fullscreen" />
        <GanttMoreMenu v-if="!compact && config.sections.more" />
      </div>
    </slot>
  </div>
</template>
