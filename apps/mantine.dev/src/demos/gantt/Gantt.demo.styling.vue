<script setup lang="ts">
import { Gantt } from '@mantine-vue/gantt'
import { plan, project } from './data'
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    color="teal"
    radius="xl"
    density="comfortable"
    :classNames="{ bar: 'demoBar' }"
    :styles="{
      headerCell: { textTransform: 'uppercase', letterSpacing: '0.04em' },
      timelineBody: { backgroundColor: 'transparent' },
    }"
    :grid-width="300"
    style="height: 640px"
  />
</template>

<style>
.demoBar:hover {
  filter: brightness(1.05);
}
</style>
