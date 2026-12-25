<script setup lang="ts">
import { computed, ref } from 'vue'
import { CloseButton, NativeSelect } from '@mantine-vue/core'
import { getEarnedValue, getSCurve } from '../../core/baseline'
import { formatTime } from '../../core/format'
import { startPointerSession } from '../../core/interaction/pointer-session'
import {
  getResourceCalendar,
  getResourceLoad,
  isWorkResource,
  type GanttResourceLoad,
} from '../../core/resources'
import { clamp } from '../../core/utils'
import { useGanttContext } from '../../Gantt.context'
import type { GanttPanel, GanttResource } from '../../types'

defineOptions({ name: 'GanttPanel' })

const { controller, labels, config, viewport, gridWidth, layout, getStyles, getColor, compact } =
  useGanttContext()

const { view } = controller
const { axis } = viewport

const height = ref(config.value.panelHeight)
const selectedId = ref<string | null>(null)

/** Names need some room, also when there is no grid next to them. */
const sideWidth = computed(() => (layout.value === 'timeline' ? 0 : gridWidth.value))
const isOverlay = computed(() => sideWidth.value < 140)

const resources = computed(() => controller.data.value.resources.filter(isWorkResource))
const selected = computed(
  () => resources.value.find(({ id }) => id === selectedId.value) ?? resources.value[0],
)

const unit = computed(() => {
  const { value: width } = viewport.dayWidth
  // Percentages need some space, bars hardly any.
  const min = view.panel === 'utilization' ? 34 : 12

  return width >= min ? 'day' : width * 7 >= min ? 'week' : width * 30 >= min ? 'month' : 'quarter'
})
const periods = computed(() =>
  axis.value.getTicks({ unit: unit.value }, viewport.visibleStart.value, viewport.visibleEnd.value),
)

function getLoad(resource: GanttResource): GanttResourceLoad[] {
  return getResourceLoad(
    controller.resourceUsage.value.get(resource.id) ?? [],
    resource,
    getResourceCalendar(
      controller.state.value.registry,
      resource,
      controller.project.value.calendarId,
    ),
    periods.value,
  )
}

const formatPeriod = ({ start, end }: { start: number; end: number }) =>
  unit.value === 'day'
    ? formatTime(start, controller.locale.value, { dateStyle: 'medium' })
    : controller.columnContext.value.format.range(start, end)

const formatHours = (hours: number) =>
  labels.value.hours(controller.columnContext.value.format.number(Math.round(hours * 10) / 10))

const getShare = ({ effort, capacity }: GanttResourceLoad) =>
  capacity > 0 ? (effort / capacity) * 100 : effort > 0 ? Infinity : 0

/* Histogram */

const histogram = computed(() => {
  if (view.panel !== 'histogram' || !selected.value) {
    return null
  }

  const load = getLoad(selected.value)
  const max = Math.max(8, ...load.map((item) => Math.max(item.effort, item.capacity)))
  // Round numbers are easier to read.
  const step =
    [1, 2, 4, 5, 8, 10, 20, 40, 50, 100, 200, 400, 500, 1000, 2000, 5000].find(
      (value) => max / value <= 4,
    ) ?? max / 4
  const top = Math.ceil((max * 1.05) / step) * step

  return {
    ticks: Array.from({ length: Math.round(top / step) }, (_, index) => ({
      value: (index + 1) * step,
      share: (((index + 1) * step) / top) * 100,
    })),
    bars: load.map((item, index) => ({
      ...periods.value[index],
      effort: item.effort,
      capacity: item.capacity,
      overallocated: item.overallocated || item.effort > item.capacity + 0.01,
      height: (item.effort / top) * 100,
      regular: (Math.min(item.effort, item.capacity) / top) * 100,
      limit: (item.capacity / top) * 100,
      label: labels.value.resourceLoad(
        selected.value!.name,
        `${formatHours(item.effort)} / ${formatHours(item.capacity)}`,
        formatPeriod(item),
      ),
    })),
  }
})

/* Utilization */

const ROW_HEIGHT = 32
const scrollTop = ref(0)
const bodyHeight = computed(() => height.value - 38)
const firstResource = computed(() => Math.max(0, Math.floor(scrollTop.value / ROW_HEIGHT) - 3))
const utilization = computed(() => {
  if (view.panel !== 'utilization') {
    return []
  }

  const count = Math.ceil(bodyHeight.value / ROW_HEIGHT) + 6

  return resources.value
    .slice(firstResource.value, firstResource.value + count)
    .map((resource, index) => ({
      resource,
      top: (firstResource.value + index) * ROW_HEIGHT,
      cells: getLoad(resource).flatMap((item, position) => {
        const share = getShare(item)
        const period = periods.value[position]

        return item.effort <= 0
          ? []
          : [
              {
                ...period,
                text: Number.isFinite(share) ? `${Math.round(share)}%` : formatHours(item.effort),
                level: item.overallocated || share > 100.5 ? 'over' : share >= 75 ? 'high' : 'low',
                label: labels.value.resourceLoad(
                  resource.name,
                  `${formatHours(item.effort)} / ${formatHours(item.capacity)}`,
                  formatPeriod(item),
                ),
              },
            ]
      }),
    }))
})

/* Progress curve */

const date = computed(() => controller.statusDate.value ?? controller.schedule.value.end ?? 0)

const curve = computed(() => {
  if (view.panel !== 's-curve') {
    return null
  }

  const points = getSCurve(controller.data.value, controller.schedule.value, {
    baseline: controller.columnContext.value.baseline,
    date: date.value,
    calendar: viewport.calendar.value,
  })
  const toPath = (field: 'planned' | 'completed') =>
    points
      .flatMap((point) => {
        const value = point[field]

        return value === null ? [] : [`${axis.value.toX(point.time)} ${100 - value}`]
      })
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${point}`)
      .join('')

  return {
    planned: toPath('planned'),
    completed: toPath('completed'),
    hasPoints: points.length > 0,
  }
})

const values = computed(() => {
  if (view.panel !== 's-curve') {
    return []
  }

  const { format, baseline } = controller.columnContext.value
  const result = getEarnedValue(controller.data.value, controller.schedule.value, {
    baseline,
    date: date.value,
    calendar: viewport.calendar.value,
  })
  const index = (value: number | null) => (value === null ? '–' : format.number(value))

  return [
    { label: labels.value.budget, value: format.currency(result.budget) },
    { label: labels.value.plannedValue, value: format.currency(result.plannedValue) },
    { label: labels.value.earnedValue, value: format.currency(result.earnedValue) },
    { label: labels.value.actualCost, value: format.currency(result.actualCost) },
    {
      label: labels.value.schedulePerformance,
      value: index(result.schedulePerformance),
      isBad: result.schedulePerformance !== null && result.schedulePerformance < 0.95,
    },
    {
      label: labels.value.costPerformance,
      value: index(result.costPerformance),
      isBad: result.costPerformance !== null && result.costPerformance < 0.95,
    },
    {
      label: labels.value.estimateAtCompletion,
      value: format.currency(result.estimateAtCompletion),
    },
  ]
})

const overallocated = computed(
  () =>
    new Set(
      controller.conflicts.value.flatMap(({ type, resourceId }) =>
        type === 'overallocation' && resourceId ? [resourceId] : [],
      ),
    ),
)

const panels = computed(() =>
  (['histogram', 'utilization', 's-curve'] as const).map((value) => ({
    value,
    label: labels.value.panels[value],
  })),
)

const trackStyle = computed(() => ({
  width: `${axis.value.width}px`,
  transform: `translateX(${viewport.scrollLeft.value * (viewport.isRtl() ? 1 : -1)}px)`,
}))

const nowX = computed(() => {
  const { value: now } = controller.now

  return now !== null && now >= axis.value.start && now <= axis.value.end
    ? axis.value.toX(now)
    : null
})

const MIN_HEIGHT = 120
const MAX_HEIGHT = 600

function startResize(event: PointerEvent) {
  const from = height.value

  startPointerSession(event, {
    distance: 1,
    touchDelay: 0,
    onStart: () => {},
    onMove: ({ y }) => {
      height.value = clamp(from - (y - event.clientY), MIN_HEIGHT, MAX_HEIGHT)
    },
    onEnd: (cancelled) => {
      if (cancelled) {
        height.value = from
      }
    },
  })
}

function onResizerKeydown(event: KeyboardEvent) {
  const step = { ArrowUp: 20, ArrowDown: -20 }[event.key]

  if (step) {
    event.preventDefault()
    height.value = clamp(height.value + step, MIN_HEIGHT, MAX_HEIGHT)
  }
}

function onWheel(event: WheelEvent) {
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
    event.preventDefault()
    viewport.setScrollLeft(
      viewport.scrollLeft.value + (viewport.isRtl() ? -event.deltaX : event.deltaX),
    )
  }
}
</script>

<template>
  <section
    v-bind="getStyles('panel')"
    :aria-label="labels.panels[view.panel]"
    :style="{ height: `${height}px` }"
  >
    <div
      v-bind="getStyles('panelResizer')"
      role="separator"
      aria-orientation="horizontal"
      tabindex="0"
      :aria-label="labels.resizePanel"
      :aria-valuenow="Math.round(height)"
      :aria-valuemin="MIN_HEIGHT"
      :aria-valuemax="MAX_HEIGHT"
      @pointerdown="startResize"
      @keydown="onResizerKeydown"
    />
    <header v-bind="getStyles('panelHeader')">
      <NativeSelect
        size="xs"
        :aria-label="labels.panel"
        :data="panels"
        :model-value="view.panel"
        @update:model-value="view.panel = $event as GanttPanel"
      />
      <NativeSelect
        v-if="view.panel === 'histogram' && resources.length > 0"
        size="xs"
        :aria-label="labels.resource"
        :data="resources.map(({ id, name }) => ({ value: id, label: name }))"
        :model-value="selected?.id"
        @update:model-value="selectedId = $event"
      />
      <div v-if="!compact" v-bind="getStyles('legend')">
        <template v-if="view.panel === 's-curve'">
          <span v-bind="getStyles('legendItem')" data-series="planned">{{ labels.planned }}</span>
          <span v-bind="getStyles('legendItem')" data-series="completed">{{
            labels.completed
          }}</span>
        </template>
        <template v-else>
          <span v-bind="getStyles('legendItem')" data-series="allocated">{{
            labels.allocated
          }}</span>
          <span v-bind="getStyles('legendItem')" data-series="over">{{
            labels.overallocated
          }}</span>
          <span
            v-if="view.panel === 'histogram'"
            v-bind="getStyles('legendItem')"
            data-series="capacity"
          >
            {{ labels.capacity }}
          </span>
        </template>
      </div>
      <CloseButton
        size="sm"
        :aria-label="labels.close"
        style="margin-inline-start: auto"
        @click="view.panel = 'none'"
      />
    </header>

    <div
      v-if="view.panel === 'utilization'"
      v-bind="getStyles('panelBody')"
      data-scroll
      @wheel="onWheel"
      @scroll.passive="scrollTop = ($event.target as HTMLElement).scrollTop"
    >
      <p v-if="resources.length === 0" v-bind="getStyles('panelEmpty')">{{ labels.noResources }}</p>
      <div
        v-bind="getStyles('panelRows')"
        :style="{ height: `${resources.length * ROW_HEIGHT}px` }"
      >
        <div
          v-for="row in utilization"
          :key="row.resource.id"
          v-bind="getStyles('panelRow')"
          :style="{ top: `${row.top}px`, height: `${ROW_HEIGHT}px` }"
        >
          <div
            v-bind="getStyles('panelSide')"
            :data-overlay="isOverlay || undefined"
            :style="{ width: isOverlay ? undefined : `${sideWidth}px` }"
          >
            <span
              v-bind="getStyles('dot')"
              :style="{ backgroundColor: getColor(row.resource.color ?? 'gray') }"
            />
            <span v-bind="getStyles('cellText')">{{ row.resource.name }}</span>
          </div>
          <div v-bind="getStyles('panelPlot')">
            <div v-bind="getStyles('panelTrack')" :style="trackStyle">
              <div
                v-for="cell in row.cells"
                :key="cell.start"
                v-bind="getStyles('load')"
                role="img"
                :data-level="cell.level"
                :aria-label="cell.label"
                :title="cell.label"
                :style="{
                  insetInlineStart: `${cell.x + 1}px`,
                  width: `${Math.max(1, cell.width - 2)}px`,
                }"
              >
                <template v-if="cell.width >= 34">{{ cell.text }}</template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else v-bind="getStyles('panelBody')" @wheel="onWheel">
      <div
        v-if="!isOverlay"
        v-bind="getStyles('panelSide')"
        data-list
        :style="{ width: `${sideWidth}px` }"
      >
        <template v-if="view.panel === 'histogram'">
          <p v-if="resources.length === 0" v-bind="getStyles('panelEmpty')">
            {{ labels.noResources }}
          </p>
          <button
            v-for="resource in resources"
            :key="resource.id"
            v-bind="getStyles('resource')"
            type="button"
            :aria-pressed="resource.id === selected?.id"
            :data-active="resource.id === selected?.id || undefined"
            @click="selectedId = resource.id"
          >
            <span
              v-bind="getStyles('dot')"
              :style="{ backgroundColor: getColor(resource.color ?? 'gray') }"
            />
            <span v-bind="getStyles('cellText')">{{ resource.name }}</span>
            <span
              v-if="overallocated.has(resource.id)"
              v-bind="getStyles('rowWarning')"
              :title="labels.overallocated"
            >
              {{ labels.overallocated }}
            </span>
          </button>
        </template>
        <dl v-else v-bind="getStyles('metrics')">
          <template v-for="item in values" :key="item.label">
            <dt>{{ item.label }}</dt>
            <dd :data-bad="item.isBad || undefined">{{ item.value }}</dd>
          </template>
        </dl>
      </div>
      <div v-bind="getStyles('panelPlot')">
        <template v-if="histogram">
          <div
            v-for="tick in histogram.ticks"
            :key="tick.value"
            v-bind="getStyles('panelLine')"
            :style="{ bottom: `${tick.share}%` }"
          >
            <span>{{ formatHours(tick.value) }}</span>
          </div>
        </template>
        <template v-else-if="curve">
          <div
            v-for="share in [25, 50, 75, 100]"
            :key="share"
            v-bind="getStyles('panelLine')"
            :style="{ bottom: `${share}%` }"
          >
            <span>{{ share }}%</span>
          </div>
        </template>
        <div v-bind="getStyles('panelTrack')" :style="trackStyle">
          <template v-if="histogram">
            <div
              v-for="item in histogram.bars"
              :key="item.start"
              v-bind="getStyles('histogramBar')"
              role="img"
              :aria-label="item.label"
              :title="item.label"
              :style="{ insetInlineStart: `${item.x}px`, width: `${item.width}px` }"
            >
              <span data-part="load" :style="{ height: `${item.regular}%` }" />
              <span
                v-if="item.height > item.regular"
                data-part="over"
                :style="{ bottom: `${item.regular}%`, height: `${item.height - item.regular}%` }"
              />
              <span v-if="item.limit > 0" data-part="limit" :style="{ bottom: `${item.limit}%` }" />
            </div>
          </template>
          <svg
            v-else-if="curve"
            v-bind="getStyles('curve')"
            role="img"
            :aria-label="labels.panels['s-curve']"
            :viewBox="`0 0 ${axis.width} 100`"
            preserveAspectRatio="none"
            :width="axis.width"
          >
            <path :d="curve.planned" data-series="planned" vector-effect="non-scaling-stroke" />
            <path :d="curve.completed" data-series="completed" vector-effect="non-scaling-stroke" />
          </svg>
          <div
            v-if="nowX !== null"
            v-bind="getStyles('marker')"
            data-type="now"
            :style="{ insetInlineStart: `${nowX}px` }"
          />
        </div>
      </div>
    </div>
  </section>
</template>
