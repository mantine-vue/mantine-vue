<script lang="ts">
import { createVarsResolver, getFontSize } from '../../../core'

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((_, { size }) => ({
  label: {
    '--input-label-size': getFontSize(size),
    '--input-asterisk-color': undefined,
  },
}))

const defaultProps = { labelElement: 'label' } as const

export { varsResolver, defaultProps }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, computed, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, omitAttrs, useProps, useStyles } from '../../../core'
import { useInputWrapperContext } from '../InputWrapper.context'
import type { InputLabelOwnProps, InputLabelSlots } from './InputLabel.types'
import classes from '../Input.module.css'

defineOptions({
  name: 'InputLabel',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<InputLabelOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  required: false,
  unstyled: false,
})

defineSlots<InputLabelSlots>()

const attrs = useAttrs()
const props = useProps('InputLabel', defaultProps, rawProps)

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

const getStyles = computed(() => wrapperCtx.getStyles || ownGetStyles)

const labelStyles = computed(() =>
  getStyles.value('label', { className: attrs.class, style: attrs.style as any, props }),
)

function onMousedown(event: MouseEvent) {
  ;(attrs.onMousedown as ((event: MouseEvent) => void) | undefined)?.(event)

  if (!event.defaultPrevented && event.detail > 1) {
    event.preventDefault()
  }
}

const forwardedAttrs = computed(() => omitAttrs(attrs, ['onMousedown', 'component']))

/** A `component` attribute (e.g. from `labelProps`) overrides `labelElement`. */
const rootComponent = computed(() => (attrs.component as any) || props.labelElement)
const supportsHtmlFor = computed(
  () => typeof rootComponent.value !== 'string' || rootComponent.value === 'label',
)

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
    v-bind="{ ...forwardedAttrs, ...labelStyles }"
    :component="rootComponent"
    :for="supportsHtmlFor ? props.htmlFor : undefined"
    :size="props.size"
    :mod="[{ required: props.required }, props.mod]"
    @mousedown="onMousedown"
  >
    <slot />
    <span v-if="props.required" v-bind="getStyles('required', { props })" aria-hidden> *</span>
  </Box>
</template>
