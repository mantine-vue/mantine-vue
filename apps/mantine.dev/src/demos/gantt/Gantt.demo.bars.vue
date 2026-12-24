<script setup lang="ts">
import { Avatar, Badge, Group, Text } from '@mantine-vue/core'
import { formatGanttDate, Gantt } from '@mantine-vue/gantt'
import { assignments, plan, project, resources } from './data'

const getPeople = (taskId: string) =>
  assignments
    .filter((assignment) => assignment.taskId === taskId)
    .flatMap(({ resourceId }) => resources.find(({ id }) => id === resourceId) ?? [])
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    density="comfortable"
    :bar-props="
      ({ scheduled }) => (scheduled.progress === 100 ? { style: { opacity: 0.6 } } : undefined)
    "
    :columns="['name', 'progress']"
    :default-view="{ dayWidth: 34 }"
    :grid-width="300"
    style="height: 640px"
  >
    <template #barLabel="{ task, scheduled, width }">
      <Group gap="4" wrap="nowrap">
        <template v-if="width > 90">
          <Avatar
            v-for="person in getPeople(task.id)"
            :key="person.id"
            :name="person.name"
            color="initials"
            size="20"
          />
        </template>
        <span>{{ task.name }}</span>
        <Text v-if="width > 220" span inherit>{{ Math.round(scheduled.progress) }}%</Text>
      </Group>
    </template>
    <template #tooltip="{ task, scheduled }">
      <Text fw="600" size="sm">{{ task.name }}</Text>
      <Text size="xs">
        Starts {{ formatGanttDate(scheduled.start) }}
        <template v-if="scheduled.critical"> and is critical</template>
      </Text>
    </template>
    <template #cell-progress="{ value }">
      <Badge :color="value === 100 ? 'green' : 'gray'" variant="light">
        {{ Math.round(Number(value)) }}%
      </Badge>
    </template>
  </Gantt>
</template>
