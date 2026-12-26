<script setup lang="ts">
import { type Component } from 'vue'
import { ActionIcon, Tooltip } from '@mantine-vue/core'
import type { PdfIconName } from '../../icons/icon-paths'
import PdfActionIcon from './PdfActionIcon.vue'

defineOptions({ name: 'PdfButton' })

const props = withDefaults(
  defineProps<{
    label: string
    withLabel?: boolean
    icon?: PdfIconName | Component

    /** Whether the button is pressed. Leave it out for buttons that are not switches. */
    active?: boolean
    size?: number
    disabled?: boolean
    color?: string

    /** Set it for buttons that open a menu, which needs the element of the button. */
    hasMenu?: boolean
  }>(),
  { icon: undefined, active: undefined, size: 32, disabled: false, color: 'gray' },
)
</script>

<template>
  <ActionIcon
    v-if="props.hasMenu"
    :size="props.size"
    variant="subtle"
    :color="props.color"
    :disabled="props.disabled"
    :aria-label="props.label"
    :title="props.label"
  >
    <slot><PdfActionIcon :icon="props.icon" /></slot>
  </ActionIcon>
  <Tooltip
    v-else
    :label="props.label"
    :open-delay="500"
    :events="{ hover: true, focus: true, touch: false }"
  >
    <ActionIcon
      :size="props.size"
      :variant="props.active ? 'light' : 'subtle'"
      :color="props.active ? undefined : props.color"
      :disabled="props.disabled"
      :aria-label="props.label"
      :aria-pressed="props.active"
      :data-active="props.active || undefined"
      :data-labelled="props.withLabel || undefined"
    >
      <slot><PdfActionIcon :icon="props.icon" /></slot>
      <span v-if="props.withLabel">{{ props.label }}</span>
    </ActionIcon>
  </Tooltip>
</template>
