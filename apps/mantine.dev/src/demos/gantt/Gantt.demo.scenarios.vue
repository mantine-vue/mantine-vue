<script setup lang="ts">
import { computed } from 'vue'
import { Button, Group, Table } from '@mantine-vue/core'
import { formatGanttDate, Gantt, useGantt } from '@mantine-vue/gantt'
import { plan, project } from './data'

const gantt = useGantt({ defaultData: plan, project })

async function tryFasterDesign() {
  gantt.createScenario('Second designer')
  await gantt.updateTask('visuals', { duration: 3 })
}

const versions = computed(() =>
  [{ id: null, name: 'Plan' }, ...gantt.scenarios.value].map(({ id, name }) => {
    const { end, criticalCount, conflictCount } = gantt.getMetrics(id)

    return { id, name, end: end ? formatGanttDate(end) : '–', criticalCount, conflictCount }
  }),
)
</script>

<template>
  <Group mb="md">
    <Button :disabled="gantt.scenarios.value.length > 0" @click="tryFasterDesign">
      What if a second designer helps?
    </Button>
  </Group>
  <Table mb="md">
    <Table.Thead>
      <Table.Tr>
        <Table.Th>Version</Table.Th>
        <Table.Th>End</Table.Th>
        <Table.Th>Critical tasks</Table.Th>
        <Table.Th>Conflicts</Table.Th>
      </Table.Tr>
    </Table.Thead>
    <Table.Tbody>
      <Table.Tr v-for="version in versions" :key="version.id ?? 'plan'">
        <Table.Td>{{ version.name }}</Table.Td>
        <Table.Td>{{ version.end }}</Table.Td>
        <Table.Td>{{ version.criticalCount }}</Table.Td>
        <Table.Td>{{ version.conflictCount }}</Table.Td>
      </Table.Tr>
    </Table.Tbody>
  </Table>
  <Gantt :controller="gantt" :grid-width="300" style="height: 600px" />
</template>
