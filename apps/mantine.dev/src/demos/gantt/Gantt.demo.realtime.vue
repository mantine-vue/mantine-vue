<script setup lang="ts">
import { Button, Group } from '@mantine-vue/core'
import { createGanttMemoryAdapter, Gantt } from '@mantine-vue/gantt'
import { plan, project } from './data'

const adapter = createGanttMemoryAdapter({ data: plan })
const cleo = { id: 'cleo', name: 'Cleo Martin', color: 'teal' }

// `emit` stands in for the messages of a WebSocket or an event stream.
function reportProgress() {
  const progress = adapter.getData().tasks.find(({ id }) => id === 'cms')?.progress ?? 0

  adapter.emit({ type: 'presence', presence: [{ user: cleo, taskId: 'cms' }] })
  adapter.emit({
    type: 'changes',
    changes: {
      tasks: {
        created: [],
        updated: [{ id: 'cms', changes: { progress: (progress + 20) % 120 } }],
        deleted: [],
        moved: [],
      },
    },
  })
}

const leave = () => adapter.emit({ type: 'presence', presence: [] })
</script>

<template>
  <Group mb="md">
    <Button variant="default" @click="reportProgress">Cleo reports progress</Button>
    <Button variant="default" @click="leave">Cleo leaves</Button>
  </Group>
  <Gantt :adapter="adapter" :project="project" :grid-width="320" style="height: 580px" />
</template>
