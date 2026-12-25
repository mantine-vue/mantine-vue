<script setup lang="ts">
import { computed } from 'vue'
import { parseDate, parseEndDate } from '../../core/date'
import { measureText } from '../../core/io/scene'
import { getAncestorIds } from '../../core/tree'
import type { GanttTask } from '../../types'
import { useGanttContext } from '../../Gantt.context'
import GanttLinks from './GanttLinks.vue'
import { GanttSlot } from './GanttSlot'
import GanttTimelineHeader from './GanttTimelineHeader.vue'
import GanttTimelineRow from './GanttTimelineRow.vue'

defineOptions({ name: 'GanttTimeline' })

const props = defineProps<{
  /** Height of all rows in px. */
  height: number
}>()

const { controller, labels, config, ui, viewport, drag, getStyles, slots, getColor } =
  useGanttContext()

const { view } = controller
const { axis, visibleStart, visibleEnd } = viewport

const gridLines = computed(() => {
  const scale = viewport.zoomLevel.value.scales.at(-1)!

  return axis.value.getTicks(scale, visibleStart.value, visibleEnd.value)
})

const freeRanges = computed(() =>
  // Narrow days would only make the timeline look noisy.
  view.features.nonWorkingTime && viewport.dayWidth.value >= 4
    ? axis.value.getNonWorkingRanges(visibleStart.value, visibleEnd.value).map((range) => ({
        ...range,
        title:
          controller.state.value.registry.getExceptionName(
            controller.project.value.calendarId,
            range.day,
          ) ?? undefined,
      }))
    : [],
)

const isInRange = (from: number, to = from) => to >= axis.value.start && from <= axis.value.end

const ranges = computed(() =>
  config.value.timeRanges.flatMap((range) => {
    const start = parseDate(range.start)
    const end = parseEndDate(range.end)

    if (start === null || end === null || !isInRange(start, end)) {
      return []
    }

    const x = axis.value.toX(start)

    return [{ ...range, x, width: axis.value.toX(end) - x }]
  }),
)

const markers = computed(() => {
  const { value: project } = controller.project
  const list = [
    { id: 'now', type: 'now', time: controller.now.value, label: labels.value.today },
    {
      id: 'status',
      type: 'status',
      time: project.statusDate ? parseEndDate(project.statusDate) : null,
      label: labels.value.statusDate,
    },
    {
      id: 'project-start',
      type: 'project',
      time: parseDate(project.start),
      label: labels.value.projectStart,
    },
    {
      id: 'project-end',
      type: 'project',
      time: parseEndDate(project.end),
      label: labels.value.projectEnd,
    },
    ...config.value.markers.map((marker) => ({
      ...marker,
      type: 'custom',
      time: parseDate(marker.date),
    })),
  ]

  return list.flatMap((marker) =>
    marker.time !== null && isInRange(marker.time)
      ? [
          {
            ...marker,
            color: 'color' in marker ? marker.color : undefined,
            x: axis.value.toX(marker.time),
          },
        ]
      : [],
  )
})

// Only visible flags compete for space. Keep their lines at the exact date.
const flags = computed(() => {
  const left = viewport.scrollLeft.value
  const width = viewport.timelineWidth.value
  const lanes: number[] = []
  const styles = new Map<string, { width: string; insetInlineStart: string; bottom: string }>()
  const limit = Math.min(3, Math.floor(viewport.bodyHeight.value / 22))

  for (const marker of [...markers.value].sort((a, b) => a.x - b.x)) {
    if (!marker.label || marker.x < left || marker.x > left + width) continue

    const size = Math.min(width, measureText(marker.label, 10) * 1.15 + 14)
    const x = Math.min(marker.x, left + width - size)
    let lane = lanes.findIndex((end) => end + 4 <= x)
    if (lane === -1) lane = lanes.length
    if (lane >= limit) continue

    lanes[lane] = x + size
    styles.set(marker.id, {
      width: `${size}px`,
      insetInlineStart: `${x - marker.x - 1}px`,
      bottom: `${4 + lane * 22}px`,
    })
  }

  return { styles, height: lanes.length ? lanes.length * 22 + 4 : 0 }
})

// Leave enough scroll range to bring the last task above the marker labels.
const bodyHeight = computed(() =>
  Math.max(
    props.height,
    controller.rows.value.length * config.value.rowHeight + flags.value.height,
  ),
)

/** Tasks that are shown on the bars of their summary tasks. */
const rollups = computed(() => {
  const result = new Map<string, GanttTask<any>[]>()

  if (view.features.rollups) {
    const { tree } = controller.state.value

    controller.data.value.tasks.forEach((task) => {
      if (task.rollup) {
        getAncestorIds(tree, task.id).forEach((id) => {
          result.set(id, [...(result.get(id) ?? []), task])
        })
      }
    })
  }

  return result
})

/** Connects how far every task is, compared with the status date. */
const progressLine = computed(() => {
  const status = controller.statusDate.value

  if (!view.features.progressLine || status === null) {
    return null
  }

  const { rowHeight } = config.value
  const center = axis.value.toX(status)
  const points = viewport.visibleRows.value.map((row, index) => {
    const y = (viewport.firstRow.value + index) * rowHeight
    const task = row.type === 'task' ? row.scheduled : null
    let x = center

    if (task?.scheduled && !task.isSummary && !task.isMilestone && !task.isInactive) {
      const from = axis.value.toX(task.start)
      const done = from + ((axis.value.toX(task.end) - from) * task.progress) / 100
      const isFinished = task.progress >= 100 && task.end <= status
      const isAhead = task.progress === 0 && task.start >= status

      x = isFinished || isAhead ? center : done
    }

    return `L${center} ${y}L${x} ${y + rowHeight / 2}L${center} ${y + rowHeight}`
  })

  return points.length > 0 ? points.join('').replace('L', 'M') : null
})

const box = computed(() => {
  const { rowHeight } = config.value

  return {
    top: viewport.firstRow.value * rowHeight,
    height: Math.max(1, viewport.visibleRows.value.length * rowHeight),
    width: Math.max(1, visibleEnd.value - visibleStart.value),
  }
})

const layerStyle = computed(() => ({ top: `${config.value.headerHeight}px` }))
const layerHeight = computed(() => ({
  height: `${viewport.bodyHeight.value}px`,
}))

function openMenu(event: MouseEvent) {
  ui.openMenu(
    { scope: 'timeline', ids: [], time: axis.value.toTime(viewport.getX(event.clientX)) },
    event,
  )
}
</script>

<template>
  <div
    v-bind="getStyles('timeline')"
    role="group"
    :aria-label="labels.timeline"
    :data-panning="drag.isPanning.value || undefined"
    :style="{ width: `${axis.width}px` }"
  >
    <GanttTimelineHeader />

    <!-- Lines look the same on every row, so they only cover what is visible. -->
    <div v-bind="getStyles('backdrop')" aria-hidden="true" :style="layerStyle">
      <div v-bind="getStyles('backdropContent')" :style="layerHeight">
        <div
          v-for="range in freeRanges"
          :key="`free-${range.day}`"
          v-bind="getStyles('nonWorkingTime')"
          :title="range.title"
          :style="{ insetInlineStart: `${range.x}px`, width: `${range.width}px` }"
        />
        <div
          v-for="range in ranges"
          :key="range.id"
          v-bind="getStyles('timeRange')"
          :style="{
            insetInlineStart: `${range.x}px`,
            width: `${range.width}px`,
            '--gantt-bar-color': getColor(range.color ?? 'blue'),
          }"
        >
          <span v-if="range.label" v-bind="getStyles('timeRangeLabel')">{{ range.label }}</span>
        </div>
        <div
          v-for="line in gridLines"
          :key="`line-${line.start}`"
          v-bind="getStyles('gridLine')"
          :style="{ insetInlineStart: `${line.x}px` }"
        />
      </div>
    </div>

    <div v-bind="getStyles('markers')" :style="layerStyle">
      <div v-bind="getStyles('backdropContent')" :style="layerHeight">
        <div
          v-for="marker in markers"
          :key="marker.id"
          v-bind="getStyles('marker')"
          :data-type="marker.type"
          :style="{
            insetInlineStart: `${marker.x}px`,
            '--gantt-marker-color': getColor(marker.color),
          }"
        >
          <span
            v-if="flags.styles.has(marker.id)"
            :style="flags.styles.get(marker.id)"
            v-bind="getStyles('markerLabel')"
            >{{ marker.label }}</span
          >
        </div>
      </div>
    </div>

    <div
      v-bind="getStyles('timelineBody')"
      :style="{ height: `${bodyHeight}px` }"
      @pointerdown.self="drag.startPan($event)"
      @contextmenu.self.prevent="openMenu"
    >
      <GanttTimelineRow
        v-for="(row, index) in viewport.visibleRows.value"
        :key="row.key"
        :row="row"
        :index="viewport.firstRow.value + index"
        :rollups="rollups.get(row.id)"
      />
      <GanttLinks />
      <svg
        v-if="progressLine"
        v-bind="getStyles('progressLine')"
        aria-hidden="true"
        :width="box.width"
        :height="box.height"
        :viewBox="`${visibleStart} ${box.top} ${box.width} ${box.height}`"
        :style="{ insetInlineStart: `${visibleStart}px`, top: `${box.top}px` }"
      >
        <path :d="progressLine" />
      </svg>
      <GanttSlot
        v-if="slots.timeline"
        name="timeline"
        :payload="{
          axis,
          rowHeight: config.rowHeight,
          rowIndexes: viewport.taskRows.value,
          controller,
        }"
      />
    </div>
  </div>
</template>
