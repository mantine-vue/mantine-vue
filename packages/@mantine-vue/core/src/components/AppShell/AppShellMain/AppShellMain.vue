<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps } from '../../../core'
import { useAppShellContext } from '../AppShell.context'
import type { AppShellMainOwnProps, AppShellMainSlots } from './AppShellMain.types'

defineOptions({ name: 'AppShellMain', inheritAttrs: false })
const rawProps = withDefaults(defineProps<AppShellMainOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<AppShellMainSlots>()
const props = useProps('AppShellMain', null, rawProps)

const attrs = useAttrs()
const ctx = useAppShellContext()

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    v-bind="{
      ...attrs,
      ...ctx.getStyles('main', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    }"
    component="main"
  >
    <slot />
  </Box>
</template>
