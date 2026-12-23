<script setup lang="ts">
import { computed, type Component } from 'vue'
import KanbanIcon from '../../icons/KanbanIcon.vue'
import type { KanbanIconName } from '../../icons/icon-paths'
import { useKanbanContext } from '../../Kanban.context'

defineOptions({ name: 'KanbanActionIcon' })

const props = withDefaults(
  defineProps<{
    /** Name of a built-in icon, or any component. */
    icon?: KanbanIconName | Component

    /** Size in px. */
    size?: number
  }>(),
  { icon: undefined, size: 16 },
)

const { config } = useKanbanContext()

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
  <KanbanIcon v-else-if="props.icon" :name="props.icon as KanbanIconName" :size="props.size" />
</template>
