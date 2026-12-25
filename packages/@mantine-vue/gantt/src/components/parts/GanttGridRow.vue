<script setup lang="ts">
import { computed } from 'vue'
import { Loader } from '@mantine-vue/core'
import {
  aggregateValues,
  formatColumnValue,
  getCellText,
  getColumnValue,
  type ResolvedGanttColumn,
} from '../../columns'
import type { GanttRow, GanttTaskRow } from '../../core/query'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttCellEditor from './GanttCellEditor.vue'
import { GanttSlot } from './GanttSlot'

defineOptions({ name: 'GanttGridRow' })

const props = defineProps<{
  row: GanttRow

  /** Position among all rows. */
  index: number
}>()

const { controller, labels, config, ui, drag, gridColumns, styles, slots, getColor, compact } =
  useGanttContext()

const task = computed(() => (props.row.type === 'task' ? props.row : null))
const { layout, colIndexes } = gridColumns

const isSelected = computed(() => controller.selectedIds.value.has(props.row.id))
const isHovered = computed(() => ui.hoveredKey.value === props.row.key)
const isDragged = computed(
  () => drag.state.value?.mode === 'row' && drag.state.value.ids.has(props.row.id),
)
const isDropTarget = computed(() => {
  const { value: state } = drag.state

  return (
    state?.mode === 'row' &&
    state.drop?.placement === 'child' &&
    state.drop.isValid &&
    state.drop.of === props.row.id
  )
})
const isLoading = computed(() => controller.loadingIds.value.has(props.row.id))
const conflicts = computed(() => controller.getTaskConflicts(props.row.id))
const editors = computed(() =>
  controller.presence.value.filter(({ taskId }) => taskId === props.row.id),
)

/** Column that is being edited in this row. */
const editing = computed(() => (ui.editing.value?.key === props.row.key ? ui.editing.value : null))
const tabColumn = computed(() =>
  ui.tabStop.value?.key === props.row.key ? ui.tabStop.value.columnId : null,
)

const texts = computed<Record<string, string>>(() => {
  const context = controller.columnContext.value
  const { row } = props
  const columns = [...layout.value.pinned, ...layout.value.scrolling]

  return Object.fromEntries(
    columns.map(({ column }) => {
      if (row.type === 'task') {
        // The plan is newer than the row for a moment while it changes.
        return [
          column.id,
          context.tree.byId.has(row.id) ? getCellText(column, row.task, context) : '',
        ]
      }

      return [column.id, getAggregate(row.taskIds, column)]
    }),
  )
})

function getAggregate(ids: readonly string[], column: ResolvedGanttColumn) {
  const context = controller.columnContext.value
  const tasks = ids.flatMap((id) => context.tree.byId.get(id) ?? [])

  if (!column.aggregate || tasks.length === 0) {
    return ''
  }

  const value = aggregateValues(
    tasks.map((item) => getColumnValue(column, item, context)),
    column.aggregate,
  )

  return formatColumnValue(column, value, tasks[0], context)
}

const getPayload = (column: ResolvedGanttColumn) => ({
  task: task.value!.task,
  scheduled: task.value!.scheduled,
  column,
  text: texts.value[column.id],
  value: getColumnValue(column, task.value!.task, controller.columnContext.value),
  row: task.value!,
  controller,
})

function onPointerdown(event: PointerEvent) {
  drag.startRow(event, props.row as GanttTaskRow)
}

function onCheck(event: MouseEvent) {
  controller.select(props.row.id, event.shiftKey ? 'range' : 'toggle')
}

const typeIcon = computed(() => {
  const row = task.value

  return row?.scheduled.isMilestone ? 'milestone' : row?.scheduled.isRecurring ? 'repeat' : null
})
</script>

<template>
  <div
    v-bind="styles.row"
    role="row"
    :aria-rowindex="props.index + 2"
    :aria-level="props.row.level + 1"
    :aria-expanded="props.row.hasChildren ? props.row.expanded : undefined"
    :aria-setsize="props.row.siblings"
    :aria-posinset="props.row.position"
    :aria-selected="task && config.selectable ? isSelected : undefined"
    :data-row="props.row.key"
    :data-group="props.row.type === 'group' || undefined"
    :data-summary="task?.scheduled.isSummary || undefined"
    :data-inactive="task?.scheduled.isInactive || undefined"
    :data-dimmed="(task && !task.matches) || undefined"
    :data-selected="isSelected || undefined"
    :data-hovered="isHovered || undefined"
    :data-dragged="isDragged || undefined"
    :data-drop="isDropTarget || undefined"
    :data-odd="props.index % 2 === 1 || undefined"
    :style="{ top: `${props.index * config.rowHeight}px`, height: `${config.rowHeight}px` }"
    @pointerenter="ui.hoveredKey.value = props.row.key"
    @pointerleave="ui.hoveredKey.value = null"
  >
    <div
      v-if="config.sections.rowControls && !compact"
      v-bind="styles.rowControls"
      role="gridcell"
      aria-colindex="1"
    >
      <template v-if="task">
        <span
          v-if="drag.state.value || (config.draggable && !task.task.readOnly)"
          v-bind="styles.rowHandle"
          aria-hidden="true"
          @pointerdown="onPointerdown"
        >
          <GanttActionIcon icon="grip" :size="12" />
        </span>
        <input
          v-if="config.selectable"
          v-bind="styles.rowCheckbox"
          type="checkbox"
          tabindex="-1"
          :checked="isSelected"
          :aria-label="labels.selectTask(task.task.name)"
          @click.stop="onCheck"
        />
      </template>
    </div>

    <template v-for="part in ['pinned', 'scrolling'] as const" :key="part">
      <div
        v-if="part === 'scrolling' || layout.pinned.length > 0"
        v-bind="part === 'pinned' ? styles.pinnedCells : styles.cells"
        role="none"
      >
        <div
          role="none"
          v-bind="styles.cellTrack"
          :data-scrolling="part === 'scrolling' || undefined"
        >
          <div
            v-for="{ column, width } in layout[part]"
            :key="column.id"
            v-bind="styles.cell"
            role="gridcell"
            :aria-colindex="colIndexes.get(column.id)"
            :aria-readonly="
              task && !ui.canEditCell({ key: props.row.key, columnId: column.id })
                ? true
                : undefined
            "
            :tabindex="tabColumn === column.id && editing?.columnId !== column.id ? 0 : -1"
            :data-cell="`${props.row.key}/${column.id}`"
            :data-column-id="column.id"
            :data-align="column.align"
            :data-editing="editing?.columnId === column.id || undefined"
            :style="{ width: `${width}px` }"
          >
            <GanttCellEditor
              v-if="task && editing?.columnId === column.id"
              :task="task.task"
              :column="column"
              :text="editing.text"
            />
            <template v-else-if="column.id === 'name'">
              <span
                v-bind="styles.treeCell"
                :style="{ paddingInlineStart: `${props.row.level * (compact ? 12 : 18)}px` }"
              >
                <Loader v-if="isLoading" size="14" :aria-label="labels.loadingChildren" />
                <button
                  v-else-if="props.row.hasChildren"
                  v-bind="styles.toggle"
                  type="button"
                  tabindex="-1"
                  :aria-label="
                    (props.row.expanded ? labels.collapse : labels.expand)(
                      props.row.type === 'task' ? props.row.task.name : props.row.label,
                    )
                  "
                  :data-expanded="props.row.expanded || undefined"
                  data-toggle
                >
                  <GanttActionIcon icon="chevronRight" :size="14" />
                </button>
                <span v-else v-bind="styles.toggleSpace" />

                <template v-if="props.row.type === 'group'">
                  <span
                    v-if="props.row.color"
                    v-bind="styles.dot"
                    :style="{ backgroundColor: getColor(props.row.color) }"
                  />
                  <span v-bind="styles.cellText">{{ props.row.label }}</span>
                  <span v-bind="styles.count">{{ props.row.count }}</span>
                </template>
                <template v-else>
                  <GanttActionIcon
                    v-if="typeIcon"
                    :icon="typeIcon"
                    :size="12"
                    v-bind="styles.rowIcon"
                  />
                  <GanttSlot
                    v-if="slots['cell-name']"
                    name="cell-name"
                    :payload="getPayload(column)"
                  />
                  <span v-else v-bind="styles.cellText" :title="texts.name">
                    {{ texts.name || labels.unnamed }}
                  </span>
                  <span
                    v-for="{ user } in editors"
                    :key="user.id"
                    v-bind="styles.presence"
                    role="img"
                    :aria-label="labels.editing(user.name)"
                    :title="labels.editing(user.name)"
                    :style="{ backgroundColor: getColor(user.color ?? 'blue') }"
                  >
                    {{ user.name.slice(0, 1) }}
                  </span>
                  <span
                    v-if="conflicts.length > 0"
                    v-bind="styles.rowWarning"
                    role="img"
                    :aria-label="labels.conflictCount(conflicts.length)"
                    :title="labels.conflictCount(conflicts.length)"
                  >
                    <GanttActionIcon icon="alert" :size="14" />
                  </span>
                  <span
                    v-if="props.row.task.note"
                    v-bind="styles.rowIcon"
                    role="img"
                    :aria-label="labels.tabs.notes"
                    :title="props.row.task.note"
                  >
                    <GanttActionIcon icon="note" :size="13" />
                  </span>
                  <span
                    v-if="props.row.task.readOnly"
                    v-bind="styles.rowIcon"
                    role="img"
                    :aria-label="labels.readOnlyTask"
                    :title="labels.readOnlyTask"
                  >
                    <GanttActionIcon icon="lock" :size="13" />
                  </span>
                </template>
              </span>
            </template>
            <GanttSlot
              v-else-if="task && slots[`cell-${column.id}`]"
              :name="`cell-${column.id}`"
              :payload="getPayload(column)"
            />
            <template v-else-if="task && column.id === 'progress'">
              <span v-bind="styles.progress" aria-hidden="true">
                <span
                  v-bind="styles.progressBar"
                  :style="{ width: `${task.scheduled.progress}%` }"
                />
              </span>
              <span v-bind="styles.cellText">{{ texts.progress }}</span>
            </template>
            <span v-else v-bind="styles.cellText" :title="texts[column.id] || undefined">
              {{ texts[column.id] }}
            </span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
