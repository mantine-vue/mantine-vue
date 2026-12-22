<script setup lang="ts">
import { useKanbanContext } from '../../Kanban.context'
import KanbanBoardMenu from './KanbanBoardMenu.vue'
import KanbanFilters from './KanbanFilters.vue'
import KanbanGroupMenu from './KanbanGroupMenu.vue'
import KanbanHistoryControls from './KanbanHistoryControls.vue'
import KanbanSearch from './KanbanSearch.vue'
import { KanbanSlot } from './KanbanSlot'
import KanbanSortMenu from './KanbanSortMenu.vue'
import KanbanViewMenu from './KanbanViewMenu.vue'

defineOptions({ name: 'KanbanToolbar' })

const { controller, config, labels, getStyles, slots } = useKanbanContext()
</script>

<template>
  <div v-bind="getStyles('toolbar')" role="group" :aria-label="labels.toolbar">
    <slot>
      <KanbanSlot v-if="slots.toolbarStart" name="toolbarStart" :payload="{ controller }" />
      <KanbanSearch v-if="config.sections.search" />
      <KanbanViewMenu v-if="config.sections.views" />
      <KanbanFilters v-if="config.sections.filters" />
      <KanbanGroupMenu v-if="config.sections.groupBy" />
      <KanbanSortMenu v-if="config.sections.sort" />
      <div v-bind="getStyles('toolbarEnd')">
        <KanbanSlot v-if="slots.toolbarEnd" name="toolbarEnd" :payload="{ controller }" />
        <KanbanHistoryControls v-if="config.sections.history && !controller.readOnly.value" />
        <KanbanBoardMenu v-if="config.sections.boardMenu" />
      </div>
    </slot>
  </div>
</template>
