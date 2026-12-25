<script setup lang="ts">
import { computed } from 'vue'
import { getLinkPath, getLinkPoints } from '../../core/routing'
import type { GanttDependency, GanttScheduledTask } from '../../types'
import { useGanttContext } from '../../Gantt.context'

defineOptions({ name: 'GanttLinks' })

const { controller, labels, config, ui, viewport, drag, styles, getStyles, getColor } =
  useGanttContext()

/** Half of the width of a milestone in px. */
const MILESTONE = 9

/** Dependencies between rows on the screen, with the range of rows they cross. */
const links = computed(() => {
  const rows = viewport.taskRows.value

  return controller.data.value.dependencies.flatMap((dependency) => {
    const from = rows.get(dependency.from)
    const to = rows.get(dependency.to)

    return from === undefined || to === undefined
      ? []
      : [{ dependency, from, to, first: Math.min(from, to), last: Math.max(from, to) }]
  })
})

const getEdges = (scheduled: GanttScheduledTask, row: number) => {
  const { axis } = viewport
  const half = scheduled.isMilestone ? MILESTONE : 0

  return {
    left: axis.value.toX(scheduled.start) - half,
    right: axis.value.toX(scheduled.end) + half,
    y: (row + 0.5) * config.value.rowHeight,
  }
}

const visible = computed(() => {
  const { value: first } = viewport.firstRow
  const { value: last } = viewport.lastRow
  const { value: start } = viewport.visibleStart
  const { value: end } = viewport.visibleEnd
  const { rowHeight } = config.value

  return links.value.flatMap(({ dependency, from, to, first: top, last: bottom }) => {
    if (bottom < first || top > last) {
      return []
    }

    const source = drag.getShown(dependency.from)
    const target = drag.getShown(dependency.to)

    if (!source?.scheduled || !target?.scheduled) {
      return []
    }

    const points = getLinkPoints({
      type: dependency.type ?? 'FS',
      from: getEdges(source, from),
      to: getEdges(target, to),
      rowHeight,
    })
    const left = Math.min(...points.map(({ x }) => x))
    const right = Math.max(...points.map(({ x }) => x))

    if (right < start || left > end) {
      return []
    }

    const { x, y } = points.at(-1)!
    const direction = points.at(-2)!.x <= x ? -5 : 5

    return [
      {
        id: dependency.id,
        dependency,
        path: getLinkPath(points),
        arrow: `M${x} ${y}L${x + direction} ${y - 4}L${x + direction} ${y + 4}Z`,
        color: getColor(dependency.color),
        isCritical:
          controller.view.features.critical &&
          controller.schedule.value.criticalDependencies.has(dependency.id),
      },
    ]
  })
})

/** Line from the bar to the pointer while a dependency is created. */
const pending = computed(() => {
  const state = drag.state.value
  const row = state ? viewport.taskRows.value.get(state.taskId) : undefined
  const scheduled = state ? controller.getScheduled(state.taskId) : undefined

  if (!state?.link || row === undefined || !scheduled) {
    return null
  }

  const { link } = state
  const edges = getEdges(scheduled, row)
  const x = link.side === 'end' ? edges.right : edges.left
  const target = link.target ? controller.getScheduled(link.target.id) : undefined
  const targetRow = link.target ? viewport.taskRows.value.get(link.target.id) : undefined
  const targetEdges = target && targetRow !== undefined ? getEdges(target, targetRow) : null
  const end = targetEdges
    ? { x: link.target!.side === 'start' ? targetEdges.left : targetEdges.right, y: targetEdges.y }
    : link

  return {
    path: `M${x} ${edges.y}L${end.x} ${end.y}`,
    x: end.x,
    y: end.y,
    isInvalid: link.target?.isValid === false,
  }
})

const box = computed(() => {
  const { rowHeight } = config.value
  const top = viewport.firstRow.value * rowHeight
  const height = (viewport.lastRow.value - viewport.firstRow.value) * rowHeight
  const left = viewport.visibleStart.value
  const width = Math.max(1, viewport.visibleEnd.value - left)

  return { top, height, left, width }
})

function openMenu(event: MouseEvent, { id }: GanttDependency) {
  ui.activeDependencyId.value = id
  ui.openMenu({ scope: 'dependency', ids: [id] }, event)
}

function showTooltip(event: PointerEvent, { id }: GanttDependency) {
  if (event.pointerType !== 'touch' && !drag.state.value) {
    ui.hoveredDependencyId.value = id
    ui.showTooltip({ type: 'dependency', id, x: event.clientX, y: event.clientY })
  }
}

function hideTooltip() {
  ui.hoveredDependencyId.value = null
  ui.hideTooltip()
}

const getLabel = ({ from, to, type }: GanttDependency) =>
  labels.value.dependencyLabel(
    controller.getTask(from)?.name ?? '',
    controller.getTask(to)?.name ?? '',
    labels.value.dependencyTypes[type ?? 'FS'],
  )
</script>

<template>
  <!-- The same information is in the columns and in the form of a task. -->
  <svg
    v-bind="getStyles('links')"
    aria-hidden="true"
    focusable="false"
    :width="box.width"
    :height="box.height"
    :viewBox="`${box.left} ${box.top} ${box.width} ${box.height}`"
    :style="{ insetInlineStart: `${box.left}px`, top: `${box.top}px` }"
  >
    <g
      v-for="link in controller.view.features.dependencies ? visible : []"
      :key="link.id"
      v-bind="styles.link"
      :data-link="link.id"
      :data-critical="link.isCritical || undefined"
      :data-inactive="link.dependency.inactive || undefined"
      :data-active="ui.activeDependencyId.value === link.id || undefined"
      :data-connected="
        ui.hoveredTask.value === link.dependency.from ||
        ui.hoveredTask.value === link.dependency.to ||
        ui.hoveredDependencyId.value === link.id ||
        undefined
      "
      :style="{ '--gantt-link-color': link.color }"
      @click.stop="openMenu($event, link.dependency)"
      @contextmenu.prevent.stop="openMenu($event, link.dependency)"
      @pointerenter="showTooltip($event, link.dependency)"
      @pointerleave="hideTooltip"
    >
      <title v-if="!config.withTooltip">{{ getLabel(link.dependency) }}</title>
      <path :d="link.path" data-hit />
      <path :d="link.path" data-line />
      <path :d="link.arrow" data-arrow />
    </g>
    <g
      v-if="pending"
      v-bind="styles.link"
      data-pending
      :data-invalid="pending.isInvalid || undefined"
    >
      <path :d="pending.path" data-line />
      <circle :cx="pending.x" :cy="pending.y" r="4" data-arrow />
    </g>
  </svg>
</template>
