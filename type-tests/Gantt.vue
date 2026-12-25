<script setup lang="ts">
import { ref } from 'vue'
import { Gantt, type GanttColumn, type GanttDependency, type GanttTask } from '@mantine-vue/gantt'

interface Order {
  customer: string
  amount: number
}

const tasks = ref<GanttTask<Order>[]>([])
const dependencies = ref<GanttDependency[]>([])
const total = ref(0)
const fullscreen = ref(false)

const columns: (string | GanttColumn<Order>)[] = [
  'name',
  { id: 'amount', getValue: (task) => task.data?.amount.toFixed(2) },
]

const onOpen = (task: GanttTask<Order>) => {
  total.value = task.data?.amount ?? 0
}
</script>

<template>
  <Gantt
    aria-label="Orders"
    dir="rtl"
    lang="ar"
    v-model:tasks="tasks"
    v-model:dependencies="dependencies"
    v-model:fullscreen="fullscreen"
    :columns="columns"
    radius="md"
    @task-open="onOpen"
  >
    <template #barLabel="{ task, scheduled }">
      {{ task.data?.customer.toUpperCase() }} {{ scheduled.progress.toFixed() }}
    </template>
    <template #cell-amount="{ text, controller }">
      {{ text }} {{ controller.schedule.value.tasks.size }}
    </template>
    <template #timeline="{ axis }">{{ axis.toX(0) }}</template>
  </Gantt>

  <!-- @vue-expect-error not a density the chart knows -->
  <Gantt :tasks="tasks" density="huge" />

  <Gantt :default-data="{ tasks }">
    <Gantt.Toolbar />
    <Gantt.Chart />
  </Gantt>
</template>
