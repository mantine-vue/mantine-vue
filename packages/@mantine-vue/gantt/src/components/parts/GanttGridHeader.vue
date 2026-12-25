<script setup lang="ts">
import { computed } from 'vue'
import { getColumnHeader, type ResolvedGanttColumn } from '../../columns'
import { HEADER_KEY } from '../../composables/use-gantt-ui'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import { GanttSlot } from './GanttSlot'

defineOptions({ name: 'GanttGridHeader' })

const { controller, labels, config, ui, gridColumns, styles, getStyles, slots, compact } =
  useGanttContext()

const { layout, colIndexes, moving, resizing } = gridColumns

/** Headings above neighboring columns. */
const groups = computed(() => {
  const getGroups = (items: { column: ResolvedGanttColumn; width: number }[]) => {
    const result: { key: string; label: string; width: number }[] = []

    items.forEach(({ column, width }) => {
      const last = result.at(-1)

      if (last && last.label === (column.group ?? '')) {
        last.width += width
      } else {
        result.push({ key: column.id, label: column.group ?? '', width })
      }
    })

    return result
  }

  return { pinned: getGroups(layout.value.pinned), scrolling: getGroups(layout.value.scrolling) }
})
const hasGroups = computed(() => controller.visibleColumns.value.some(({ group }) => group))

const getSort = (id: string) => controller.view.sort.find(({ field }) => field === id)
const getSortIndex = (id: string) =>
  controller.view.sort.length > 1
    ? controller.view.sort.findIndex(({ field }) => field === id) + 1
    : 0

const allSelected = computed(() => {
  const { value: rows } = controller.rows

  return (
    controller.selectedIds.value.size > 0 &&
    rows.every((row) => row.type === 'group' || controller.selectedIds.value.has(row.id))
  )
})

function toggleAll() {
  if (allSelected.value) {
    controller.setSelection([])
  } else {
    controller.selectAll()
  }
}

function sort(column: ResolvedGanttColumn, event: MouseEvent | KeyboardEvent) {
  if (column.sortable) {
    controller.toggleSort(column.id, event.shiftKey)
  }
}

function onPointerdown(event: PointerEvent, column: ResolvedGanttColumn) {
  if (config.value.reorderableColumns) {
    gridColumns.startMove(event, column)
  }
}

const openMenu = (column: ResolvedGanttColumn, event: Event, isButton = false) =>
  ui.openMenu({ scope: 'column', ids: [column.id] }, event, isButton)

function onKeydown(event: KeyboardEvent, column: ResolvedGanttColumn) {
  const columns = [...layout.value.pinned, ...layout.value.scrolling].map((item) => item.column)
  const index = columns.indexOf(column)
  const isRtl = getComputedStyle(event.currentTarget as HTMLElement).direction === 'rtl'
  const step =
    event.key === 'ArrowRight' ? (isRtl ? -1 : 1) : event.key === 'ArrowLeft' ? (isRtl ? 1 : -1) : 0

  if (event.target !== event.currentTarget) {
    return
  }

  if (step !== 0 && event.shiftKey) {
    gridColumns.setWidth(column, gridColumns.getWidth(column.id) + step * 10)
  } else if (step !== 0 && columns[index + step]) {
    void ui.focusCell({ key: HEADER_KEY, columnId: columns[index + step].id })
  } else if (event.key === 'ArrowDown' && event.altKey) {
    openMenu(column, event, true)
  } else if (event.key === 'ArrowDown' && controller.rows.value.length > 0) {
    void ui.focusCell({ key: controller.rows.value[0].key, columnId: column.id })
  } else if (event.key === 'Enter' || event.key === ' ') {
    sort(column, event)
  } else {
    return
  }

  event.preventDefault()
}
</script>

<template>
  <div
    v-bind="getStyles('gridHeader')"
    role="rowgroup"
    :style="{ height: `${config.headerHeight}px` }"
  >
    <div v-if="hasGroups" v-bind="getStyles('headerGroups')" aria-hidden="true">
      <div v-if="config.sections.rowControls && !compact" v-bind="getStyles('rowControls')" />
      <template v-for="part in ['pinned', 'scrolling'] as const" :key="part">
        <div v-bind="part === 'pinned' ? styles.pinnedCells : styles.cells">
          <div v-bind="styles.cellTrack" :data-scrolling="part === 'scrolling' || undefined">
            <div
              v-for="group in groups[part]"
              :key="group.key"
              v-bind="getStyles('headerGroup')"
              :style="{ width: `${group.width}px` }"
            >
              {{ group.label }}
            </div>
          </div>
        </div>
      </template>
    </div>
    <div v-bind="getStyles('headerRow')" role="row" aria-rowindex="1">
      <div
        v-if="config.sections.rowControls && !compact"
        v-bind="getStyles('rowControls')"
        role="columnheader"
        aria-colindex="1"
      >
        <input
          v-if="config.selectable"
          v-bind="styles.rowCheckbox"
          type="checkbox"
          tabindex="-1"
          :checked="allSelected"
          :indeterminate="!allSelected && controller.selectedIds.value.size > 0"
          :aria-label="labels.selectAll"
          @change="toggleAll"
        />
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
              v-bind="getStyles('headerCell')"
              role="columnheader"
              :aria-colindex="colIndexes.get(column.id)"
              :aria-sort="
                getSort(column.id)
                  ? getSort(column.id)!.direction === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : column.sortable
                    ? 'none'
                    : undefined
              "
              :tabindex="
                ui.tabStop.value?.key === HEADER_KEY && ui.tabStop.value.columnId === column.id
                  ? 0
                  : -1
              "
              :data-cell="`${HEADER_KEY}/${column.id}`"
              :data-column="column.id"
              :data-pinned="column.pinned || undefined"
              :data-align="column.align"
              :data-sortable="column.sortable || undefined"
              :data-moving="moving?.id === column.id || undefined"
              :data-drop="
                (moving && moving.beforeId === column.id && moving.id !== column.id) || undefined
              "
              :style="{
                width: `${width}px`,
                translate: moving?.id === column.id ? `${moving.offset}px` : undefined,
              }"
              @click="sort(column, $event)"
              @contextmenu.prevent="openMenu(column, $event)"
              @keydown="onKeydown($event, column)"
              @pointerdown="onPointerdown($event, column)"
              @focus="ui.activeCell.value = { key: HEADER_KEY, columnId: column.id }"
            >
              <GanttSlot
                v-if="slots[`header-${column.id}`]"
                :name="`header-${column.id}`"
                :payload="{ column, label: getColumnHeader(column, labels), controller }"
              />
              <span v-else v-bind="styles.cellText" :title="getColumnHeader(column, labels)">
                {{ getColumnHeader(column, labels) }}
              </span>
              <span v-if="getSort(column.id)" v-bind="getStyles('sortIcon')" aria-hidden="true">
                <GanttActionIcon
                  :icon="getSort(column.id)!.direction === 'asc' ? 'arrowUp' : 'arrowDown'"
                  :size="12"
                />
                <template v-if="getSortIndex(column.id)">{{ getSortIndex(column.id) }}</template>
              </span>
              <button
                v-if="config.sections.columnMenus"
                v-bind="getStyles('columnMenu')"
                type="button"
                tabindex="-1"
                :aria-label="labels.columnMenu(getColumnHeader(column, labels))"
                aria-haspopup="menu"
                @click.stop="openMenu(column, $event, true)"
                @pointerdown.stop
              >
                <GanttActionIcon icon="chevronDown" :size="12" />
              </button>
              <span
                v-if="config.resizableColumns && column.resizable !== false"
                v-bind="getStyles('columnResizer')"
                aria-hidden="true"
                :data-active="resizing?.id === column.id || undefined"
                @click.stop
                @pointerdown="gridColumns.startResize($event, column)"
              />
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
