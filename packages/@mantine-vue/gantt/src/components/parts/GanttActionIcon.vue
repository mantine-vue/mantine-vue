<script setup lang="ts">
import { computed, type Component } from 'vue'
import GanttIcon from '../../icons/GanttIcon.vue'
import type { GanttIconName } from '../../icons/icon-paths'
import { useGanttContext } from '../../Gantt.context'

defineOptions({ name: 'GanttActionIcon' })

const props = withDefaults(
  defineProps<{
    /** Name of a built-in icon, or any component. */
    icon?: GanttIconName | Component

    /** Size in px. */
    size?: number
  }>(),
  { icon: undefined, size: 16 },
)

const { config } = useGanttContext()

const override = computed(() =>
  typeof props.icon === 'string' ? config.value.icons[props.icon] : props.icon,
)
</script>

<template>
  <component
    :is="override"
    v-if="override"
    :width="props.size"
    :height="props.size"
    aria-hidden="true"
  />
  <GanttIcon v-else-if="props.icon" :name="props.icon as GanttIconName" :size="props.size" />
</template>
