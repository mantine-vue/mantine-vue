<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GanttCellPosition } from '../../composables/use-gantt-ui'
import { HEADER_KEY } from '../../composables/use-gantt-ui'
import type { GanttRow } from '../../core/query'
import { clamp } from '../../core/utils'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttGridHeader from './GanttGridHeader.vue'
import GanttGridRow from './GanttGridRow.vue'

defineOptions({ name: 'GanttGrid' })

const props = defineProps<{
  /** Height of all rows in px. */
  height: number
  withAddRow: boolean
}>()

const {
  controller,
  labels,
  config,
  ui,
  viewport,
  drag,
  columns,
  gridColumns,
  gridWidth,
  getStyles,
  instructionsId,
  isRtl,
} = useGanttContext()

const scrollbar = ref<HTMLElement | null>(null)
const { layout, scrollX } = gridColumns

function pageColumns(direction: number) {
  const available = gridWidth.value - layout.value.pinnedWidth - gridColumns.controlWidth()
  gridColumns.setScrollX(scrollX.value + direction * Math.max(40, available * 0.8))
}

watch(scrollX, (value) => {
  if (scrollbar.value && Math.abs(Math.abs(scrollbar.value.scrollLeft) - value) > 1) {
    scrollbar.value.scrollLeft = isRtl() ? -value : value
  }
})

function onScrollbar() {
  gridColumns.setScrollX(Math.abs(scrollbar.value!.scrollLeft))
}

function onWheel(event: WheelEvent) {
  const delta = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX

  if (event.ctrlKey || Math.abs(delta) <= (event.shiftKey ? 0 : Math.abs(event.deltaY))) {
    return
  }

  // The timeline would scroll otherwise.
  event.preventDefault()
  gridColumns.setScrollX(scrollX.value + (isRtl() ? -delta : delta))
}

/** Cell an event happened in. */
function getPosition(event: Event): GanttCellPosition | null {
  const element = (event.target as HTMLElement).closest<HTMLElement>('[data-column-id]')
  const key = element?.closest<HTMLElement>('[data-row]')?.dataset.row

  return element && key !== undefined ? { key, columnId: element.dataset.columnId! } : null
}

function onClick(event: MouseEvent) {
  const position = getPosition(event)
  const row = position && ui.getRow(position.key)

  if (!position || !row || ui.editing.value?.key === position.key) {
    return
  }

  if ((event.target as HTMLElement).closest('[data-toggle]')) {
    controller.toggleTask(row.key)
    void ui.focusCell(position)
    return
  }

  const wasActive =
    ui.activeCell.value?.key === position.key && ui.activeCell.value.columnId === position.columnId
  const isPlain = !event.shiftKey && !event.ctrlKey && !event.metaKey

  void ui.focusCell(position)

  if (row.type === 'group') {
    controller.toggleTask(row.key)
  } else if (event.shiftKey && config.value.selectable) {
    controller.select(row.id, 'range')
  } else if (!isPlain && config.value.selectable) {
    controller.select(row.id, 'toggle')
  } else {
    if (config.value.selectable && !controller.selectedIds.value.has(row.id)) {
      controller.select(row.id)
    }

    // A second tap edits on touch screens, where there is no double click.
    if (wasActive && (event as PointerEvent).pointerType === 'touch') {
      ui.startEditing(position)
    }
  }
}

function onDblclick(event: MouseEvent) {
  const position = getPosition(event)
  const row = position && ui.getRow(position.key)

  if (
    position &&
    row?.type === 'task' &&
    !(event.target as HTMLElement).closest('[data-toggle]') &&
    !ui.startEditing(position)
  ) {
    ui.actions.openTask(row.id)
  }
}

function onFocusin(event: FocusEvent) {
  const position = getPosition(event)

  if (position && event.target === (event.target as HTMLElement).closest('[data-column-id]')) {
    ui.activeCell.value = position
  }
}

function onContextmenu(event: MouseEvent) {
  const position = getPosition(event)
  const row = position && ui.getRow(position.key)

  if (row?.type === 'task' && !ui.editing.value) {
    event.preventDefault()
    ui.activeCell.value = position
    ui.openMenu({ scope: 'task', ids: ui.getActionIds(row.id) }, event)
  }
}

function openMenu(row: GanttRow, event: KeyboardEvent) {
  if (row.type === 'task') {
    ui.openMenu({ scope: 'task', ids: ui.getActionIds(row.id) }, event, false)
  }
}

function onKeydown(event: KeyboardEvent) {
  const position = getPosition(event)
  const row = position && ui.getRow(position.key)

  if (
    !position ||
    !row ||
    ui.editing.value ||
    event.altKey ||
    event.defaultPrevented ||
    event.target !== (event.target as HTMLElement).closest('[data-column-id]')
  ) {
    return
  }

  const { key, shiftKey } = event
  const isMod = event.ctrlKey || event.metaKey
  const { value: rows } = controller.rows
  const index = viewport.rowIndexes.value.get(position.key)!
  const column = columns.value.findIndex(({ id }) => id === position.columnId)
  const pageSize = Math.max(1, Math.floor(viewport.bodyHeight.value / config.value.rowHeight) - 1)
  const isForward = (key === 'ArrowRight') === !isRtl()

  const moveTo = (nextRow: number, nextColumn: number) => {
    // The header is above the first row.
    if (nextRow < 0 && key === 'ArrowUp') {
      void ui.focusCell({ key: HEADER_KEY, columnId: position.columnId })
      return
    }

    const target = rows[clamp(nextRow, 0, rows.length - 1)]

    void ui.focusCell({
      key: target.key,
      columnId: columns.value[clamp(nextColumn, 0, columns.value.length - 1)].id,
    })

    if (shiftKey && target.type === 'task' && config.value.selectable && nextRow !== index) {
      if (controller.selectedIds.value.size === 0 && row.type === 'task') {
        controller.select(row.id)
      }

      controller.select(target.id, 'range')
    }
  }

  switch (key) {
    case 'ArrowDown':
      moveTo(isMod ? rows.length - 1 : index + 1, column)
      break
    case 'ArrowUp':
      moveTo(isMod ? 0 : index - 1, column)
      break
    case 'ArrowLeft':
    case 'ArrowRight':
      if (position.columnId === 'name' && row.hasChildren && row.expanded !== isForward) {
        controller.toggleTask(row.key, isForward)
      } else {
        moveTo(index, column + (isForward ? 1 : -1))
      }

      break
    case 'PageDown':
      moveTo(index + pageSize, column)
      break
    case 'PageUp':
      moveTo(Math.max(0, index - pageSize), column)
      break
    case 'Home':
      moveTo(isMod ? 0 : index, 0)
      break
    case 'End':
      moveTo(isMod ? rows.length - 1 : index, columns.value.length - 1)
      break
    case 'Enter':
    case 'F2':
      if (isMod) {
        return
      }

      if (row.type === 'group') {
        controller.toggleTask(row.key)
      } else if (!ui.startEditing(position) && key === 'Enter') {
        ui.actions.openTask(row.id)
      }

      break
    case ' ':
      if (row.type === 'task' && config.value.selectable) {
        controller.select(row.id, shiftKey ? 'range' : 'toggle')
      }

      break
    case 'Escape':
      if (controller.selectedIds.value.size === 0) {
        return
      }

      controller.setSelection([])
      break
    case 'ContextMenu':
      openMenu(row, event)
      break
    case 'F10':
      if (!shiftKey) {
        return
      }

      openMenu(row, event)
      break
    default:
      // Typing replaces the value of the cell.
      if (isMod || key.length !== 1 || !ui.startEditing(position, key)) {
        return
      }
  }

  event.preventDefault()
}

const dropLine = computed(() => {
  const drop = drag.state.value?.drop

  if (!drop || drop.placement === 'child') {
    return null
  }

  const target = controller.rows.value[drop.row]

  return {
    isValid: drop.isValid,
    top: (drop.row + (drop.placement === 'after' ? 1 : 0)) * config.value.rowHeight,
    indent: (target?.level ?? 0) * 18,
  }
})
</script>

<template>
  <div
    v-bind="getStyles('grid')"
    :style="{
      width: `${gridWidth}px`,
      '--gantt-grid-x': `${isRtl() ? scrollX : -scrollX}px`,
      '--gantt-controls-width': `${gridColumns.controlWidth()}px`,
    }"
    @wheel="onWheel"
    @click="onClick"
    @dblclick="onDblclick"
    @focusin="onFocusin"
    @contextmenu="onContextmenu"
    @keydown="onKeydown"
  >
    <div
      role="treegrid"
      style="display: contents"
      :aria-label="labels.grid"
      :aria-describedby="instructionsId"
      :aria-rowcount="controller.rows.value.length + 1"
      :aria-colcount="columns.length + (gridColumns.controlWidth() > 0 ? 1 : 0)"
      :aria-multiselectable="config.selectable || undefined"
    >
      <GanttGridHeader />
      <div v-bind="getStyles('gridBody')" role="rowgroup" :style="{ height: `${props.height}px` }">
        <GanttGridRow
          v-for="(row, index) in viewport.visibleRows.value"
          :key="row.key"
          :row="row"
          :index="viewport.firstRow.value + index"
        />
        <div
          v-if="dropLine"
          v-bind="getStyles('dropLine')"
          aria-hidden="true"
          :data-invalid="!dropLine.isValid || undefined"
          :style="{ top: `${dropLine.top}px`, insetInlineStart: `${dropLine.indent}px` }"
        />
      </div>
    </div>
    <button
      v-if="props.withAddRow"
      v-bind="getStyles('addRow')"
      type="button"
      :style="{
        top: `${controller.rows.value.length * config.rowHeight + config.headerHeight}px`,
        height: `${config.rowHeight}px`,
      }"
      @click="ui.actions.addTask()"
    >
      <GanttActionIcon icon="plus" :size="14" />
      {{ labels.addRow }}
    </button>
    <div v-if="layout.maxScroll > 0" v-bind="getStyles('gridScrollbar')">
      <button
        type="button"
        :aria-label="labels.previousColumns"
        :title="labels.previousColumns"
        :disabled="scrollX <= 0"
        @click="pageColumns(-1)"
      >
        <GanttActionIcon
          icon="chevronRight"
          :style="{ transform: isRtl() ? undefined : 'rotate(180deg)' }"
        />
      </button>
      <div ref="scrollbar" aria-hidden="true" tabindex="-1" @scroll="onScrollbar">
        <div :style="{ width: `calc(100% + ${layout.maxScroll}px)` }" />
      </div>
      <button
        type="button"
        :aria-label="labels.nextColumns"
        :title="labels.nextColumns"
        :disabled="scrollX >= layout.maxScroll"
        @click="pageColumns(1)"
      >
        <GanttActionIcon
          icon="chevronRight"
          :style="{ transform: isRtl() ? 'rotate(180deg)' : undefined }"
        />
      </button>
    </div>
  </div>
</template>
