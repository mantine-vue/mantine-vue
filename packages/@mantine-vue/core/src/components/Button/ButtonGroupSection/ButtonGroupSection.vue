<script lang="ts">
import { createVarsResolver, getFontSize, getRadius, getSize } from '../../../core'

const varsResolver = createVarsResolver<any>(
  (theme, { radius, color, gradient, variant, autoContrast, size }) => {
    const colors = theme.variantColorResolver({
      color: color || theme.primaryColor,
      theme,
      gradient,
      variant: variant || 'filled',
      autoContrast,
    })

    const compactSize =
      typeof size === 'string' && size.includes('compact-') ? size.replace('compact-', '') : size

    return {
      groupSection: {
        '--section-height': getSize(size, 'section-height'),
        '--section-padding-x': getSize(size, 'section-padding-x'),
        '--section-fz': getFontSize(compactSize),
        '--section-radius': radius === undefined ? undefined : getRadius(radius),
        '--section-bg': color || variant ? colors.background : undefined,
        '--section-color': colors.color,
        '--section-bd': color || variant ? colors.border : undefined,
      },
    }
  },
)

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../../core'
import type {
  ButtonGroupSectionOwnProps,
  ButtonGroupSectionSlots,
} from './ButtonGroupSection.types'
import classes from '../Button.module.css'

defineOptions({ name: 'ButtonGroupSection', inheritAttrs: false })

const rawProps = withDefaults(defineProps<ButtonGroupSectionOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  size: undefined,
  color: undefined,
  radius: undefined,
  gradient: undefined,
  autoContrast: undefined,
  variant: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
  unstyled: undefined,
})
defineSlots<ButtonGroupSectionSlots>()

const attrs = useAttrs()
const props = useProps('ButtonGroupSection', null, rawProps)
const getStyles = useStyles({
  name: 'ButtonGroupSection',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  varsResolver,
  unstyled: props.unstyled,
  rootSelector: 'groupSection',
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
    v-bind="{ ...attrs, ...getStyles('groupSection') }"
    :variant="props.variant"
    :size="props.size"
  >
    <slot />
  </Box>
</template>
