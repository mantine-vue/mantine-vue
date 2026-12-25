<script setup lang="ts">
import { Box } from '@mantine-vue/core'
import { Gantt } from '@mantine-vue/gantt'
import { plan, project } from './data'
</script>

<template>
  <Box maw="380" mx="auto">
    <Gantt :default-data="plan" :project="project" layout="compact" style="height: 560px" />
  </Box>
</template>
