<script setup lang="ts">
import { useAttrs, useSlots } from 'vue'
import { Box, useProps } from '../../../core'
import { useStatContext } from '../Stat.context'
import type { StatValueOwnProps, StatValueSlots } from './StatValue.types'

defineOptions({ name: 'StatValue', inheritAttrs: false })

const rawProps = withDefaults(defineProps<StatValueOwnProps>(), {
  prefix: undefined,
  suffix: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<StatValueSlots>()

const attrs = useAttrs()
const slots = useSlots()
const props = useProps('StatValue', null, rawProps)
const ctx = useStatContext()
</script>

<template>
  <Box
    :mod="props.mod"
    v-bind="{
      ...attrs,
      ...ctx.getStyles('value', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    }"
  >
    <span
      v-if="slots.prefix || props.prefix != null"
      v-bind="ctx.getStyles('prefix', { classNames: props.classNames, styles: props.styles })"
      ><slot name="prefix">{{ props.prefix }}</slot></span
    >
    <slot />
    <span
      v-if="slots.suffix || props.suffix != null"
      v-bind="ctx.getStyles('suffix', { classNames: props.classNames, styles: props.styles })"
      ><slot name="suffix">{{ props.suffix }}</slot></span
    >
  </Box>
</template>
