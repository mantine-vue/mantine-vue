<script setup lang="ts">
import { ActionIcon, Button } from '@mantine-vue/core'
import { useGanttContext } from '../../Gantt.context'
import type { GanttIconName } from '../../icons/icon-paths'
import GanttActionIcon from './GanttActionIcon.vue'

defineOptions({ name: 'GanttToolbarButton' })

const props = defineProps<{
  icon: GanttIconName
  label: string

  /** What is selected right now, shown behind the label. */
  value?: string | number | null

  /** Color of the icon and the background. */
  color?: string
}>()

const { compact } = useGanttContext()
</script>

<template>
  <ActionIcon
    v-if="compact"
    :variant="props.value ? 'light' : 'subtle'"
    :color="props.color ?? (props.value ? undefined : 'gray')"
    size="30"
    :title="props.label"
    :aria-label="props.value ? `${props.label}: ${props.value}` : props.label"
  >
    <GanttActionIcon :icon="props.icon" />
  </ActionIcon>
  <Button
    v-else
    :variant="props.value ? 'light' : 'subtle'"
    :color="props.color ?? (props.value ? undefined : 'gray')"
    size="xs"
    px="xs"
    :styles="props.color ? { label: { color: 'var(--mantine-color-text)' } } : undefined"
  >
    <template #leftSection><GanttActionIcon :icon="props.icon" :size="14" /></template>
    {{ props.label }}<template v-if="props.value">: {{ props.value }}</template>
  </Button>
</template>
