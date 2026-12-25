<script setup lang="ts">
import { Gantt, type GanttColumn, type GanttDataset } from '@mantine-vue/gantt'

const columns: (string | GanttColumn)[] = [
  { id: 'name', width: 150 },
  {
    id: 'visit',
    header: 'Site visit',
    type: 'date',
    field: 'data.visit',
    withTime: true,
    width: 180,
  },
]

const plan: Partial<GanttDataset> = {
  tasks: [
    {
      id: 'survey',
      name: 'Survey',
      start: '2030-04-15',
      duration: 4,
      data: { visit: '2030-04-16T09:30' },
    },
    { id: 'inspection', name: 'Inspection', start: '2030-04-22', duration: 2 },
  ],
  calendars: [
    { id: 'site', name: 'Site', exceptions: [{ start: '2030-04-19', name: 'Site closed' }] },
  ],
}
</script>

<template>
  <Gantt
    locale="en-GB"
    :default-data="plan"
    :project="{ calendarId: 'site' }"
    :columns="columns"
    :editor-fields="[{ column: 'visit' }]"
    :grid-width="400"
    style="height: 420px"
  />
</template>
