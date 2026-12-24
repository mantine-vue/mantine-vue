<script setup lang="ts">
import { CloseButton, TextInput } from '@mantine-vue/core'
import { useGanttContext } from '../../Gantt.context'
import GanttActionIcon from './GanttActionIcon.vue'

defineOptions({ name: 'GanttSearch' })

const { controller, labels, getStyles } = useGanttContext()
const { view } = controller
</script>

<template>
  <TextInput
    v-model="view.search"
    v-bind="getStyles('search')"
    size="xs"
    type="search"
    :aria-label="labels.search"
    :placeholder="labels.search"
  >
    <template #leftSection><GanttActionIcon icon="search" :size="14" /></template>
    <template v-if="view.search" #rightSection>
      <CloseButton size="xs" :aria-label="labels.clearSearch" @click="view.search = ''" />
    </template>
  </TextInput>
</template>
