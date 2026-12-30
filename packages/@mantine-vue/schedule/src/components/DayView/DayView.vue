<script lang="ts">
import { createVarsResolver } from '@mantine-vue/core'
import { cssSize, resolveScheduleRadius } from '../shared'

const defaultProps = {
  mode: 'default',
  withHeader: true,
  recurrenceExpansionLimit: 2000,
  startTime: '00:00:00',
  endTime: '23:59:59',
  intervalMinutes: 15,
  slotLabelFormat: 'HH:mm',
  slotLabelInterval: 60,
  withCurrentTimeBubble: true,
  slotHeight: 64,
  headerFormat: 'MMMM D, YYYY',
  withAllDaySlot: true,
  allDaySlotHeight: 44,
  maxAllDayEvents: 3,
} as const

const varsResolver = createVarsResolver<any>(
  (_theme, { radius, slotHeight, allDaySlotHeight }) => ({
    dayView: {
      '--day-view-radius': resolveScheduleRadius(radius),
      '--day-view-slot-height': cssSize(slotHeight),
      '--day-view-all-day-slot-height': cssSize(allDaySlotHeight),
      '--day-view-business-hours-bg': undefined,
      '--day-view-non-business-hours-bg': undefined,
    },
  }),
)

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import dayjs from 'dayjs'
import { computed, nextTick, onMounted, ref, shallowRef, useAttrs } from 'vue'
import {
  Box,
  ScrollArea,
  UnstyledButton,
  useProps,
  useReactiveSlots,
  useStyles,
} from '@mantine-vue/core'
import { useEventResize } from '../../hooks/use-event-resize'
import { getLabel } from '../../labels'
import type { DateTimeStringValue, DayOfWeek, ScheduleEventData } from '../../types'
import {
  addMinutesToTime,
  clampIntervalMinutes,
  formatDate,
  getBusinessHoursState,
  getDayTimeIntervals,
  getSlotLabelDate,
  getSlotLabelGroups,
  getVisibleEvents,
  isEventPlacementAllowed,
  toDateString,
} from '../../utils'
import { CurrentTimeIndicator } from '../CurrentTimeIndicator'
import { MoreEvents } from '../MoreEvents'
import { ScheduleBackgroundEvent } from '../ScheduleBackgroundEvent'
import { ScheduleEvent } from '../ScheduleEvent'
import { ScheduleHeaderBase, createHeaderNavigation } from '../ScheduleHeader/ScheduleHeaderBase'
import { provideScheduleDragState } from '../DragContext'
import {
  getDropEvent,
  getExpandedEvents,
  moveEventTo,
  moveEventToAllDay,
  resolveEventRenderers,
  scheduleViewportProps,
  scrollSlotIntoView,
  useStaticStyles,
} from '../shared'
import { useSlotDragSelect } from '../use-slot-drag-select'
import { useSlotDropTarget } from '../use-slot-drop-target'
import { getDayViewEvents } from './get-day-view-events/get-day-view-events'
import type { DayViewEmits, DayViewOwnProps, DayViewSlots } from './DayView.types'
import classes from './DayView.module.css'

defineOptions({
  name: 'DayView',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<DayViewOwnProps>(), {
  events: undefined,
  locale: undefined,
  radius: undefined,
  labels: undefined,
  mode: undefined,
  withHeader: undefined,
  previousControlProps: undefined,
  nextControlProps: undefined,
  todayControlProps: undefined,
  viewSelectProps: undefined,
  renderEventBody: undefined,
  renderEvent: undefined,
  recurrenceExpansionLimit: undefined,
  withInteractiveBackgroundEvents: undefined,
  startTime: undefined,
  endTime: undefined,
  intervalMinutes: undefined,
  eventDragInterval: undefined,
  eventResizeInterval: undefined,
  slotLabelFormat: undefined,
  slotLabelInterval: undefined,
  withCurrentTimeIndicator: undefined,
  withCurrentTimeBubble: undefined,
  getCurrentTime: undefined,
  slotHeight: undefined,
  businessHours: undefined,
  canDragEvent: undefined,
  startScrollTime: undefined,
  canResizeEvent: undefined,
  eventOverlapMode: 'columns',
  eventOverlapRaiseDelay: 600,
  headerFormat: undefined,
  withAllDaySlot: undefined,
  allDaySlotHeight: undefined,
  maxAllDayEvents: undefined,
  moreEventsProps: undefined,
  scrollAreaProps: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

defineSlots<DayViewSlots>()

const emit = defineEmits<DayViewEmits>()

const slots = useReactiveSlots()
const attrs = useAttrs()

const props = useProps('DayView', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'DayView',
  props,
  classes,
  get className() {
    return attrs.class
  },
  get style() {
    return attrs.style as any
  },
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
  rootSelector: 'dayView',
})

/**
 * Cached per selector: the slot list re-renders on every step of a drag, and rebuilding the
 * same class list once per slot is what makes that re-render expensive.
 */
const staticStyles = useStaticStyles(getStyles)

const stylesApi = computed(() => ({
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
}))

const eventRenderers = computed(() => resolveEventRenderers(props, slots))

const timeSlotsContainer = ref<HTMLElement | null>(null)

const slotDropTarget = useSlotDropTarget()
const dropDataTransfer = shallowRef<DataTransfer | null>(null)

const date = computed(() => toDateString(props.date))
const datePart = computed(() => dayjs(date.value).format('YYYY-MM-DD'))
const now = computed(() => dayjs(props.getCurrentTime?.() ?? dayjs()))

const isStatic = computed(() => props.mode === 'static')

const showCurrentTimeIndicator = computed(
  () => props.withCurrentTimeIndicator ?? dayjs(date.value).isSame(now.value, 'day'),
)

const expandedEvents = computed(() =>
  getExpandedEvents(
    props.events,
    dayjs(date.value).startOf('day').format('YYYY-MM-DD HH:mm:ss'),
    dayjs(date.value).endOf('day').format('YYYY-MM-DD HH:mm:ss'),
    props.recurrenceExpansionLimit!,
  ),
)

const dayEvents = computed(() =>
  getDayViewEvents({
    events: expandedEvents.value,
    date: date.value,
    startTime: props.startTime!,
    endTime: props.endTime!,
    intervalMinutes: props.intervalMinutes!,
    eventOverlapMode: props.eventOverlapMode,
  }),
)

const intervals = computed(() =>
  getDayTimeIntervals({
    startTime: props.startTime!,
    endTime: props.endTime!,
    intervalMinutes: props.intervalMinutes!,
    labelIntervalMinutes: props.slotLabelInterval,
  }),
)

const allDayCounts = computed(() =>
  getVisibleEvents({
    maxEvents: props.maxAllDayEvents!,
    totalEvents: dayEvents.value.allDayEvents.length,
  }),
)

const visibleAllDayEvents = computed(() =>
  dayEvents.value.allDayEvents.slice(0, allDayCounts.value.visibleEventsCount),
)

const withSlotSelect = computed(() => Boolean(props.withDragSlotSelect) && !isStatic.value)

const withDragHandlers = computed(
  () =>
    !isStatic.value &&
    (Boolean(props.withEventsDragAndDrop) || Boolean(props.withExternalEventDrop)),
)

const eventResize = useEventResize({
  enabled: () => Boolean(props.withEventResize),
  mode: () => props.mode!,
  startTime: () => props.startTime!,
  endTime: () => props.endTime!,
  intervalMinutes: () => props.intervalMinutes!,
  resizeIntervalMinutes: () => props.eventResizeInterval,
  onEventResize: (data) => emit('eventResize', data),
  canResizeEvent: () => props.canResizeEvent,
  events: () => expandedEvents.value,
  preventEventOverlap: () => props.preventEventOverlap,
  canResizeEventTo: () => props.canResizeEventTo,
  onEventPlacementRejected: (data) => emit('eventPlacementRejected', data),
  withBackgroundEvents: () => Boolean(props.withInteractiveBackgroundEvents),
})

const slotDragSelect = useSlotDragSelect({
  enabled: () => withSlotSelect.value,
  onDragEnd: (startIndex, endIndex) => {
    const startSlot = intervals.value[startIndex]
    const endSlot = intervals.value[endIndex]

    if (startSlot && endSlot) {
      emit(
        'slotDragEnd',
        `${datePart.value} ${startSlot.startTime}` as DateTimeStringValue,
        `${datePart.value} ${endSlot.endTime}` as DateTimeStringValue,
      )
    }
  },
})

const dragState = provideScheduleDragState({
  dragOverTarget: () => {
    const target = slotDropTarget.dropTarget.value
    return target
      ? {
          date: target.date,
          slotIndex: target.slotIndex,
          time: intervals.value[target.slotIndex]?.startTime,
        }
      : null
  },
  isSlotDragging: () => slotDragSelect.isDragging(),
  onDragEnd: () => {
    slotDropTarget.reset()
    dropDataTransfer.value = null
    emit('eventDragEnd')
  },
})

const dropValid = computed(() => {
  const target = slotDropTarget.dropTarget.value
  const interval = target && intervals.value[target.slotIndex]
  if (!target || !interval) return true

  const start = `${target.date} ${interval.startTime}` as DateTimeStringValue
  const event = dragState.draggedEvent.value
  if (event) {
    const next = moveEventTo(event, start)
    const validation = isEventPlacementAllowed({
      event,
      start: next.newStart,
      end: next.newEnd,
      events: expandedEvents.value,
      preventEventOverlap: props.preventEventOverlap,
    })
    return (
      validation.allowed &&
      props.canDropEvent?.({ event, start: next.newStart, end: next.newEnd }) !== false
    )
  }

  return dropDataTransfer.value
    ? props.canDropExternalEvent?.({ dataTransfer: dropDataTransfer.value, start }) !== false
    : true
})

onMounted(async () => {
  if (!props.startScrollTime) {
    return
  }

  await nextTick()

  const targetIndex = intervals.value.findIndex(
    (interval) => interval.startTime >= props.startScrollTime!,
  )

  if (targetIndex < 0) {
    return
  }

  const target = timeSlotsContainer.value?.querySelector<HTMLElement>(
    `[data-time-slot-index="${targetIndex}"]`,
  )

  scrollSlotIntoView(target)
})

const clickEvent = (event: ScheduleEventData, nativeEvent: MouseEvent) =>
  emit('eventClick', event, nativeEvent)

const dragStart = (event: ScheduleEventData) => {
  dragState.startEventDrag(event)
  emit('eventDragStart', event)
}

const dragEnd = () => dragState.endEventDrag()

const emitDrop = (nativeEvent: DragEvent, target: DateTimeStringValue) => {
  nativeEvent.preventDefault()
  const event = getDropEvent(expandedEvents.value, nativeEvent.dataTransfer)

  if (event) {
    const next = moveEventTo(event, target)
    const validation = isEventPlacementAllowed({
      event,
      start: next.newStart,
      end: next.newEnd,
      events: expandedEvents.value,
      preventEventOverlap: props.preventEventOverlap,
    })
    const accepted =
      validation.allowed &&
      props.canDropEvent?.({ event, start: next.newStart, end: next.newEnd }) !== false
    if (accepted) emit('eventDrop', next)
    else
      emit('eventPlacementRejected', {
        action: 'drop',
        event,
        start: next.newStart,
        end: next.newEnd,
        conflicts: validation.conflicts,
        reason: validation.allowed ? 'rejected' : 'overlap',
      })
  } else if (nativeEvent.dataTransfer) {
    if (
      props.canDropExternalEvent?.({ dataTransfer: nativeEvent.dataTransfer, start: target }) !==
      false
    ) {
      emit('externalEventDrop', nativeEvent.dataTransfer, target)
    } else {
      emit('eventPlacementRejected', {
        action: 'external-drop',
        dataTransfer: nativeEvent.dataTransfer,
        start: target,
        conflicts: [],
        reason: 'rejected',
      })
    }
  }
}

const emitAllDayDrop = (nativeEvent: DragEvent) => {
  nativeEvent.preventDefault()
  const event = getDropEvent(expandedEvents.value, nativeEvent.dataTransfer)

  if (event) {
    const next = moveEventToAllDay(event, datePart.value)
    const validation = isEventPlacementAllowed({
      event,
      start: next.newStart,
      end: next.newEnd,
      events: expandedEvents.value,
      preventEventOverlap: props.preventEventOverlap,
    })
    const accepted =
      validation.allowed &&
      props.canDropEvent?.({ event, start: next.newStart, end: next.newEnd }) !== false
    if (accepted) emit('eventDrop', next)
    else
      emit('eventPlacementRejected', {
        action: 'drop',
        event,
        start: next.newStart,
        end: next.newEnd,
        conflicts: validation.conflicts,
        reason: validation.allowed ? 'rejected' : 'overlap',
      })
  } else if (nativeEvent.dataTransfer) {
    const target = `${datePart.value} 00:00:00` as DateTimeStringValue
    if (
      props.canDropExternalEvent?.({ dataTransfer: nativeEvent.dataTransfer, start: target }) !==
      false
    )
      emit('externalEventDrop', nativeEvent.dataTransfer, target)
    else
      emit('eventPlacementRejected', {
        action: 'external-drop',
        dataTransfer: nativeEvent.dataTransfer,
        start: target,
        conflicts: [],
        reason: 'rejected',
      })
  }
}

const clickAllDaySlot = (nativeEvent: MouseEvent) =>
  emit('allDaySlotClick', date.value, nativeEvent)

const clickTimeSlot = (slotIndex: number, nativeEvent: MouseEvent) => {
  const slot = intervals.value[slotIndex]
  const start = dayjs(`${datePart.value} ${slot.startTime}`)
  emit('timeSlotClick', {
    slotStart: start.format('YYYY-MM-DD HH:mm:ss') as DateTimeStringValue,
    slotEnd: start
      .add(props.intervalMinutes!, 'minute')
      .format('YYYY-MM-DD HH:mm:ss') as DateTimeStringValue,
    nativeEvent,
  })
}

const dropInput = () => ({
  container: timeSlotsContainer.value,
  date: datePart.value,
  intervals: intervals.value,
  intervalMinutes: props.intervalMinutes,
  dragIntervalMinutes: props.eventDragInterval,
  startTime: props.startTime,
  endTime: props.endTime,
})

const handleGridDragOver = (nativeEvent: DragEvent) => {
  dropDataTransfer.value = nativeEvent.dataTransfer
  slotDropTarget.dragOver(nativeEvent, dropInput())
}

const handleGridDragLeave = (nativeEvent: DragEvent) =>
  slotDropTarget.dragLeave(nativeEvent, timeSlotsContainer.value)

const handleGridDrop = (nativeEvent: DragEvent) => {
  const target = slotDropTarget.drop(nativeEvent, dropInput())
  dropDataTransfer.value = null

  if (target) {
    emitDrop(nativeEvent, target.target)
  }
}

const handleSlotKeydown = (nativeEvent: KeyboardEvent, index: number) => {
  const nextIndex =
    nativeEvent.key === 'ArrowDown' ? index + 1 : nativeEvent.key === 'ArrowUp' ? index - 1 : -1

  if (nextIndex < 0 || nextIndex >= intervals.value.length) {
    return
  }

  nativeEvent.preventDefault()
  timeSlotsContainer.value
    ?.querySelector<HTMLButtonElement>(`[data-time-slot-index="${nextIndex}"]`)
    ?.focus()
}

const getSlotBusinessHours = (time: string, endTime: string) =>
  getBusinessHoursState({
    time,
    endTime,
    businessHours: props.businessHours || ['09:00:00', '17:00:00'],
    highlightBusinessHours: props.highlightBusinessHours,
    dayOfWeek: dayjs(datePart.value).day() as DayOfWeek,
  })

const businessHoursStates = computed(() =>
  intervals.value.map((slot) =>
    getSlotBusinessHours(
      slot.startTime,
      addMinutesToTime(slot.startTime, clampIntervalMinutes(props.intervalMinutes!)),
    ),
  ),
)

const slotLabelGroups = computed(() =>
  getSlotLabelGroups(intervals.value).map((group) => ({
    ...group,
    label: group.isLabelStart
      ? formatDate({
          date: getSlotLabelDate(datePart.value, group.startTime),
          locale: props.locale || 'en',
          format: props.slotLabelFormat!,
        })
      : null,
    businessHours: getSlotBusinessHours(group.startTime, group.endTime),
    size: String((group.slotsCount * clampIntervalMinutes(props.intervalMinutes!)) / 60),
  })),
)

const backgroundEventStyle = (event: ScheduleEventData & { position: any }) => {
  const resizePosition = eventResize.getResizePosition(event.id)
  const top = resizePosition?.top ?? event.position.top
  const height = resizePosition?.height ?? event.position.height
  return {
    top: `${top}%`,
    bottom: `${100 - top - height}%`,
    minHeight: '1px',
  }
}

const regularEventStyle = (event: ScheduleEventData & { position: any }) => {
  const resizePosition = eventResize.getResizePosition(event.id)
  const top = resizePosition?.top ?? event.position.top
  const height = resizePosition?.height ?? event.position.height

  return {
    position: 'absolute' as const,
    top: `${top}%`,
    bottom: `${100 - top - height}%`,
    minHeight: '1px',
    width: `${event.position.width}%`,
    insetInlineStart: `${event.position.offset}%`,
    '--event-z-index': event.position.column + 3,
    '--event-z-index-raised': event.position.overlaps + 3,
  }
}

const startEventResize = (
  event: ScheduleEventData & { position: any },
  edge: 'top' | 'bottom',
  pointerEvent: PointerEvent,
) => {
  if (!timeSlotsContainer.value) {
    return
  }

  eventResize.handleResizeStart({
    event,
    edge,
    container: timeSlotsContainer.value,
    originalTop: event.position.top,
    originalHeight: event.position.height,
    eventDate: datePart.value,
    pointerEvent,
  })
}

/** A click that ends a resize gesture must not be reported as an event click. */
const clickResizableEvent = (event: ScheduleEventData, nativeEvent: MouseEvent) => {
  if (!eventResize.wasResizing()) {
    clickEvent(event, nativeEvent)
  }
}
</script>

<template>
  <Box
    v-bind="{ ...attrs, ...getStyles('dayView') }"
    :mod="[{ static: isStatic, 'slot-dragging': slotDragSelect.isDragging() }, (attrs as any).mod]"
    :data-event-interaction="eventResize.isResizing.value || undefined"
    :style="{ '--event-raise-delay': `${props.eventOverlapRaiseDelay}ms` }"
  >
    <ScheduleHeaderBase
      v-if="props.withHeader"
      view="day"
      :labels="props.labels"
      :navigation-handlers="createHeaderNavigation(date, 'day')"
      :control="{
        title: formatDate({ date, locale: props.locale || 'en', format: props.headerFormat! }),
      }"
      :previous-control-props="props.previousControlProps"
      :next-control-props="props.nextControlProps"
      :today-control-props="props.todayControlProps"
      :view-select-props="props.viewSelectProps"
      v-bind="stylesApi"
      @date-change="emit('dateChange', $event)"
      @view-change="emit('viewChange', $event)"
    />

    <ScrollArea.Autosize
      :scrollbar-size="4"
      v-bind="{ ...props.scrollAreaProps, ...getStyles('dayViewScrollArea') }"
      :viewport-props="{ ...scheduleViewportProps, ...props.scrollAreaProps?.viewportProps }"
    >
      <Box v-bind="getStyles('dayViewInner')">
        <div v-bind="getStyles('dayViewSlotLabels')">
          <Box
            v-if="props.withAllDaySlot"
            v-bind="getStyles('dayViewSlotLabel')"
            :mod="{ 'all-day': true }"
          >
            {{ getLabel('allDay', props.labels) }}
          </Box>
          <Box
            v-for="group in slotLabelGroups"
            :key="group.startTime"
            v-bind="staticStyles('dayViewSlotLabel')"
            :mod="{ 'sub-hour': !group.isHourStart, ...group.businessHours.mod }"
            :style="{ ...group.businessHours.vars, '--slot-label-size': group.size }"
          >
            {{ group.label }}
          </Box>
        </div>

        <div v-bind="getStyles('dayViewSlots')">
          <div v-if="props.withAllDaySlot" v-bind="getStyles('dayViewAllDay')">
            <ScheduleBackgroundEvent
              v-for="event in dayEvents.backgroundAllDayEvents"
              :key="event.id"
              :event="event"
              :interactive="Boolean(props.withInteractiveBackgroundEvents) && !isStatic"
              v-bind="{ ...eventRenderers, ...staticStyles('dayViewBackgroundEvent') }"
              :style="{ top: 0, height: '100%', width: '100%' }"
              @event-click="clickEvent"
            />

            <div v-bind="getStyles('dayViewAllDayEvents')">
              <ScheduleEvent
                v-for="event in visibleAllDayEvents"
                :key="event.id"
                :event="event"
                nowrap
                :mode="props.mode"
                :draggable="
                  !isStatic &&
                  props.withEventsDragAndDrop === true &&
                  (props.canDragEvent?.(event) ?? true)
                "
                v-bind="{ ...eventRenderers, ...stylesApi }"
                @event-drag-start="dragStart"
                @event-drag-end="dragEnd"
                @click="clickEvent(event, $event)"
              />

              <MoreEvents
                v-if="allDayCounts.hiddenEventsCount > 0"
                :events="dayEvents.allDayEvents"
                :more-events-count="allDayCounts.hiddenEventsCount"
                :labels="props.labels"
                :mode="props.mode"
                v-bind="{ ...eventRenderers, ...stylesApi, ...props.moreEventsProps }"
                @event-click="clickEvent"
              />
            </div>

            <UnstyledButton
              v-bind="getStyles('dayViewSlot')"
              :mod="{ 'all-day': true, static: isStatic }"
              :tabindex="isStatic ? -1 : 0"
              :aria-label="`${getLabel('timeSlot', props.labels)} ${getLabel('allDay', props.labels)}`"
              @click="isStatic ? undefined : clickAllDaySlot($event)"
              @dragover.prevent
              @drop="emitAllDayDrop"
            />
          </div>

          <div
            ref="timeSlotsContainer"
            v-bind="getStyles('dayViewTimeSlots')"
            @dragover="withDragHandlers ? handleGridDragOver($event) : undefined"
            @dragleave="withDragHandlers ? handleGridDragLeave($event) : undefined"
            @drop="withDragHandlers ? handleGridDrop($event) : undefined"
          >
            <ScheduleBackgroundEvent
              v-for="event in dayEvents.backgroundTimedEvents"
              :key="event.id"
              :event="event"
              :interactive="Boolean(props.withInteractiveBackgroundEvents) && !isStatic"
              v-bind="{ ...eventRenderers, ...staticStyles('dayViewBackgroundEvent') }"
              :style="backgroundEventStyle(event)"
              :with-resize="eventResize.isResizableEvent(event)"
              :is-resizing="eventResize.getResizePosition(event.id) !== null"
              :resize-handle-props="staticStyles('dayViewBackgroundEventResizeHandle')"
              @event-click="clickResizableEvent"
              @resize-start="
                (edge, pointerEvent) => startEventResize(event, edge as any, pointerEvent)
              "
            />

            <ScheduleEvent
              v-for="event in dayEvents.regularEvents"
              :key="event.id"
              :event="event"
              auto-size
              :mode="props.mode"
              :mod="{
                cascade: props.eventOverlapMode === 'cascade',
                invalid:
                  eventResize.getResizePosition(event.id) !== null &&
                  !eventResize.resizeValid.value,
              }"
              :style="regularEventStyle(event)"
              :draggable="
                !isStatic &&
                props.withEventsDragAndDrop === true &&
                (props.canDragEvent?.(event) ?? true)
              "
              :with-resize="eventResize.isResizableEvent(event)"
              :is-resizing="eventResize.getResizePosition(event.id) !== null"
              v-bind="{ ...eventRenderers, ...stylesApi }"
              @event-drag-start="dragStart"
              @event-drag-end="dragEnd"
              @click="clickResizableEvent(event, $event)"
              @resize-start="(edge, pointerEvent) => startEventResize(event, edge, pointerEvent)"
            />

            <CurrentTimeIndicator
              v-if="showCurrentTimeIndicator"
              start-offset="calc(var(--day-view-slot-labels-width) * -1)"
              end-offset="0rem"
              top-offset="0rem"
              time-bubble-start-offset="calc(var(--day-view-slot-labels-width) * -1 + 30px)"
              :current-time-format="props.slotLabelFormat"
              :start-time="props.startTime"
              :end-time="props.endTime"
              :interval-minutes="props.intervalMinutes"
              :with-time-bubble="props.withCurrentTimeBubble"
              :with-thumb="!props.withCurrentTimeBubble"
              :get-current-time="props.getCurrentTime"
              :locale="props.locale"
              v-bind="stylesApi"
            />

            <UnstyledButton
              v-for="(slot, index) in intervals"
              :key="slot.startTime"
              v-bind="staticStyles('dayViewSlot')"
              :data-time-slot-index="index"
              :data-drag-slot-index="withSlotSelect ? index : undefined"
              :data-drag-slot-group="withSlotSelect ? datePart : undefined"
              :style="{
                '--slot-size': String(props.intervalMinutes! / 60),
                ...businessHoursStates[index].vars,
              }"
              :mod="{
                first: index === 0,
                'hour-start': slot.isHourStart,
                static: isStatic,
                'drop-target': slotDropTarget.isTarget(datePart, index),
                invalid: slotDropTarget.isTarget(datePart, index) && !dropValid,
                'drag-selected': slotDragSelect.isSlotSelected(index, datePart),
                ...businessHoursStates[index].mod,
              }"
              :tabindex="isStatic ? -1 : index === 0 ? 0 : -1"
              :aria-label="`${getLabel('timeSlot', props.labels)} ${slot.startTime} - ${slot.endTime}`"
              @keydown="isStatic ? undefined : handleSlotKeydown($event, index)"
              @click="clickTimeSlot(index, $event)"
              @pointerdown="
                withSlotSelect
                  ? slotDragSelect.handleSlotPointerDown($event, index, datePart)
                  : undefined
              "
              @dragover.prevent
            />
          </div>
        </div>
      </Box>
    </ScrollArea.Autosize>
  </Box>
</template>
