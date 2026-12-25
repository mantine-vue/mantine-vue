<script setup lang="ts">
import { computed } from 'vue'
import { Portal } from '@mantine-vue/core'
import { formatDependency } from '../../core/dependencies'
import { useGanttContext } from '../../Gantt.context'
import { GanttSlot } from './GanttSlot'

defineOptions({ name: 'GanttTooltip' })

const { controller, labels, ui, drag, getStyles, slots } = useGanttContext()

/** Follows the pointer while something is dragged. */
const target = computed(() => {
  const { value: state } = drag.state

  if (state) {
    const { mode, taskId, point } = state

    return mode === 'row' || mode === 'link'
      ? null
      : { type: 'task' as const, id: taskId, item: undefined, ...point }
  }

  return ui.tooltip.value
})

const content = computed(() => {
  const { value } = target
  const task = value ? controller.getTask(value.id) : undefined
  const scheduled = value ? drag.getShown(value.id) : undefined

  if (value?.type !== 'task' || !task || !scheduled) {
    return null
  }

  const context = controller.columnContext.value
  const { format } = context
  const calendar = context.getCalendar(task.id)
  const { value: state } = drag.state
  const progress =
    state?.mode === 'progress' ? (state.progress ?? scheduled.progress) : scheduled.progress
  const isShort = scheduled.duration % calendar.getUnitLength('day') !== 0
  const resources = context
    .getAssignments(task.id)
    .flatMap(({ resourceId }) => context.getResource(resourceId)?.name ?? [])
    .join(', ')
  const planned = context.baseline?.tasks[task.id]

  return {
    task,
    scheduled,
    rows: [
      {
        label: scheduled.isMilestone ? labels.value.columns.start : labels.value.columns.duration,
        value: scheduled.isMilestone
          ? format.date(scheduled.start)
          : `${isShort ? `${format.dateTime(scheduled.start)} – ${format.dateTime(scheduled.end)}` : format.range(scheduled.start, scheduled.end)} (${format.duration(scheduled.duration, calendar, task.durationUnit)})`,
      },
      ...(scheduled.isMilestone
        ? []
        : [{ label: labels.value.columns.progress, value: format.percent(progress) }]),
      ...(resources ? [{ label: labels.value.columns.resources, value: resources }] : []),
      ...(controller.view.features.slack && scheduled.totalSlack > 0
        ? [
            {
              label: labels.value.columns.totalSlack,
              value: format.duration(scheduled.totalSlack, calendar),
            },
          ]
        : []),
      ...(planned && controller.view.features.baseline
        ? [
            {
              label: labels.value.features.baseline,
              value: format.range(
                Date.parse(`${planned.start.slice(0, 10)}T00:00Z`),
                Date.parse(`${planned.end.slice(0, 10)}T00:00Z`) + 1,
              ),
            },
          ]
        : []),
    ],
    notes: [
      state?.isRejected ? labels.value.rejections.cancelled : '',
      controller.view.features.critical && scheduled.critical ? labels.value.criticalTask : '',
      scheduled.deadline && scheduled.end > scheduled.deadline ? labels.value.overdue : '',
    ].filter(Boolean),
  }
})

const dependency = computed(() => {
  const { value } = target
  const item = value?.type === 'dependency' ? controller.getDependency(value.id) : undefined

  if (!item) {
    return null
  }

  return {
    from: controller.getTask(item.from)?.name ?? '',
    to: controller.getTask(item.to)?.name ?? '',
    type: labels.value.dependencyTypes[item.type ?? 'FS'],
    lag: item.lag ? formatDependency({ ...item, type: 'FS' }, '') : '',
  }
})

/** Stays inside of the window, on the side of the pointer with more space. */
const position = computed(() => {
  const { x = 0, y = 0 } = target.value ?? {}
  const isEnd = typeof window !== 'undefined' && x > window.innerWidth - 300
  const isBottom = typeof window !== 'undefined' && y > window.innerHeight - 180

  return {
    left: `${x}px`,
    top: `${y}px`,
    transform: `translate(${isEnd ? 'calc(-100% - 12px)' : '14px'}, ${isBottom ? 'calc(-100% - 12px)' : '18px'})`,
  }
})
</script>

<template>
  <Portal v-if="target && (content || dependency)">
    <div v-bind="getStyles('tooltip')" role="tooltip" :style="position">
      <template v-if="content">
        <GanttSlot v-if="slots.tooltip" name="tooltip" :payload="{ ...content, controller }" />
        <template v-else>
          <div v-bind="getStyles('tooltipTitle')">{{ content.task.name || labels.unnamed }}</div>
          <dl v-bind="getStyles('tooltipList')">
            <template v-for="row in content.rows" :key="row.label">
              <dt>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            </template>
          </dl>
          <div v-for="note in content.notes" :key="note" v-bind="getStyles('tooltipNote')">
            {{ note }}
          </div>
        </template>
      </template>
      <template v-else-if="dependency">
        <div v-bind="getStyles('tooltipTitle')">{{ dependency.from }} → {{ dependency.to }}</div>
        <div>{{ dependency.type }} {{ dependency.lag }}</div>
      </template>
    </div>
  </Portal>
</template>
