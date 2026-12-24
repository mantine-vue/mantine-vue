<script setup lang="ts">
import { computed } from 'vue'
import type { GanttScale } from '../../core/axis'
import { DAY, getWeekday } from '../../core/date'
import { formatTime } from '../../core/format'
import { measureText } from '../../core/io/scene'
import { formatTick } from '../../core/ticks'
import { useGanttContext } from '../../Gantt.context'
import { GanttSlot } from './GanttSlot'

defineOptions({ name: 'GanttTimelineHeader' })

const { controller, labels, config, ui, viewport, gridWidth, getStyles, slots } = useGanttContext()

const calendarId = computed(() => controller.project.value.calendarId)
const today = computed(() =>
  controller.now.value === null ? null : Math.floor(controller.now.value / DAY),
)

const rows = computed(() =>
  viewport.zoomLevel.value.scales.map((scale: GanttScale) => ({
    unit: scale.unit,
    ticks: viewport.axis.value
      .getTicks(scale, viewport.visibleStart.value, viewport.visibleEnd.value)
      .map((tick) => {
        const day = tick.start / DAY
        const isDay = scale.unit === 'day' && (scale.step ?? 1) === 1
        const holiday = isDay
          ? controller.state.value.registry.getExceptionName(calendarId.value, day)
          : null

        const text = formatTick(tick, scale, controller.locale.value, labels.value)
        return {
          ...tick,
          text,
          labelWidth: Math.min(tick.width - 1, measureText(text, 12, true) + 10),
          title: [
            formatTime(tick.start, controller.locale.value, {
              dateStyle: 'full',
              ...(scale.unit === 'hour' || scale.unit === 'minute' ? { timeStyle: 'short' } : {}),
            }),
            holiday,
          ]
            .filter(Boolean)
            .join(' – '),
          isFree: isDay && viewport.calendar.value.getDayLength(day) === 0,
          isToday: isDay && day === today.value,
          isWeekStart: isDay && getWeekday(tick.start) === 1,
        }
      }),
  })),
)

function fitsLabel(tick: { x: number; width: number; labelWidth: number }) {
  const left = tick.x - viewport.scrollLeft.value
  const right = viewport.timelineWidth.value - left
  // Wide ticks have a sticky leading label. Narrow ticks center theirs.
  const needed = tick.width > 160 ? tick.labelWidth : (tick.width + tick.labelWidth) / 2
  return left + tick.width >= needed && right >= needed
}

function openMenu(event: MouseEvent) {
  ui.openMenu(
    { scope: 'timeline', ids: [], time: viewport.axis.value.toTime(viewport.getX(event.clientX)) },
    event,
  )
}
</script>

<template>
  <div
    v-bind="getStyles('timelineHeader')"
    aria-hidden="true"
    :style="{ height: `${config.headerHeight}px` }"
    @contextmenu.prevent="openMenu"
  >
    <div
      v-for="(row, index) in rows"
      :key="index"
      v-bind="getStyles('scale')"
      :data-unit="row.unit"
    >
      <div
        v-for="tick in row.ticks"
        :key="tick.start"
        v-bind="getStyles('tick')"
        :data-free="tick.isFree || undefined"
        :data-today="tick.isToday || undefined"
        :title="tick.title"
        :style="{ insetInlineStart: `${tick.x}px`, width: `${tick.width}px` }"
      >
        <span
          v-if="tick.width > 14 && (slots.tick || fitsLabel(tick))"
          v-bind="getStyles('tickLabel')"
          :data-wide="tick.width > 160 || undefined"
          :style="{ insetInlineStart: `${gridWidth + 8}px` }"
        >
          <GanttSlot
            v-if="slots.tick"
            name="tick"
            :payload="{ ...tick, unit: row.unit, controller }"
          />
          <template v-else>{{ tick.text }}</template>
        </span>
      </div>
    </div>
  </div>
</template>
