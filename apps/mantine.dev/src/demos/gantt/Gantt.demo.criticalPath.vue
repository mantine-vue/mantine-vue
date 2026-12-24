<script setup lang="ts">
import { Gantt } from '@mantine-vue/gantt'
import { plan, project } from './data'
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    :columns="['name', 'duration', 'totalSlack', 'critical']"
    :default-view="{
      features: { critical: true, slack: true },
      dayWidth: 20,
    }"
    :grid-width="340"
    style="height: 580px"
  />
</template>
