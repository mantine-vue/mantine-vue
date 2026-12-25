<script setup lang="ts">
import { computed, ref } from 'vue'
import { Badge, SegmentedControl } from '@mantine-vue/core'
import {
  createGanttRolePermissions,
  Gantt,
  type GanttAssignment,
  type GanttCalendar,
  type GanttColumn,
  type GanttDependency,
  type GanttResource,
  type GanttRule,
  type GanttTask,
  type GanttUser,
} from '@mantine-vue/gantt'

interface Operation {
  order: string
  quantity?: number
  status: 'planned' | 'released' | 'done'
}

const calendars: GanttCalendar[] = [
  {
    id: 'plant',
    name: 'Two shifts',
    hoursPerDay: 16,
    week: Object.fromEntries([1, 2, 3, 4, 5].map((weekday) => [weekday, ['06:00-22:00']])),
  },
]

const resources: GanttResource[] = [
  { id: 'laser', name: 'Laser cutter', color: 'red', calendarId: 'plant', rate: 140 },
  { id: 'press', name: 'Press brake', color: 'blue', calendarId: 'plant', rate: 95 },
  { id: 'paint', name: 'Paint line', color: 'teal', calendarId: 'plant', rate: 110 },
]

const orders = [
  { order: 'PO-4711', name: 'Housing A', quantity: 400, hours: [6, 9, 8], due: '2030-04-03' },
  { order: 'PO-4712', name: 'Housing B', quantity: 250, hours: [8, 6, 5], due: '2030-04-03' },
  { order: 'PO-4713', name: 'Front panel', quantity: 900, hours: [5, 7, 10], due: '2030-04-04' },
]

const steps = [
  { name: 'Cut', resourceId: 'laser' },
  { name: 'Bend', resourceId: 'press' },
  { name: 'Paint', resourceId: 'paint' },
]

const tasks: GanttTask<Operation>[] = []
const dependencies: GanttDependency[] = []
const assignments: GanttAssignment[] = []

orders.forEach(({ order, name, quantity, hours, due }, orderIndex) => {
  tasks.push({
    id: order,
    name: `${order} ${name}`,
    deadline: due,
    data: { order, quantity, status: orderIndex === 0 ? 'released' : 'planned' },
  })

  steps.forEach((step, index) => {
    const id = `${order}-${index}`

    tasks.push({
      id,
      parentId: order,
      name: step.name,
      duration: hours[index],
      durationUnit: 'hour',
      calendarId: 'plant',
      priority: 700 - orderIndex * 100,
      data: { order, status: orderIndex === 0 && index === 0 ? 'done' : 'planned' },
      progress: orderIndex === 0 && index === 0 ? 100 : 0,
    })
    assignments.push({ id, taskId: id, resourceId: step.resourceId })

    if (index > 0) {
      dependencies.push({ id, from: `${order}-${index - 1}`, to: id })
    }
  })
})

const COLORS = { planned: 'gray', released: 'blue', done: 'green' }

const columns: (string | GanttColumn<Operation>)[] = [
  'name',
  { id: 'quantity', header: 'Quantity', field: 'data.quantity', type: 'number', width: 90 },
  {
    id: 'status',
    header: 'Status',
    field: 'data.status',
    type: 'select',
    width: 110,
    options: [
      { value: 'planned', label: 'Planned' },
      { value: 'released', label: 'Released' },
      { value: 'done', label: 'Done' },
    ],
  },
  'resources',
]

const rules: GanttRule<Operation>[] = [
  {
    id: 'released',
    on: ['task:delete'],
    validate: ({ operation, before }) =>
      operation.type !== 'task:delete' ||
      before.tasks.every(
        ({ id, data }) => !operation.ids.includes(id) || data?.status === 'planned',
      ) ||
      'Only planned operations can be deleted.',
  },
]

const permissions = createGanttRolePermissions({
  planner: '*',
  operator: ['task:update'],
})
const role = ref('planner')
const user = computed<GanttUser>(() => ({ id: 'me', name: 'Me', roles: [role.value] }))
</script>

<template>
  <div role="group" aria-label="Role" style="margin-bottom: var(--mantine-spacing-md)">
    <SegmentedControl
      v-model="role"
      :data="[
        { value: 'planner', label: 'Production planner' },
        { value: 'operator', label: 'Machine operator' },
      ]"
    />
  </div>
  <Gantt
    :default-data="{ tasks, dependencies, resources, assignments, calendars }"
    :project="{ name: 'Plant 1', start: '2030-04-01T06:00', calendarId: 'plant' }"
    :columns="columns"
    :rules="rules"
    :permissions="permissions"
    :current-user="user"
    :default-view="{ panel: 'utilization', dayWidth: 190 }"
    :panel-height="170"
    currency="EUR"
    :grid-width="360"
    style="height: 700px"
  >
    <template #cell-status="{ task, text }">
      <Badge v-if="task.data" :color="COLORS[task.data.status]" variant="light">{{ text }}</Badge>
    </template>
  </Gantt>
</template>
