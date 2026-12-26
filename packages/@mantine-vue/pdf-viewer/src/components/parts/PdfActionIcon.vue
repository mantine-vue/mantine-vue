<script setup lang="ts">
import { computed, type Component } from 'vue'
import PdfIcon from '../../icons/PdfIcon.vue'
import type { PdfIconName } from '../../icons/icon-paths'
import { usePdfContext } from '../../PdfViewer.context'

defineOptions({ name: 'PdfActionIcon' })

const props = withDefaults(
  defineProps<{
    /** Name of a built-in icon, or any component. */
    icon?: PdfIconName | Component

    /** Size in px. */
    size?: number
  }>(),
  { icon: undefined, size: 18 },
)

const { config } = usePdfContext()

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
  <PdfIcon v-else-if="props.icon" :name="props.icon as PdfIconName" :size="props.size" />
</template>
