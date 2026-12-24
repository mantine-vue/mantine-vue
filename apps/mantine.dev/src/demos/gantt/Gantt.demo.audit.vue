<script setup lang="ts">
import { Code, ScrollArea, Text, Timeline } from '@mantine-vue/core'
import { Gantt, useGantt } from '@mantine-vue/gantt'
import { plan, project } from './data'

const gantt = useGantt({
  defaultData: plan,
  project,
  currentUser: { id: 'ada', name: 'Ada Novak' },
})
</script>

<template>
  <Gantt :controller="gantt" :grid-width="300" style="height: 460px" />
  <ScrollArea h="180" mt="md">
    <Text v-if="gantt.activity.value.length === 0" c="dimmed" size="sm">
      Change the plan to see what is recorded.
    </Text>
    <Timeline bullet-size="12">
      <Timeline.Item
        v-for="record in gantt.activity.value"
        :key="record.id"
        :title="`${record.entityName || record.collection}: ${record.action}`"
      >
        <Text size="sm">{{ record.user?.name }} ({{ record.source }})</Text>
        <Code block>{{ record.before }} → {{ record.after }}</Code>
      </Timeline.Item>
    </Timeline>
  </ScrollArea>
</template>
