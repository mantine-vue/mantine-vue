<script setup lang="ts">
import { Gantt, type GanttColumn, type GanttTask } from '@mantine-vue/gantt'

interface Contract {
  customer: string
  value: number
  risk: 'low' | 'high'
}

const columns: (string | GanttColumn<Contract>)[] = [
  { id: 'name', pinned: true, width: 180 },
  {
    id: 'customer',
    header: 'Customer',
    group: 'Contract',
    field: 'data.customer',
    groupable: true,
  },
  {
    id: 'value',
    header: 'Value',
    group: 'Contract',
    field: 'data.value',
    type: 'currency',
    aggregate: 'sum',
    validate: (value) => Number(value) < 0 && 'The value cannot be negative',
  },
  {
    id: 'risk',
    header: 'Risk',
    field: 'data.risk',
    type: 'select',
    options: [
      { value: 'low', label: 'Low', color: 'green' },
      { value: 'high', label: 'High', color: 'red' },
    ],
  },
  {
    id: 'perDay',
    header: 'Value per day',
    type: 'currency',
    getValue: (task, { getScheduled }) => {
      const days = getScheduled(task.id).duration / (8 * 60 * 60 * 1000)

      return task.data && days > 0 ? task.data.value / days : null
    },
  },
  'end',
]

const tasks: GanttTask<Contract>[] = [
  { id: 'north', name: 'Region north' },
  {
    id: '1',
    parentId: 'north',
    name: 'Substation',
    start: '2030-04-01',
    duration: 6,
    data: { customer: 'Nordic Power', value: 48000, risk: 'high' },
  },
  {
    id: '2',
    parentId: 'north',
    name: 'Cable route',
    start: '2030-04-04',
    duration: 4,
    data: { customer: 'Nordic Power', value: 21000, risk: 'low' },
  },
  { id: 'south', name: 'Region south' },
  {
    id: '3',
    parentId: 'south',
    name: 'Solar park',
    start: '2030-04-02',
    duration: 8,
    data: { customer: 'Sun Valley', value: 96000, risk: 'low' },
  },
]
</script>

<template>
  <Gantt
    :default-data="{ tasks }"
    :columns="columns"
    currency="EUR"
    :grid-width="560"
    style="height: 380px"
  />
</template>
