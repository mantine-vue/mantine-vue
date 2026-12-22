<script setup lang="ts">
import { computed, ref } from 'vue'
import { ActionIcon } from '@mantine-vue/core'
import type { KanbanHeaderCell } from '../../core/layout'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanAggregations from './KanbanAggregations.vue'
import KanbanInlineInput from './KanbanInlineInput.vue'
import KanbanLimitBadge from './KanbanLimitBadge.vue'
import KanbanResizeHandle from './KanbanResizeHandle.vue'
import { KanbanSlot } from './KanbanSlot'

defineOptions({ name: 'KanbanColumnHeader' })

const props = defineProps<{
  cell: KanbanHeaderCell

  /** Default width of a column in px. */
  width: number
}>()

const { controller, labels, config, ui, dnd, compact, getStyles, getColor, slots } =
  useKanbanContext()

const root = ref<HTMLElement | null>(null)
const column = computed(() => props.cell.column)
const status = computed(() => controller.getColumnLimit(column.value.id))
const aggregations = computed(() => controller.getColumnAggregations(column.value.id))
const canUpdate = computed(
  () => !column.value.locked && controller.can('column:update', { column: column.value }),
)
const canMove = computed(
  () =>
    config.value.draggable &&
    !column.value.locked &&
    props.cell.siblingIds.length > 1 &&
    controller.can('column:move', { column: column.value }),
)
const canAdd = computed(
  () =>
    config.value.sections.addCard &&
    !props.cell.isGroup &&
    column.value.allowAdd !== false &&
    controller.can('card:create', { column: column.value }),
)
const isRenaming = computed(
  () => ui.renaming.value?.type === 'column' && ui.renaming.value.id === column.value.id,
)
const hasMenu = computed(() => config.value.columnMenu.length > 0)
const color = computed(() => getColor(column.value.color))

const style = computed(() => ({
  gridColumn: `${props.cell.start + 1} / span ${props.cell.span}`,
  gridRow: `${props.cell.row + 1} / span ${props.cell.rowSpan}`,
  '--kb-column-color': color.value,
}))

const insertion = computed(() => {
  const target = dnd.entityTarget.value

  if (target?.type !== 'column') {
    return undefined
  }

  if (target.beforeId === column.value.id) {
    return 'before'
  }

  return target.beforeId === null && target.lastId === column.value.id ? 'after' : undefined
})

const isDragged = computed(
  () => dnd.drag.value?.type === 'column' && dnd.drag.value.activeId === column.value.id,
)

const toggle = () => controller.toggleColumn(column.value.id)

function onRenamed(title: string | null) {
  ui.renaming.value = null

  if (title !== null) {
    void controller.updateColumn(column.value.id, { title })
  }
}

function onContextmenu(event: MouseEvent) {
  if (hasMenu.value && !isRenaming.value) {
    event.preventDefault()
    ui.contextMenu.value = {
      x: event.clientX,
      y: event.clientY,
      scope: 'column',
      ids: [column.value.id],
    }
  }
}

function onTitleDoubleClick() {
  if (canUpdate.value && config.value.inlineEditing) {
    ui.actions.startRename('column', column.value.id)
  }
}
</script>

<template>
  <div
    ref="root"
    v-bind="getStyles('columnHeader')"
    :style="[getStyles('columnHeader').style, style]"
    :data-kanban-column="column.id"
    :data-kanban-track-column="props.cell.isGroup && !props.cell.collapsed ? undefined : column.id"
    :data-group="props.cell.isGroup || undefined"
    :data-collapsed="props.cell.collapsed || undefined"
    :data-colored="!!column.color || undefined"
    :data-draggable="canMove || undefined"
    :data-dragging="isDragged || undefined"
    :data-insert="insertion"
    :data-limit="config.sections.counts ? status.state : undefined"
    @contextmenu="onContextmenu"
  >
    <ActionIcon
      v-if="props.cell.collapsed"
      variant="subtle"
      color="gray"
      size="28"
      :aria-label="labels.expandColumn(column.title)"
      :title="column.title"
      @click="toggle"
    >
      <KanbanActionIcon icon="chevronRight" class="mantine-rotate-rtl" />
    </ActionIcon>

    <KanbanSlot
      v-else-if="slots.columnHeader"
      name="columnHeader"
      :payload="{ column, status, aggregations, isGroup: props.cell.isGroup, controller }"
    />

    <template v-else>
      <div v-bind="getStyles('columnHeaderMain')">
        <span v-if="column.color" v-bind="getStyles('columnDot')" aria-hidden="true" />
        <KanbanInlineInput
          v-if="isRenaming"
          :value="column.title"
          :label="labels.columnTitlePlaceholder"
          @finish="onRenamed"
        />
        <div
          v-else
          v-bind="getStyles('columnTitle')"
          role="heading"
          :aria-level="config.headingOrder"
          :title="column.description ?? column.title"
          @dblclick="onTitleDoubleClick"
        >
          {{ column.title }}
        </div>
        <KanbanActionIcon v-if="column.locked" icon="lock" :size="13" />
        <KanbanLimitBadge v-if="config.sections.counts" :status="status" />

        <div v-bind="getStyles('columnActions')">
          <KanbanSlot
            v-if="slots.columnActions"
            name="columnActions"
            :payload="{ column, controller }"
          />
          <ActionIcon
            v-if="canAdd"
            variant="subtle"
            color="gray"
            size="24"
            :aria-label="labels.addCardTo(column.title)"
            @click="ui.actions.openNewCard({ columnId: column.id })"
          >
            <KanbanActionIcon icon="plus" />
          </ActionIcon>
          <ActionIcon
            v-if="props.cell.isGroup && config.collapsible"
            variant="subtle"
            color="gray"
            size="24"
            :aria-label="labels.collapseColumn(column.title)"
            @click="toggle"
          >
            <KanbanActionIcon icon="collapse" />
          </ActionIcon>
          <ActionIcon
            v-if="hasMenu"
            variant="subtle"
            color="gray"
            size="24"
            aria-haspopup="menu"
            :aria-label="labels.columnActions(column.title)"
            @click="ui.openMenu('column', [column.id], $event)"
          >
            <KanbanActionIcon icon="dots" />
          </ActionIcon>
        </div>
      </div>
      <KanbanAggregations :items="aggregations" />
    </template>

    <KanbanResizeHandle
      v-if="config.resizable && !compact && !props.cell.isGroup && !props.cell.collapsed"
      axis="x"
      :label="labels.resizeColumn(column.title)"
      :value="controller.columnWidths.value[column.id] ?? column.width ?? props.width"
      :min="config.minColumnWidth"
      :max="config.maxColumnWidth"
      :get-element="() => root"
      @resize="controller.setColumnWidth(column.id, $event)"
    />
  </div>
</template>
