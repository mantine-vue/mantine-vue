<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@mantine-vue/core'
import { Gantt } from '@mantine-vue/gantt'
import { plan, project } from './data'

const fullscreen = ref(false)
</script>

<template>
  <Button mb="md" @click="fullscreen = true">Open the plan on the full screen</Button>
  <Gantt
    v-model:fullscreen="fullscreen"
    :default-data="plan"
    :project="project"
    :grid-width="300"
    :shortcuts="{ fullscreen: 'mod+shift+F' }"
    style="height: 480px"
  />
</template>
