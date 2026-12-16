<script setup lang="ts">
import { computed, onBeforeUnmount, useAttrs, watch } from 'vue'
import { Box, omitAttrs, useProps } from '../../core'
import { useTourContext } from './Tour.context'
import type { TourBodyProps } from './Tour.types'
defineOptions({ name: 'TourBody', inheritAttrs: false })
const rawProps = withDefaults(defineProps<Pick<TourBodyProps, 'classNames' | 'styles'>>(), {
  classNames: undefined,
  styles: undefined,
})
const props = useProps('TourBody', null, rawProps)
const attrs = useAttrs()
const ctx = useTourContext()
// Registered id is what the tooltip `aria-describedby` points to
const id = computed(() => (attrs.id as string | undefined) ?? ctx.bodyId)
watch(id, (value) => ctx.registerBody(value), { immediate: true })
onBeforeUnmount(() => ctx.registerBody(null))
</script>
<template>
  <Box
    v-bind="{
      ...omitAttrs(attrs, ['class', 'style']),
      ...ctx.getStyles('body', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    }"
    :id="id"
    ><slot
  /></Box>
</template>
