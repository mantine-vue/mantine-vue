<script setup lang="ts">
import { ref } from 'vue'
import { Switch } from '@mantine-vue/core'
import { createGanttMemoryAdapter, Gantt } from '@mantine-vue/gantt'
import { plan, project } from './data'

const isOffline = ref(false)

const adapter = createGanttMemoryAdapter({
  data: plan,
  project,
  latency: 600,
  // Phases are loaded first, their tasks when they are expanded.
  lazy: true,
  onPersist: () => {
    if (isOffline.value) {
      throw new Error('The server cannot be reached')
    }
  },
})
</script>

<template>
  <Switch v-model="isOffline" label="Saving fails" mb="md" />
  <Gantt :adapter="adapter" :project="project" :grid-width="320" style="height: 520px" />
</template>
