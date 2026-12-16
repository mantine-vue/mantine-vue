<script setup lang="ts">
import { computed, onBeforeUnmount, useAttrs, watch } from 'vue'
import { Box, omitAttrs, useProps } from '../../core'
import { useTourContext } from './Tour.context'
import type { TourTitleProps } from './Tour.types'
defineOptions({ name: 'TourTitle', inheritAttrs: false })
const rawProps = withDefaults(defineProps<Pick<TourTitleProps, 'classNames' | 'styles'>>(), {
  classNames: undefined,
  styles: undefined,
})
const props = useProps('TourTitle', null, rawProps)
const attrs = useAttrs()
const ctx = useTourContext()
// Registered id is what the tooltip `aria-labelledby` points to
const id = computed(() => (attrs.id as string | undefined) ?? ctx.titleId)
watch(id, (value) => ctx.registerTitle(value), { immediate: true })
onBeforeUnmount(() => ctx.registerTitle(null))
</script>
<template>
  <Box
    component="h3"
    v-bind="{
      ...omitAttrs(attrs, ['class', 'style']),
      ...ctx.getStyles('title', {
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
