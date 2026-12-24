<script setup lang="ts">
import {
  calculateSchedule,
  completeDataset,
  createBaseline,
  createGanttMemoryAdapter,
  Gantt,
  type GanttColumn,
  type GanttDependency,
  type GanttTask,
  type GanttTaskTypeOption,
} from '@mantine-vue/gantt'

interface Issue {
  key: string
  points?: number
}

const project = { name: 'Release 5.0', start: '2030-04-01', statusDate: '2030-04-16' }

const taskTypes: GanttTaskTypeOption[] = [
  { id: 'feature', label: 'Feature', color: 'blue' },
  { id: 'bug', label: 'Bug', color: 'red' },
  { id: 'release', label: 'Release', color: 'green', base: 'milestone' },
]

const planned: GanttTask<Issue>[] = [
  { id: 'billing', name: 'Billing', data: { key: 'BIL-1' } },
  {
    id: 'invoices',
    parentId: 'billing',
    name: 'Invoice PDF',
    type: 'feature',
    duration: 5,
    data: { key: 'BIL-12', points: 5 },
  },
  {
    id: 'tax',
    parentId: 'billing',
    name: 'Tax rounding',
    type: 'bug',
    duration: 2,
    data: { key: 'BIL-15', points: 2 },
  },
  {
    id: 'refunds',
    parentId: 'billing',
    name: 'Refunds',
    type: 'feature',
    duration: 6,
    data: { key: 'BIL-18', points: 8 },
  },
  { id: 'account', name: 'Accounts', data: { key: 'ACC-1' } },
  {
    id: 'sso',
    parentId: 'account',
    name: 'Single sign-on',
    type: 'feature',
    duration: 9,
    data: { key: 'ACC-7', points: 13 },
  },
  {
    id: 'audit',
    parentId: 'account',
    name: 'Audit log',
    type: 'feature',
    duration: 5,
    data: { key: 'ACC-9', points: 5 },
  },
  {
    id: 'triage',
    name: 'Bug triage',
    start: '2030-04-02T10:00',
    duration: 1,
    durationUnit: 'hour',
    recurrence: { frequency: 'weekly', weekdays: [2], until: '2030-05-07' },
  },
  { id: 'freeze', name: 'Code freeze', type: 'milestone' },
  { id: 'regression', name: 'Regression tests', duration: 4 },
  { id: 'release', name: 'Release 5.0', type: 'release', deadline: '2030-05-03' },
]

const dependencies: GanttDependency[] = [
  { id: '1', from: 'invoices', to: 'tax' },
  { id: '2', from: 'tax', to: 'refunds' },
  { id: '3', from: 'sso', to: 'audit' },
  { id: '4', from: 'refunds', to: 'freeze' },
  { id: '5', from: 'audit', to: 'freeze' },
  { id: '6', from: 'freeze', to: 'regression' },
  { id: '7', from: 'regression', to: 'release' },
]

const baseline = createBaseline(
  calculateSchedule(completeDataset({ tasks: planned, dependencies }), { project }),
  { id: 'commitment', name: 'Commitment' },
)

const reported: Record<string, Partial<GanttTask<Issue>>> = {
  invoices: { progress: 100 },
  tax: { progress: 100, duration: 3 },
  refunds: { progress: 20 },
  sso: { progress: 60, duration: 12 },
}

const adapter = createGanttMemoryAdapter<Issue>({
  data: {
    tasks: planned.map((task) => ({ ...task, ...reported[task.id] })),
    dependencies,
    baselines: [baseline],
  },
  latency: 300,
})

const columns: (string | GanttColumn<Issue>)[] = [
  { id: 'key', header: 'Key', field: 'data.key', width: 80, editable: false },
  'name',
  {
    id: 'points',
    header: 'Points',
    field: 'data.points',
    type: 'number',
    width: 80,
    aggregate: 'sum',
  },
  'progress',
  'endVariance',
]
</script>

<template>
  <Gantt
    :adapter="adapter"
    :project="project"
    :task-types="taskTypes"
    :columns="columns"
    :default-view="{
      baselineId: 'commitment',
      features: { progressLine: true, critical: true },
      dayWidth: 22,
    }"
    density="comfortable"
    :grid-width="380"
    style="height: 660px"
  />
</template>
