<script setup lang="ts">
import { useAttrs } from 'vue'
import { Box, useProps } from '../../../core'
import { useAppShellContext } from '../AppShell.context'
import type { AppShellSectionOwnProps, AppShellSectionSlots } from './AppShellSection.types'

defineOptions({ name: 'AppShellSection', inheritAttrs: false })
const rawProps = withDefaults(defineProps<AppShellSectionOwnProps>(), {
  component: 'div',
  grow: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
})
defineSlots<AppShellSectionSlots>()
const props = useProps('AppShellSection', null, rawProps)
const attrs = useAttrs()
const ctx = useAppShellContext()
</script>

<template>
  <Box
    v-bind="{
      ...attrs,
      ...ctx.getStyles('section', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    }"
    :component="props.component"
    :mod="[{ grow: props.grow }, props.mod]"
    ><slot
  /></Box>
</template>
