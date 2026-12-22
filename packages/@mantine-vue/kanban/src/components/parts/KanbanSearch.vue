<script setup lang="ts">
import { CloseButton, TextInput } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'

defineOptions({ name: 'KanbanSearch' })

const { controller, labels, getStyles } = useKanbanContext()

const search = controller.search
</script>

<template>
  <TextInput
    v-model="search"
    v-bind="getStyles('search')"
    size="xs"
    type="search"
    :aria-label="labels.search"
    :placeholder="labels.search"
  >
    <template #leftSection><KanbanActionIcon icon="search" :size="14" /></template>
    <template v-if="search" #rightSection>
      <CloseButton size="xs" :aria-label="labels.clearSearch" @click="search = ''" />
    </template>
  </TextInput>
</template>
