<script setup lang="ts">
import { ref } from 'vue'
import {
  ResourcesWeekView,
  type EventDropData,
  type ScheduleEventData,
  type ScheduleResourceData,
  type ScheduleResourceGroup,
} from '@mantine-vue/schedule'

const resources: ScheduleResourceData[] = [
  { id: 'tokyo', label: 'Tokyo' },
  { id: 'paris', label: 'Paris' },
  { id: 'london', label: 'London' },
]

const groups: ScheduleResourceGroup[] = [
  { label: 'Floor 1', resourceIds: ['tokyo', 'paris'] },
  { label: 'Floor 2', resourceIds: ['london'] },
]

const date = ref('2026-10-28')
const events = ref<ScheduleEventData[]>([
  {
    id: 'workshop',
    title: 'Design workshop',
    resourceId: 'tokyo',
    start: '2026-10-27 09:00:00',
    end: '2026-10-29 17:00:00',
    color: 'blue',
  },
  {
    id: 'planning',
    title: 'Planning',
    resourceId: 'paris',
    start: '2026-10-28 09:00:00',
    end: '2026-10-28 10:00:00',
    color: 'teal',
  },
  {
    id: 'interview',
    title: 'Interview',
    resourceId: 'paris',
    start: '2026-10-28 11:00:00',
    end: '2026-10-28 11:30:00',
    color: 'grape',
  },
  {
    id: 'review',
    title: 'Review',
    resourceId: 'paris',
    start: '2026-10-28 15:00:00',
    end: '2026-10-28 16:00:00',
    color: 'orange',
  },
  {
    id: 'conference',
    title: 'Conference',
    resourceId: 'london',
    start: '2026-10-30 09:00:00',
    end: '2026-11-02 17:00:00',
    color: 'violet',
  },
])

function updateEvent(data: EventDropData & { resourceId?: string | number }) {
  events.value = events.value.map((event) =>
    event.id === data.eventId
      ? {
          ...event,
          start: data.newStart,
          end: data.newEnd,
          resourceId: data.resourceId ?? event.resourceId,
        }
      : event,
  )
}
</script>

<template>
  <ResourcesWeekView
    layout="days"
    :date="date"
    :resources="resources"
    :groups="groups"
    :events="events"
    :day-width="80"
    :row-height="80"
    with-events-drag-and-drop
    with-event-resize
    @date-change="(value) => (date = value)"
    @event-drop="updateEvent"
    @event-resize="updateEvent"
  />
</template>
