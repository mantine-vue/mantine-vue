<script setup lang="ts">
import { provide, ref } from 'vue'
import { useProps } from '../../../core'
import { TooltipGroupKey } from './TooltipGroup.context'
import type { TooltipGroupProps, TooltipGroupSlots } from './TooltipGroup.types'

defineOptions({ name: 'TooltipGroup' })

const rawProps = defineProps<TooltipGroupProps>()

// Resolved through the theme, so `theme.components.TooltipGroup.defaultProps` apply.
const props = useProps('TooltipGroup', { openDelay: 0, closeDelay: 0 }, rawProps)

defineSlots<TooltipGroupSlots>()

/** Tooltip of the group that is open right now; while one is, the next one opens instantly. */
const currentId = ref<string | null>(null)

/**
 * Renderless: the group only coordinates descendant `Tooltip` components. Getters keep
 * the provided value reactive without wrapping it in a ref, matching the shape the
 * consumers already read.
 */
provide(TooltipGroupKey, {
  withinGroup: true,
  get openDelay() {
    return props.openDelay ?? 0
  },
  get closeDelay() {
    return props.closeDelay ?? 0
  },
  get currentId() {
    return currentId.value
  },
  setCurrentId: (id: string | null) => {
    currentId.value = id
  },
})
</script>

<template>
  <slot />
</template>
