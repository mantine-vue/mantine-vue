<script setup lang="ts">
import { useAttrs } from 'vue'
import { Box } from '../../../core'
import { usePaginationContext } from '../Pagination.context'
import type { PaginationLabelOwnProps, PaginationLabelSlots } from './PaginationLabel.types'
defineOptions({ name: 'PaginationLabel', inheritAttrs: false })
const props = defineProps<PaginationLabelOwnProps>()
defineSlots<PaginationLabelSlots>()
const attrs = useAttrs()
const ctx = usePaginationContext()
</script>
<template>
  <Box
    v-bind="{
      ...attrs,
      ...ctx.getStyles('label', { className: attrs.class, style: attrs.style as any }),
    }"
    component="span"
    ><slot :active="ctx.active" :total="ctx.total"
      ><component
        :is="() => props.formatLabel?.({ page: ctx.active, totalPages: ctx.total })"
        v-if="props.formatLabel"
      /><template v-else>Page {{ ctx.active }} of {{ ctx.total }}</template></slot
    ></Box
  >
</template>
