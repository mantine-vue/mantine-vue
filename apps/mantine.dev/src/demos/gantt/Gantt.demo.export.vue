<script setup lang="ts">
import { Button, Group } from '@mantine-vue/core'
import { downloadGanttFile, exportGantt, Gantt, useGantt } from '@mantine-vue/gantt'
import { plan, project } from './data'

const gantt = useGantt({ defaultData: plan, project })

async function downloadReport() {
  const file = await exportGantt(gantt, 'pdf', {
    name: 'Weekly report',
    columns: ['wbs', 'name', 'start', 'end', 'progress'],
    paper: 'a4',
  })

  downloadGanttFile(file)
}
</script>

<template>
  <Group mb="md">
    <Button @click="downloadReport">Download the weekly report</Button>
  </Group>
  <Gantt
    :controller="gantt"
    :export-formats="['pdf', 'xlsx', 'xml']"
    :grid-width="320"
    style="height: 560px"
  />
</template>
