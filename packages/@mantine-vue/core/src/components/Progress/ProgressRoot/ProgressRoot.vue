<script lang="ts">
import { createVarsResolver, getRadius, getSize } from '../../../core'

const varsResolver = createVarsResolver<any>((_, { size, radius, transitionDuration }) => ({
  root: {
    '--progress-size': getSize(size, 'progress-size'),
    '--progress-radius': radius === undefined ? undefined : getRadius(radius),
    '--progress-transition-duration':
      typeof transitionDuration === 'number' ? `${transitionDuration}ms` : undefined,
  },
}))

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../../core'
import { provideProgressContext } from '../Progress.context'
import type { ProgressRootOwnProps, ProgressRootSlots } from './ProgressRoot.types'
import classes from '../Progress.module.css'

defineOptions({ name: 'ProgressRoot', inheritAttrs: false })

const rawProps = withDefaults(defineProps<ProgressRootOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  size: undefined,
  radius: undefined,
  autoContrast: undefined,
  transitionDuration: undefined,
  orientation: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
  unstyled: false,
})
defineSlots<ProgressRootSlots>()

const attrs = useAttrs()
const props = useProps('ProgressRoot', null, rawProps)
const getStyles = useStyles({
  name: 'Progress',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

provideProgressContext({ getStyles, autoContrast: props.autoContrast })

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
      ...getStyles('root', { className: attrs.class, style: attrs.style as any }),
    }"
    :mod="[{ orientation: props.orientation }, props.mod]"
    :size="props.size"
  >
    <slot />
  </Box>
</template>
