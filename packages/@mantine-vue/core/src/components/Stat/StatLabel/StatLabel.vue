<script setup lang="ts">
import { useAttrs } from 'vue'
import { Box, useProps } from '../../../core'
import { useStatContext } from '../Stat.context'
import type { StatLabelOwnProps, StatLabelSlots } from './StatLabel.types'

defineOptions({ name: 'StatLabel', inheritAttrs: false })

const rawProps = withDefaults(defineProps<StatLabelOwnProps>(), {
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<StatLabelSlots>()

const attrs = useAttrs()
const props = useProps('StatLabel', null, rawProps)
const ctx = useStatContext()
</script>

<template>
  <Box
    :mod="props.mod"
    v-bind="{
      ...attrs,
      ...ctx.getStyles('label', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    }"
    ><slot
  /></Box>
</template>
