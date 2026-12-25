<script setup lang="ts">
import { computed } from 'vue'
import { parseDate, parseEndDate } from '../../core/date'
import { measureText } from '../../core/io/scene'
import type { GanttRow } from '../../core/query'
import type { GanttTask } from '../../types'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'
import { GanttSlot } from './GanttSlot'

defineOptions({ name: 'GanttTimelineRow' })

const props = defineProps<{
  row: GanttRow

  /** Position among all rows. */
  index: number

  /** Tasks shown on the bar of this summary task. */
  rollups?: readonly GanttTask<any>[]
}>()

const {
  controller,
  labels,
  config,
  ui,
  viewport,
  drag,
  styles,
  slots,
  compact,
  columns,
  layout,
  getColor,
  onTaskClick,
} = useGanttContext()

const { view } = controller
const { axis } = viewport

const task = computed(() => (props.row.type === 'task' ? props.row.task : null))
const id = computed(() => props.row.id)

/** Values while something is dragged, otherwise those of the plan. */
const scheduled = computed(() => {
  const row = props.row

  if (row.type !== 'task') {
    return null
  }

  const shown = drag.state.value ? (drag.getShown(row.id) ?? row.scheduled) : row.scheduled

  return shown.scheduled ? shown : null
})

const isSelected = computed(() => controller.selectedIds.value.has(id.value))
const isHovered = computed(() => ui.hoveredKey.value === props.row.key)
const isActive = computed(() => ui.activeCell.value?.key === props.row.key)
const isGrabbed = computed(
  () =>
    !!drag.state.value && drag.state.value.mode !== 'link' && drag.state.value.ids.has(id.value),
)
const linkTarget = computed(() => {
  const target = drag.state.value?.link?.target

  return target?.id === id.value ? target : null
})

const getSpan = (start: number, end: number) => {
  const x = axis.value.toX(start)

  return { x, width: axis.value.toX(end) - x }
}

const bar = computed(() =>
  scheduled.value ? getSpan(scheduled.value.start, scheduled.value.end) : null,
)

/** Rows are complete, but what is far away from the visible time is left out. */
const isNear = computed(
  () =>
    !!bar.value &&
    bar.value.x + bar.value.width >= viewport.visibleStart.value - 200 &&
    bar.value.x <= viewport.visibleEnd.value + 20,
)

/** Side of the visible time the bar is on, when it cannot be seen. */
const outside = computed(() => {
  if (!bar.value || drag.state.value) {
    return null
  }

  const left = viewport.scrollLeft.value

  return bar.value.x + Math.max(bar.value.width, 8) < left
    ? 'start'
    : bar.value.x > left + viewport.timelineWidth.value
      ? 'end'
      : null
})

const kind = computed(() =>
  scheduled.value?.isMilestone ? 'milestone' : scheduled.value?.isSummary ? 'summary' : 'task',
)
const color = computed(() => {
  const own =
    task.value?.color ??
    controller.taskTypes.value.find(({ id: type }) => type === task.value?.type)?.color

  return getColor(own)
})

const segments = computed(() => {
  const { value } = scheduled

  if (!value?.segments || value.segments.length < 2 || !bar.value) {
    return null
  }

  const total = value.segments.reduce((sum, { start, end }) => sum + end - start, 0)
  let done = (total * value.progress) / 100

  return value.segments.map(({ start, end }) => {
    const span = getSpan(start, end)
    const share = Math.min(1, Math.max(0, done / Math.max(1, end - start)))

    done -= end - start

    return { x: span.x - bar.value!.x, width: Math.max(2, span.width), progress: share * 100 }
  })
})

const baseline = computed(() => {
  const planned = view.features.baseline
    ? controller.columnContext.value.baseline?.tasks[id.value]
    : undefined
  const start = parseDate(planned?.start)
  const end = parseEndDate(planned?.end)

  return task.value && start !== null && end !== null ? getSpan(start, end) : null
})

const slack = computed(() => {
  const { value } = scheduled

  if (!view.features.slack || !value || value.isSummary || value.totalSlack <= 0) {
    return null
  }

  return getSpan(value.end, value.lateEnd)
})

const deadline = computed(() => {
  const { value } = scheduled

  return view.features.deadlines && value?.deadline
    ? { x: axis.value.toX(value.deadline), isMissed: value.end > value.deadline }
    : null
})

const indicators = computed(() =>
  view.features.indicators
    ? (task.value?.indicators ?? []).flatMap((item) => {
        const time = parseDate(item.date)

        return time === null ? [] : [{ ...item, x: axis.value.toX(time) }]
      })
    : [],
)

const rollupSpans = computed(() =>
  (props.rollups ?? []).flatMap((item) => {
    const value = drag.getShown(item.id)

    return value?.scheduled
      ? [
          {
            id: item.id,
            name: item.name,
            isMilestone: value.isMilestone,
            color: getColor(item.color),
            ...getSpan(value.start, value.end),
          },
        ]
      : []
  }),
)

/** Labels next to a bar come after its slack. */
const labelX = computed(() => {
  const { x, width } = bar.value!
  const end = slack.value ? slack.value.x + slack.value.width : 0

  return Math.max(x + (kind.value === 'milestone' ? 22 : Math.max(3, width) + 16), end + 6)
})

const outerStyle = computed(() => {
  const left = viewport.scrollLeft.value
  const right = left + viewport.timelineWidth.value
  const after = right - labelX.value - 4
  const before = bar.value!.x - (kind.value === 'milestone' ? 22 : 16)
  const required = measureText(task.value!.name, 12) * 1.1 + 6
  const flip = after < required && before - left > after
  const available = flip ? before - left - 4 : after

  if (available < 24 || outside.value) return null
  if (
    compact.value &&
    layout.value === 'split' &&
    columns.value[0]?.id === 'name' &&
    !slots.barLabel &&
    available < required
  )
    return null

  return {
    ...(flip
      ? { insetInlineEnd: `${axis.value.width - before}px` }
      : { insetInlineStart: `${labelX.value}px` }),
    maxWidth: `${available}px`,
  }
})

const isCritical = computed(() => view.features.critical && !!scheduled.value?.critical)
const isEditable = computed(
  () =>
    !!task.value &&
    config.value.draggable &&
    !task.value.readOnly &&
    (!task.value.hasChildren || controller.state.value.tree.children.has(id.value)) &&
    controller.can('task:schedule', id.value),
)
const isResizable = computed(() => {
  const { value } = scheduled

  return (
    isEditable.value &&
    !!value &&
    !value.isMilestone &&
    !value.isRecurring &&
    (!value.isSummary || value.isManual) &&
    !value.segments
  )
})
const hasProgressHandle = computed(
  () =>
    isResizable.value &&
    !scheduled.value!.isSummary &&
    controller.can('task:update', id.value) &&
    bar.value!.width > 40,
)

const hasInnerLabel = computed(
  () =>
    kind.value === 'task' &&
    !segments.value &&
    !!task.value &&
    bar.value!.width > measureText(task.value.name, 12) + 20,
)

const description = computed(() => {
  const { value } = scheduled

  if (!value || !task.value) {
    return ''
  }

  const { format } = controller.columnContext.value

  return labels.value.bar(
    task.value.name || labels.value.unnamed,
    value.isMilestone ? format.date(value.start) : format.range(value.start, value.end),
    [
      value.isMilestone
        ? labels.value.taskTypes.milestone
        : labels.value.progressOf(Math.round(value.progress)),
      isCritical.value ? labels.value.criticalTask : '',
      deadline.value?.isMissed ? labels.value.overdue : '',
    ]
      .filter(Boolean)
      .join(', '),
  )
})

const payload = computed(() => ({
  task: task.value!,
  scheduled: scheduled.value!,
  width: bar.value?.width ?? 0,
  isCritical: isCritical.value,
  controller,
}))

const customProps = computed(() =>
  task.value && scheduled.value
    ? config.value.barProps?.({ task: task.value, scheduled: scheduled.value })
    : undefined,
)

function onPointerdown(event: PointerEvent) {
  ui.hideTooltip()

  if (isEditable.value) {
    const segment = (event.target as HTMLElement).closest<HTMLElement>('[data-segment]')?.dataset
      .segment

    if (segment && Number(segment) > 0 && !scheduled.value?.isRecurring) {
      drag.startSegment(event, id.value, Number(segment))
    } else {
      drag.startMove(event, id.value)
    }
  }
}

function onRowPointerdown(event: PointerEvent) {
  if (event.target !== event.currentTarget) {
    return
  }

  if (task.value && !scheduled.value && isEditable.value) {
    drag.startDraw(event, id.value)
  } else {
    drag.startPan(event)
  }
}

function onClick(event: MouseEvent) {
  ui.activeCell.value = { key: props.row.key, columnId: ui.tabStop.value?.columnId ?? 'name' }
  onTaskClick(task.value!, event)
}

function openMenu(event: MouseEvent) {
  ui.openMenu(
    {
      scope: 'task',
      ids: ui.getActionIds(id.value),
      time: viewport.axis.value.toTime(viewport.getX(event.clientX)),
    },
    event,
  )
}

function showTooltip(event: PointerEvent, item?: string) {
  if (event.pointerType !== 'touch' && !drag.state.value) {
    ui.showTooltip({
      type: item ? 'indicator' : 'task',
      id: id.value,
      item,
      x: event.clientX,
      y: event.clientY,
    })
  }
}

const isRtlKey = (key: string) => (key === 'ArrowRight') === !viewport.isRtl()

async function onKeydown(event: KeyboardEvent) {
  const { key, shiftKey, ctrlKey, metaKey, altKey } = event

  if (altKey) {
    return
  }

  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    event.preventDefault()

    const result = await drag.nudge(
      id.value,
      shiftKey ? 'resize-end' : 'move',
      isRtlKey(key) ? 1 : -1,
    )
    const next = controller.getScheduled(id.value)

    if (result?.ok && next) {
      viewport.scrollToSpan(next.start, next.end)
      ui.announce(
        labels.value.announceMoved(
          task.value?.name ?? '',
          controller.columnContext.value.format.range(next.start, next.end),
        ),
      )
    }
  } else if (key === 'ArrowUp' || key === 'ArrowDown') {
    event.preventDefault()

    const step = key === 'ArrowUp' ? -1 : 1
    const { value: rows } = controller.rows

    for (let index = props.index + step; rows[index]; index += step) {
      const row = rows[index]

      if (row.type === 'task' && row.scheduled.scheduled) {
        ui.activeCell.value = { key: row.key, columnId: ui.tabStop.value?.columnId ?? 'name' }
        void ui.focusBar(row.id)
        break
      }
    }
  } else if (key === 'Enter' && !ctrlKey && !metaKey) {
    event.preventDefault()
    ui.actions.openTask(id.value)
  } else if (key === ' ') {
    event.preventDefault()
    controller.select(id.value, 'toggle')
  }
}

const isTabStop = computed(() => ui.tabStop.value?.key === props.row.key)
const constraint = computed(() => parseDate(task.value?.constraint?.date))
</script>

<template>
  <div
    v-bind="styles.timelineRow"
    :data-selected="isSelected || undefined"
    :data-hovered="isHovered || undefined"
    :data-odd="props.index % 2 === 1 || undefined"
    :data-group="props.row.type === 'group' || undefined"
    :data-draw="(task && !scheduled && isEditable) || undefined"
    :style="{ top: `${props.index * config.rowHeight}px`, height: `${config.rowHeight}px` }"
    @pointerdown="onRowPointerdown"
    @pointerenter="ui.hoveredKey.value = props.row.key"
    @pointerleave="ui.hoveredKey.value = null"
    @contextmenu.prevent="task && openMenu($event)"
  >
    <template v-if="task && (isNear || baseline)">
      <div
        v-if="baseline"
        v-bind="styles.baseline"
        :data-milestone="kind === 'milestone' || undefined"
        :style="{
          insetInlineStart: `${baseline.x}px`,
          width: `${Math.max(3, baseline.width)}px`,
        }"
      />
      <div
        v-if="slack"
        v-bind="styles.slack"
        :style="{ insetInlineStart: `${slack.x}px`, width: `${slack.width}px` }"
      />
    </template>

    <div
      v-if="drag.ghost.value?.taskId === id"
      v-bind="styles.ghost"
      :style="{
        insetInlineStart: `${axis.toX(drag.ghost.value.start)}px`,
        width: `${Math.max(4, axis.toX(drag.ghost.value.end) - axis.toX(drag.ghost.value.start))}px`,
      }"
    />

    <div
      v-if="task && scheduled && bar && isNear"
      v-bind="{ ...styles.bar, ...customProps }"
      :class="[styles.bar.class, customProps?.class]"
      role="button"
      :tabindex="isTabStop ? 0 : -1"
      :aria-label="description"
      :data-bar="id"
      :data-connected="ui.connectedTasks.value.has(id) || undefined"
      :data-kind="kind"
      :data-critical="isCritical || undefined"
      :data-inactive="scheduled.isInactive || undefined"
      :data-manual="scheduled.isManual || undefined"
      :data-selected="isSelected || undefined"
      :data-active="isActive || undefined"
      :data-dimmed="(props.row.type === 'task' && !props.row.matches) || undefined"
      :data-grabbed="isGrabbed || undefined"
      :data-rejected="(isGrabbed && drag.state.value?.isRejected) || undefined"
      :data-split="!!segments || undefined"
      :data-editable="isEditable || undefined"
      :data-complete="scheduled.progress >= 100 || undefined"
      :style="[
        {
          insetInlineStart: `${bar.x}px`,
          width: kind === 'milestone' ? undefined : `${Math.max(3, bar.width)}px`,
          '--gantt-bar-color': color,
        },
        customProps?.style,
      ]"
      @pointerdown="onPointerdown"
      @pointerenter="showTooltip"
      @pointerleave="ui.hideTooltip()"
      @click.stop="onClick"
      @dblclick="ui.actions.openTask(id)"
      @focus="
        ui.activeCell.value = { key: props.row.key, columnId: ui.tabStop.value?.columnId ?? 'name' }
      "
      @keydown="onKeydown"
    >
      <GanttSlot v-if="slots.bar" name="bar" :payload="payload" />
      <template v-else-if="kind === 'milestone'">
        <span v-bind="styles.diamond" />
      </template>
      <template v-else-if="segments">
        <span
          v-for="(segment, index) in segments"
          :key="index"
          v-bind="styles.segment"
          :data-segment="index"
          :style="{ insetInlineStart: `${segment.x}px`, width: `${segment.width}px` }"
        >
          <span v-bind="styles.barProgress" :style="{ width: `${segment.progress}%` }" />
        </span>
      </template>
      <template v-else>
        <span v-bind="styles.barTrack">
          <span v-bind="styles.barProgress" :style="{ width: `${scheduled.progress}%` }" />
        </span>
        <span v-if="hasInnerLabel && view.features.labels" v-bind="styles.barLabel">
          <GanttSlot v-if="slots.barLabel" name="barLabel" :payload="payload" />
          <template v-else>{{ task.name }}</template>
        </span>
      </template>

      <template v-if="isResizable">
        <span
          v-bind="styles.barHandle"
          data-side="start"
          :title="labels.resizeStart"
          aria-hidden="true"
          @pointerdown.stop="drag.startResize($event, id, 'start')"
        />
        <span
          v-bind="styles.barHandle"
          data-side="end"
          :title="labels.resizeEnd"
          aria-hidden="true"
          @pointerdown.stop="drag.startResize($event, id, 'end')"
        />
      </template>
      <span
        v-if="hasProgressHandle"
        v-bind="styles.progressHandle"
        :title="labels.changeProgress"
        aria-hidden="true"
        :style="{ insetInlineStart: `${scheduled.progress}%` }"
        @pointerdown.stop="drag.startProgress($event, id)"
      />
      <template v-if="config.linkable && !task.readOnly">
        <span
          v-for="side in ['start', 'end'] as const"
          :key="side"
          v-bind="styles.connector"
          :data-side="side"
          :data-target="linkTarget?.side === side || undefined"
          :data-invalid="(linkTarget?.side === side && !linkTarget.isValid) || undefined"
          :title="labels.createDependency"
          aria-hidden="true"
          @pointerdown.stop="drag.startLink($event, id, side)"
          @click.stop
        />
      </template>
    </div>

    <template v-if="task && bar && isNear">
      <span
        v-if="view.features.labels && !hasInnerLabel && outerStyle"
        v-bind="styles.outerLabel"
        :style="outerStyle"
      >
        <GanttSlot v-if="slots.barLabel" name="barLabel" :payload="payload" />
        <template v-else>{{ task.name }}</template>
      </span>
      <span
        v-for="item in rollupSpans"
        :key="item.id"
        v-bind="styles.rollup"
        :data-milestone="item.isMilestone || undefined"
        :title="item.name"
        :style="{
          insetInlineStart: `${item.x}px`,
          width: item.isMilestone ? undefined : `${Math.max(3, item.width)}px`,
          '--gantt-bar-color': item.color,
        }"
      />
    </template>

    <span
      v-if="constraint !== null && view.features.indicators && isNear"
      v-bind="styles.constraint"
      :title="`${labels.constraints[task!.constraint!.type]}: ${controller.columnContext.value.format.date(constraint)}`"
      :style="{ insetInlineStart: `${axis.toX(constraint)}px` }"
    />
    <span
      v-if="deadline"
      v-bind="styles.deadline"
      role="img"
      :data-missed="deadline.isMissed || undefined"
      :aria-label="labels.columns.deadline"
      :title="`${labels.columns.deadline}: ${controller.columnContext.value.format.date(scheduled!.deadline! - 1)}`"
      :style="{ insetInlineStart: `${deadline.x}px` }"
    />
    <span
      v-for="item in indicators"
      :key="item.id"
      v-bind="styles.indicator"
      role="img"
      :aria-label="item.label"
      :title="item.label"
      :style="{
        insetInlineStart: `${item.x}px`,
        '--gantt-bar-color': getColor(item.color ?? 'orange'),
      }"
    />

    <button
      v-if="outside && task && isHovered"
      v-bind="styles.offscreen"
      type="button"
      tabindex="-1"
      :data-side="outside"
      :aria-label="`${labels.scrollToTask}: ${task.name}`"
      :style="{
        insetInlineStart:
          outside === 'start'
            ? `${viewport.scrollLeft.value + 6}px`
            : `${viewport.scrollLeft.value + viewport.timelineWidth.value - 30}px`,
      }"
      @pointerdown.stop
      @click.stop="viewport.scrollToSpan(scheduled!.start, scheduled!.end)"
    >
      <GanttActionIcon :icon="outside === 'start' ? 'arrowLeft' : 'arrowRight'" :size="12" />
    </button>
  </div>
</template>
