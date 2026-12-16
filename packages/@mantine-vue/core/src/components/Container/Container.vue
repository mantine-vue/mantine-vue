<script lang="ts">
import { createVarsResolver, getSize } from '../../core'

/** Module scope: created once, not per component instance. */
const defaultProps = {
  strategy: 'block',
} as const
const varsResolver = createVarsResolver<any>((_, { size, fluid }) => ({
  root: {
    '--container-size': fluid ? undefined : getSize(size, 'container-size'),
  },
}))

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import type { BoxMod } from '../../core'
import type { RootRefProps } from '../../core'
import { ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../core'
import type { ContainerOwnProps } from './Container.types'
import classes from './Container.module.css'
defineOptions({
  name: 'Container',
  inheritAttrs: false,
})
const rawProps = withDefaults(defineProps<ContainerOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  fluid: false,
  strategy: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
  unstyled: false,
})
const attrs = useAttrs()
const props = useProps('Container', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'Container',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  varsResolver,
  unstyled: props.unstyled,
})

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
    v-bind="{ ...attrs, ...getStyles('root') }"
    :size="props.size"
    :mod="[{ fluid: props.fluid, strategy: props.strategy }, attrs.mod as BoxMod | undefined]"
  >
    <slot />
  </Box>
</template>
