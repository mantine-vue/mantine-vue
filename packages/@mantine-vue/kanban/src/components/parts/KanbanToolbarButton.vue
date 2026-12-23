<script setup lang="ts">
import { ActionIcon, Button } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import type { KanbanIconName } from '../../icons/icon-paths'
import KanbanActionIcon from './KanbanActionIcon.vue'

defineOptions({ name: 'KanbanToolbarButton' })

const props = defineProps<{
  icon: KanbanIconName
  label: string

  /** What is selected right now, shown behind the label. */
  value?: string | number | null
}>()

const { compact } = useKanbanContext()
</script>

<template>
  <ActionIcon
    v-if="compact"
    :variant="props.value ? 'light' : 'subtle'"
    :color="props.value ? undefined : 'gray'"
    size="30"
    :aria-label="props.value ? `${props.label}: ${props.value}` : props.label"
  >
    <KanbanActionIcon :icon="props.icon" />
  </ActionIcon>
  <Button
    v-else
    :variant="props.value ? 'light' : 'subtle'"
    :color="props.value ? undefined : 'gray'"
    size="xs"
    px="xs"
  >
    <template #leftSection><KanbanActionIcon :icon="props.icon" :size="14" /></template>
    {{ props.label }}<template v-if="props.value">: {{ props.value }}</template>
  </Button>
</template>
