<script setup lang="ts">
import { useAttrs } from 'vue'
import { Box, useProps } from '../../../core'
import { useStatContext } from '../Stat.context'
import type { StatIconOwnProps, StatIconSlots } from './StatIcon.types'

defineOptions({ name: 'StatIcon', inheritAttrs: false })

const rawProps = withDefaults(defineProps<StatIconOwnProps>(), {
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<StatIconSlots>()

const attrs = useAttrs()
const props = useProps('StatIcon', null, rawProps)
const ctx = useStatContext()
</script>

<template>
  <Box
    :mod="props.mod"
    v-bind="{
      ...attrs,
      ...ctx.getStyles('icon', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    }"
    ><slot
  /></Box>
</template>
