<script setup lang="ts">
import { Gantt, type GanttCalendar, type GanttTask } from '@mantine-vue/gantt'

const day = ['08:00-12:00', '13:00-17:00']

const calendars: GanttCalendar[] = [
  {
    id: 'office',
    name: 'Office',
    week: { 1: day, 2: day, 3: day, 4: day, 5: day },
    exceptions: [
      { name: 'Easter', start: '2030-04-19', end: '2030-04-22' },
      { name: 'Labour Day', start: '2030-05-01', yearly: true },
    ],
  },
  {
    id: 'shifts',
    name: 'Two shifts, six days',
    hoursPerDay: 16,
    week: Object.fromEntries([1, 2, 3, 4, 5, 6].map((weekday) => [weekday, ['06:00-22:00']])),
  },
  // Takes the week of the office and adds a holiday of its own.
  {
    id: 'berlin',
    name: 'Office in Berlin',
    parentId: 'office',
    exceptions: [{ name: 'Moving day', start: '2030-04-16' }],
  },
]

const tasks: GanttTask[] = [
  { id: 'a', name: 'Office', start: '2030-04-15', duration: 6 },
  { id: 'b', name: 'Two shifts', start: '2030-04-15', duration: 6, calendarId: 'shifts' },
  { id: 'c', name: 'Berlin', start: '2030-04-15', duration: 6, calendarId: 'berlin' },
]
</script>

<template>
  <Gantt
    :default-data="{ tasks, calendars }"
    :project="{ start: '2030-04-15', calendarId: 'office' }"
    :columns="['name', 'calendar', 'end']"
    :default-view="{ dayWidth: 44 }"
    :grid-width="380"
    style="height: 260px"
  />
</template>
