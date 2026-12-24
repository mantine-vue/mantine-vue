<script setup lang="ts">
import { computed } from 'vue'
import { Button, Loader } from '@mantine-vue/core'
import { startPointerSession } from '../../core/interaction/pointer-session'
import { clamp } from '../../core/utils'
import { useGanttContext } from '../../Gantt.context'
import GanttGrid from './GanttGrid.vue'
import GanttPanel from './GanttPanel.vue'
import { GanttSlot } from './GanttSlot'
import GanttTimeline from './GanttTimeline.vue'

defineOptions({ name: 'GanttChart' })

const {
  controller,
  labels,
  config,
  ui,
  viewport,
  drag,
  layout,
  gridColumns,
  gridWidth,
  compact,
  getStyles,
  isRtl,
  slots,
} = useGanttContext()

/** Height of the horizontal scrollbar of the task list, as in the style sheet. */
const SCROLLBAR_HEIGHT = 28

const withAddRow = computed(
  () =>
    config.value.sections.addRow &&
    config.value.editable &&
    layout.value !== 'timeline' &&
    controller.status.value === 'ready' &&
    controller.view.sort.length === 0 &&
    !controller.view.groupBy &&
    !controller.view.search &&
    controller.activeFilterCount.value === 0 &&
    !controller.readOnly.value &&
    controller.can('task:create'),
)
const rowsHeight = computed(() => controller.rows.value.length * config.value.rowHeight)
const height = computed(() =>
  Math.max(
    rowsHeight.value + (withAddRow.value ? config.value.rowHeight : 0),
    viewport.bodyHeight.value -
      (layout.value !== 'timeline' && gridColumns.layout.value.maxScroll > 0
        ? SCROLLBAR_HEIGHT
        : 0),
  ),
)
const isFiltered = computed(
  () => !!controller.view.search || controller.activeFilterCount.value > 0,
)
const isLoading = computed(() => config.value.loading || controller.status.value === 'loading')

const setElement = (node: unknown) => {
  viewport.element.value = node as HTMLElement | null
}

function onWheel(event: WheelEvent) {
  ui.hideTooltip()
  viewport.onWheel(event)
}

function clearFilters() {
  controller.view.search = ''
  controller.view.filters = []
}

const minGridWidth = 120

function setGridWidth(width: number) {
  controller.view.gridWidth = Math.round(
    clamp(width, minGridWidth, Math.max(minGridWidth, viewport.size.value.width - 80)),
  )
}

function startResize(event: PointerEvent) {
  const width = gridWidth.value

  if (event.button !== 0) {
    return
  }

  startPointerSession(event, {
    distance: 1,
    touchDelay: 0,
    onStart: () => {},
    onMove: ({ x }) => setGridWidth(width + (x - event.clientX) * (isRtl() ? -1 : 1)),
    onEnd: (cancelled) => {
      if (cancelled) {
        setGridWidth(width)
      }
    },
  })
}

function onSplitterKeydown(event: KeyboardEvent) {
  const step = { ArrowLeft: -20, ArrowRight: 20 }[event.key]

  if (step) {
    event.preventDefault()
    setGridWidth(gridWidth.value + step * (isRtl() ? -1 : 1))
  }
}
</script>

<template>
  <div v-bind="getStyles('chart')" :data-layout="layout">
    <div
      :ref="setElement"
      v-bind="getStyles('viewport')"
      :data-dragging="drag.state.value?.mode"
      :aria-busy="isLoading || undefined"
      @scroll.passive="viewport.onScroll"
      @wheel="onWheel"
    >
      <div v-bind="getStyles('content')">
        <GanttGrid v-if="layout !== 'timeline'" :height="height" :with-add-row="withAddRow" />
        <GanttTimeline v-if="layout !== 'grid'" :height="height" />
      </div>
    </div>

    <div
      v-if="layout === 'split' && !compact"
      v-bind="getStyles('splitter')"
      role="separator"
      aria-orientation="vertical"
      tabindex="0"
      :aria-label="labels.resizeGrid"
      :aria-valuenow="Math.round(gridWidth)"
      :aria-valuemin="minGridWidth"
      :aria-valuemax="Math.round(Math.max(minGridWidth, viewport.size.value.width - 80))"
      :style="{ insetInlineStart: `${gridWidth}px` }"
      @pointerdown="startResize"
      @keydown="onSplitterKeydown"
    />

    <div
      v-if="controller.rows.value.length === 0"
      v-bind="getStyles('empty')"
      :style="{ top: `${config.headerHeight}px` }"
    >
      <Loader v-if="isLoading" size="sm" :aria-label="labels.loading" />
      <template v-else-if="controller.status.value === 'error'">
        <p>{{ labels.loadError }}</p>
        <Button variant="default" size="xs" @click="controller.load()">{{ labels.retry }}</Button>
      </template>
      <template v-else-if="isFiltered">
        <p>{{ labels.noResults }}</p>
        <Button variant="default" size="xs" @click="clearFilters">{{ labels.clearFilters }}</Button>
      </template>
      <GanttSlot v-else-if="slots.empty" name="empty" :payload="{ controller }" />
      <template v-else>
        <p>{{ labels.empty }}</p>
        <Button
          v-if="config.editable && !controller.readOnly.value && controller.can('task:create')"
          variant="default"
          size="xs"
          @click="ui.actions.addTask()"
        >
          {{ labels.addTask }}
        </Button>
      </template>
    </div>
    <div v-else-if="isLoading" v-bind="getStyles('loading')">
      <Loader size="sm" :aria-label="labels.loading" />
    </div>
  </div>
  <GanttPanel v-if="controller.view.panel !== 'none' && layout !== 'grid'" />
</template>
