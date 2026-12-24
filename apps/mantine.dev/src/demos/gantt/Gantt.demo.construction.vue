<script setup lang="ts">
import {
  Gantt,
  type GanttAssignment,
  type GanttCalendar,
  type GanttColumn,
  type GanttDependency,
  type GanttProject,
  type GanttResource,
  type GanttRule,
  type GanttTask,
} from '@mantine-vue/gantt'

interface Work {
  trade: string
}

const project: Partial<GanttProject> = {
  name: 'Office building',
  start: '2030-03-04',
  end: '2030-07-31',
  calendarId: 'site',
  statusDate: '2030-04-12',
  budget: 900000,
}

const calendars: GanttCalendar[] = [
  {
    id: 'site',
    name: 'Construction site',
    week: Object.fromEntries(
      [1, 2, 3, 4, 5].map((weekday) => [weekday, ['07:00-12:00', '13:00-16:00']]),
    ),
    exceptions: [
      { name: 'Easter', start: '2030-04-19', end: '2030-04-22' },
      { name: 'Labour Day', start: '2030-05-01', yearly: true },
      { name: 'Ascension Day', start: '2030-05-30' },
    ],
  },
]

const tasks: GanttTask<Work>[] = [
  { id: 'ground', name: 'Groundwork' },
  {
    id: 'pit',
    parentId: 'ground',
    name: 'Excavation',
    duration: 10,
    progress: 100,
    data: { trade: 'Civil works' },
  },
  {
    id: 'slab',
    parentId: 'ground',
    name: 'Foundation slab',
    duration: 6,
    progress: 100,
    data: { trade: 'Concrete' },
  },
  { id: 'frame', name: 'Structure' },
  {
    id: 'floors',
    parentId: 'frame',
    name: 'Floors and walls',
    duration: 20,
    progress: 25,
    data: { trade: 'Concrete' },
    indicators: [
      { id: 'i1', date: '2030-04-10', label: 'Inspection by the engineer', color: 'grape' },
    ],
  },
  {
    id: 'roof',
    parentId: 'frame',
    name: 'Roof',
    duration: 8,
    data: { trade: 'Roofing' },
    deadline: '2030-05-24',
  },
  { id: 'tight', parentId: 'frame', name: 'Weathertight', type: 'milestone' },
  { id: 'finish', name: 'Finishing' },
  {
    id: 'electric',
    parentId: 'finish',
    name: 'Electrical',
    duration: 15,
    data: { trade: 'Electrical' },
  },
  {
    id: 'plumbing',
    parentId: 'finish',
    name: 'Plumbing',
    duration: 12,
    data: { trade: 'Plumbing' },
  },
  {
    id: 'interior',
    parentId: 'finish',
    name: 'Interior works',
    duration: 18,
    data: { trade: 'Interior' },
  },
  { id: 'handover', name: 'Handover', type: 'milestone', deadline: '2030-07-26' },
]

const dependencies: GanttDependency[] = [
  { id: '1', from: 'pit', to: 'slab' },
  // One week until the concrete is strong enough, also on weekends.
  { id: '2', from: 'slab', to: 'floors', lag: 7, lagElapsed: true },
  { id: '3', from: 'floors', to: 'roof', lag: -3 },
  { id: '4', from: 'roof', to: 'tight' },
  { id: '5', from: 'tight', to: 'electric' },
  { id: '6', from: 'electric', to: 'plumbing', type: 'SS', lag: 2 },
  { id: '7', from: 'electric', to: 'interior', type: 'FS', lag: -5 },
  { id: '8', from: 'plumbing', to: 'interior', lag: -4 },
  { id: '9', from: 'interior', to: 'handover' },
]

const resources: GanttResource[] = [
  { id: 'crew', name: 'Concrete crew', rate: 420, color: 'blue' },
  { id: 'digger', name: 'Excavator', rate: 180, color: 'yellow' },
  { id: 'concrete', name: 'Concrete C30/37', type: 'material', unit: 'm³', rate: 145 },
  { id: 'permits', name: 'Permits', type: 'cost' },
]

const assignments: GanttAssignment[] = [
  { id: '1', taskId: 'pit', resourceId: 'digger' },
  { id: '2', taskId: 'pit', resourceId: 'permits', cost: 12000 },
  { id: '3', taskId: 'slab', resourceId: 'crew' },
  { id: '4', taskId: 'slab', resourceId: 'concrete', quantity: 380 },
  { id: '5', taskId: 'floors', resourceId: 'crew' },
  { id: '6', taskId: 'floors', resourceId: 'concrete', quantity: 900 },
]

const trades = ['Civil works', 'Concrete', 'Roofing', 'Electrical', 'Plumbing', 'Interior']

const columns: (string | GanttColumn<Work>)[] = [
  'wbs',
  'name',
  {
    id: 'trade',
    header: 'Trade',
    field: 'data.trade',
    type: 'select',
    options: trades.map((trade) => ({ value: trade, label: trade })),
    groupable: true,
  },
  'duration',
  'end',
  'cost',
]

const rules: GanttRule<Work>[] = [
  {
    id: 'winter',
    validate: ({ schedule }) =>
      (schedule.tasks.get('tight')?.end ?? 0) < Date.UTC(2030, 5, 15) ||
      'The building has to be weathertight before June 15.',
  },
]
</script>

<template>
  <Gantt
    :default-data="{ tasks, dependencies, resources, assignments, calendars }"
    :project="project"
    :columns="columns"
    :rules="rules"
    :time-ranges="[
      { id: 'noise', start: '2030-05-06', end: '2030-05-17', label: 'No noise', color: 'red' },
    ]"
    :default-view="{ features: { critical: true, progressLine: true }, dayWidth: 9 }"
    currency="EUR"
    :grid-width="360"
    style="height: 620px"
  />
</template>
