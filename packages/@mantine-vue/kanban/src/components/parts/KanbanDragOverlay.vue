<script setup lang="ts">
import { computed } from 'vue'
import { Portal } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import KanbanCard from './KanbanCard.vue'
import { KanbanSlot } from './KanbanSlot'

defineOptions({ name: 'KanbanDragOverlay' })

const { controller, dnd, getStyles, slots } = useKanbanContext()

const drag = computed(() => (dnd.drag.value?.mode === 'pointer' ? dnd.drag.value : null))
const card = computed(() =>
  drag.value?.type === 'card' ? controller.getCard(drag.value.activeId) : undefined,
)

const title = computed(() => {
  switch (drag.value?.type) {
    case 'column':
      return controller.getColumn(drag.value.activeId)?.title
    case 'swimlane':
      return controller.laneLayout.value.byId.get(drag.value.activeId)?.title
    default:
      return undefined
  }
})

const setOverlay = (element: unknown) => {
  dnd.overlay.value = element as HTMLElement | null
}
</script>

<template>
  <Portal v-if="drag">
    <div v-bind="getStyles('portal')">
      <div
        :ref="setOverlay"
        v-bind="getStyles('dragOverlay')"
        :style="[getStyles('dragOverlay').style, { width: `${drag.width}px` }]"
        :data-type="drag.type"
        :data-multiple="drag.ids.length > 1 || undefined"
        :data-settling="drag.settling || undefined"
        aria-hidden="true"
      >
        <KanbanSlot
          v-if="slots.dragPreview"
          name="dragPreview"
          :payload="{ type: drag.type, card, cards: dnd.draggedCards.value, title }"
        />
        <template v-else>
          <KanbanCard v-if="card" :card="card" overlay />
          <div v-else v-bind="getStyles('dragTitle')">{{ title }}</div>
        </template>
        <span v-if="drag.ids.length > 1" v-bind="getStyles('dragCount')">
          {{ drag.ids.length }}
        </span>
      </div>
    </div>
  </Portal>
</template>
