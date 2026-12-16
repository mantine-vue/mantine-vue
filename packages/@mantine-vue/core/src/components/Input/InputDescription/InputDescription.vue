<script lang="ts">
import { createVarsResolver, getFontSize, rem } from '../../../core'

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((_, { size }) => ({
  description: {
    '--input-description-size':
      size === undefined ? undefined : `calc(${getFontSize(size)} - ${rem(2)})`,
  },
}))

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, computed, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../../core'
import { useInputWrapperContext } from '../InputWrapper.context'
import type { InputDescriptionOwnProps, InputDescriptionSlots } from './InputDescription.types'
import classes from '../Input.module.css'

defineOptions({
  name: 'InputDescription',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<InputDescriptionOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  __inheritStyles: true,
  unstyled: false,
})

defineSlots<InputDescriptionSlots>()

const attrs = useAttrs()
const props = useProps('InputDescription', null, rawProps)

const wrapperCtx = useInputWrapperContext()

const ownGetStyles = useStyles({
  name: 'InputWrapper',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

const descriptionStyles = computed(() => {
  const getStyles = (props.__inheritStyles && wrapperCtx.getStyles) || ownGetStyles
  return getStyles('description', { className: attrs.class, style: attrs.style as any, props })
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
    v-bind="{ ...attrs, ...descriptionStyles }"
    :size="props.size"
    :component="(attrs.component as any) || 'p'"
  >
    <slot />
  </Box>
</template>
