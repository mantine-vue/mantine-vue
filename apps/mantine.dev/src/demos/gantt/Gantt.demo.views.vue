<script setup lang="ts">
import { ref } from 'vue'
import { Button, Group } from '@mantine-vue/core'
import { Gantt, type GanttFilter, type GanttSort } from '@mantine-vue/gantt'
import { plan, project } from './data'

const search = ref('')
const filters = ref<GanttFilter[]>([])
const sort = ref<GanttSort[]>([])
const groupBy = ref<string | null>(null)

function showOpenWork() {
  filters.value = [{ id: 'open', field: 'progress', operator: 'lt', value: 100 }]
  sort.value = [{ field: 'end', direction: 'asc' }]
  groupBy.value = 'resources'
}

function reset() {
  search.value = ''
  filters.value = []
  sort.value = []
  groupBy.value = null
}
</script>

<template>
  <Group mb="md">
    <Button variant="default" @click="showOpenWork">Open work by person</Button>
    <Button variant="default" @click="reset">Whole plan</Button>
  </Group>
  <Gantt
    v-model:search="search"
    v-model:filters="filters"
    v-model:sort="sort"
    v-model:group-by="groupBy"
    :default-data="plan"
    :project="project"
    :grid-width="340"
    style="height: 580px"
  />
</template>
