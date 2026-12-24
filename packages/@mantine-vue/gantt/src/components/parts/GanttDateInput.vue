<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Popover, TextInput } from '@mantine-vue/core'
import { Calendar, SpinInput } from '@mantine-vue/dates'
import { scopeTab } from '@mantine-vue/hooks'
import type { WorkCalendar } from '../../core/calendar'
import { DAY, formatDay as toDay, isDate, parseDate } from '../../core/date'
import { formatTime } from '../../core/format'
import { useGanttContext } from '../../Gantt.context'
import type { GanttDate } from '../../types'
import GanttActionIcon from './GanttActionIcon.vue'

defineOptions({ name: 'GanttDateInput', inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue: string
    withTime?: boolean
    calendar: WorkCalendar
    typed?: string
    inCell?: boolean
    cellError?: string | null

    /** Turned off inside of another popover, which would close otherwise. */
    withinPortal?: boolean
  }>(),
  { typed: undefined, cellError: null, withinPortal: true },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  invalid: [text: string]
  pick: []
  leave: []
}>()

const { controller, config, labels, getStyles } = useGanttContext()

const format = computed(() => controller.columnContext.value.format)
const toText = (value: string) => format.value.dateText.write(value, props.withTime)

// An invalid draft must not replace the year and time used to complete the next edit.
const reference = ref<string | null>(null)

watch(
  () => props.modelValue,
  (value) => {
    if (!value || isDate(value)) {
      reference.value = value || null
    }
  },
  { immediate: true },
)

const readText = (value: string) =>
  format.value.dateText.read(
    value,
    props.withTime,
    reference.value ?? toDay(controller.now.value ?? Date.now()),
  )

const text = ref(props.typed ?? toText(props.modelValue))
const isEdited = ref(props.typed !== undefined)
const opened = ref(props.inCell)

const date = computed<GanttDate | null>(() =>
  isEdited.value ? readText(text.value) : isDate(props.modelValue) ? props.modelValue : null,
)
const day = computed(() => date.value?.slice(0, 10) ?? null)
const time = computed(() => date.value?.slice(11, 16) ?? '')

const month = ref<string | undefined>(day.value ?? undefined)

const input = ref<{ $el: HTMLElement } | null>(null)
const dropdown = ref<HTMLElement | null>(null)
const calendarRef = ref<{ focusTabControl: () => void } | null>(null)
let isCalendarNext = false

const focusInput = () =>
  input.value?.$el.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
const isInDropdown = (node: EventTarget | null) =>
  node instanceof Node && !!dropdown.value?.contains(node)

watch([() => props.modelValue, format], () => {
  if (!isEdited.value) {
    text.value = toText(props.modelValue)
  }
})

watch(day, (value) => {
  if (value) {
    month.value = value
  }
})

// Another month replaces the button that had the focus.
watch(month, async () => {
  const button = isInDropdown(document.activeElement)
    ? document.activeElement!.closest<HTMLElement>('button[data-direction]')
    : null

  if (button) {
    await nextTick()
    dropdown.value
      ?.querySelector<HTMLElement>(`button[data-direction="${button.dataset.direction}"]`)
      ?.focus({ preventScroll: true })
  }
})

function focusCalendar() {
  if (isCalendarNext && calendarRef.value) {
    isCalendarNext = false
    calendarRef.value.focusTabControl()
  }
}

watch(calendarRef, focusCalendar)
watch(
  () => props.cellError,
  (error) => {
    if (error) opened.value = true
  },
)

function setValue(value: string) {
  isEdited.value = false
  text.value = toText(value)
  emit('update:modelValue', value)
}

function commitText() {
  if (!isEdited.value) {
    return
  }

  const value = text.value.trim() === '' ? '' : readText(text.value)

  if (value !== null) {
    setValue(value)
    return
  }

  isEdited.value = false
  emit('invalid', text.value)
  void nextTick(() => {
    if (!isEdited.value) {
      text.value = toText(props.modelValue)
    }
  })
}

function close() {
  if (isInDropdown(document.activeElement)) {
    focusInput()
  }

  isCalendarNext = false
  opened.value = false
}

function onInput(value: string) {
  text.value = value
  isEdited.value = true
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing) {
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()

    isCalendarNext = true
    opened.value = true
    void nextTick(focusCalendar)
  } else if (event.key === 'Enter' || event.key === 'Tab') {
    commitText()

    if (event.key === 'Enter' && opened.value && !props.inCell) {
      event.preventDefault()
      close()
    }
  } else if (event.key === 'Escape' && opened.value && !props.inCell) {
    event.preventDefault()
    event.stopPropagation()
    close()
  }
}

function onBlur(event: FocusEvent) {
  commitText()

  if (!isInDropdown(event.relatedTarget)) {
    opened.value = false
  }
}

function onDropdownFocusout({ relatedTarget }: FocusEvent) {
  if (
    relatedTarget instanceof Node &&
    !isInDropdown(relatedTarget) &&
    !input.value?.$el.contains(relatedTarget)
  ) {
    opened.value = false
    emit('leave')
  }
}

function selectDay(value: string) {
  setValue(props.withTime ? `${value}T${time.value || '00:00'}` : value)

  if (!props.withTime) {
    close()
    emit('pick')
  }
}

const hours = ref<number | null>(null)
const minutes = ref<number | null>(null)
const hoursRef = ref<{ $el: HTMLElement } | null>(null)
const minutesRef = ref<{ $el: HTMLElement } | null>(null)

watch(
  time,
  (value) => {
    hours.value = value ? Number(value.slice(0, 2)) : null
    minutes.value = value ? Number(value.slice(3)) : null
  },
  { immediate: true },
)

function setTime(hour: number | null, minute: number | null) {
  hours.value = hour
  minutes.value = minute

  if (hour !== null && minute !== null && day.value) {
    const [first, second] = [hour, minute].map((value) => String(value).padStart(2, '0'))

    setValue(`${day.value}T${first}:${second}`)
  }
}

function confirmTime() {
  close()
  emit('pick')
}

const formatDay = (value: string, options: Intl.DateTimeFormatOptions) =>
  formatTime(parseDate(value)!, format.value.locale, { calendar: 'gregory', ...options })

const names = {
  month: (value: string) => formatDay(value, { month: 'long', year: 'numeric' }),
  shortMonth: (value: string) => formatDay(value, { month: 'short' }),
  weekday: (value: string) => formatDay(value, { weekday: 'short' }),
}

const getDayInfo = (value: string) => {
  const index = parseDate(value)! / DAY
  const isFree = props.calendar.getDay(index).length === 0

  return {
    isFree,
    note:
      props.calendar.getExceptionName(index) ??
      (isFree ? labels.value.features.nonWorkingTime : null),
  }
}

const getDayProps = (value: string) => {
  const { isFree, note } = getDayInfo(value)

  return { 'data-free': isFree || undefined, title: note ?? undefined }
}

const getDayLabel = (value: string) =>
  [
    formatDay(value, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    getDayInfo(value).note,
  ]
    .filter(Boolean)
    .join(', ')

// Ask coarse-pointer devices to leave room for the calendar.
const inputMode =
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
    ? 'none'
    : undefined
</script>

<template>
  <Popover
    :opened="opened"
    position="bottom-start"
    shadow="md"
    :offset="4"
    :within-portal="props.withinPortal"
    @update:opened="close"
  >
    <Popover.Target>
      <TextInput
        ref="input"
        v-bind="$attrs"
        role="combobox"
        aria-autocomplete="none"
        autocomplete="off"
        :inputmode="inputMode"
        :data-mantine-escape-popover="(opened && !props.inCell) || undefined"
        :model-value="text"
        right-section-pointer-events="none"
        @update:model-value="onInput"
        @click="opened = true"
        @keydown="onKeydown"
        @blur="onBlur"
      >
        <template #rightSection><GanttActionIcon icon="calendar" :size="14" /></template>
      </TextInput>
    </Popover.Target>
    <Popover.Dropdown
      v-bind="getStyles('datePicker')"
      @mousedown.prevent
      @focusout="onDropdownFocusout"
    >
      <div ref="dropdown" @keydown.tab="dropdown && scopeTab(dropdown, $event)">
        <div v-if="props.cellError" data-date-error>{{ props.cellError }}</div>
        <Calendar
          ref="calendarRef"
          v-model:date="month"
          :value="day"
          :first-day-of-week="config.firstWeekday"
          :weekend-days="[]"
          highlight-today
          :month-label-format="names.month"
          :months-list-format="names.shortMonth"
          :weekday-format="names.weekday"
          :get-day-props="getDayProps"
          :get-day-aria-label="getDayLabel"
          @day-click="selectDay"
        />
        <div
          v-if="props.withTime"
          v-bind="getStyles('datePickerTime')"
          dir="ltr"
          @keydown.enter.prevent="confirmTime"
        >
          <SpinInput
            ref="hoursRef"
            :aria-label="labels.units.hour"
            :model-value="hours"
            :min="0"
            :max="23"
            :disabled="!day"
            separator=":"
            @update:model-value="setTime($event, minutes)"
            @next-input="minutesRef?.$el.focus()"
          />
          <span>:</span>
          <SpinInput
            ref="minutesRef"
            :aria-label="labels.units.minute"
            :model-value="minutes"
            :min="0"
            :max="59"
            :disabled="!day"
            @update:model-value="setTime(hours, $event)"
            @previous-input="hoursRef?.$el.focus()"
          />
        </div>
      </div>
    </Popover.Dropdown>
  </Popover>
</template>
