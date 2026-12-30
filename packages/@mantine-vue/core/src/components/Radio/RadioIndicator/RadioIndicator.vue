<script lang="ts">
import { isNumberLike } from '@mantine-vue/utils'
import {
  createVarsResolver,
  getAutoContrastValue,
  getContrastColor,
  getRadius,
  getSize,
  getThemeColor,
  parseThemeColor,
} from '../../../core'

const varsResolver = createVarsResolver<any>(
  (theme, { radius, color, size, iconColor, variant, autoContrast }) => {
    const parsedColor = parseThemeColor({ color: color || theme.primaryColor, theme })
    const outlineColor =
      parsedColor.isThemeColor && parsedColor.shade === undefined
        ? `var(--mantine-color-${parsedColor.color}-outline)`
        : parsedColor.color
    const lightColors =
      variant === 'light'
        ? theme.variantColorResolver({
            color: color || theme.primaryColor,
            theme,
            variant: 'light',
            autoContrast,
          })
        : undefined
    const resolvedColor =
      variant === 'outline'
        ? outlineColor
        : lightColors
          ? lightColors.color
          : getThemeColor(color, theme)

    const radioSize = getSize(size, 'radio-size')

    return {
      indicator: {
        '--radio-size': radioSize,
        '--radio-radius': radius === undefined ? undefined : getRadius(radius),
        '--radio-color': resolvedColor,
        '--radio-bg': lightColors?.background,
        '--radio-icon-size':
          typeof size === 'number' ? `calc(${radioSize} * 0.4)` : getSize(size, 'radio-icon-size'),
        '--radio-icon-padding':
          typeof size === 'number'
            ? `calc(${radioSize} * 0.3)`
            : isNumberLike(size)
              ? '0px'
              : getSize(size, 'radio-icon-padding'),
        '--radio-icon-color': iconColor
          ? getThemeColor(iconColor, theme)
          : lightColors
            ? lightColors.color
            : getAutoContrastValue(autoContrast, theme)
              ? getContrastColor({ color, theme, autoContrast })
              : undefined,
      },
    }
  },
)
export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { ref, computed, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useReactiveSlots, useStyles } from '../../../core'
import { RadioIcon } from '../RadioIcon'
import { useRadioCardContext } from '../RadioCard/RadioCard'
import type { RadioIndicatorOwnProps, RadioIndicatorSlots } from './RadioIndicator.types'
import classes from './RadioIndicator.module.css'

defineOptions({ name: 'RadioIndicator', inheritAttrs: false })
const rawProps = withDefaults(defineProps<RadioIndicatorOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  color: undefined,
  size: undefined,
  radius: undefined,
  iconColor: undefined,
  autoContrast: undefined,
  icon: undefined,
  checked: undefined,
  variant: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<RadioIndicatorSlots>()
const props = useProps('RadioIndicator', { size: 'sm', variant: 'filled' } as const, rawProps)
const attrs = useAttrs()
const slots = useReactiveSlots()
const cardContext = useRadioCardContext()
const getStyles = useStyles({
  name: 'RadioIndicator',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})
const iconStyles = computed(() => getStyles('icon'))
const checked = computed(() =>
  typeof props.checked === 'boolean' ? props.checked : cardContext?.checked || false,
)

const withDot = computed(() => !slots.icon && (props.icon || RadioIcon) === RadioIcon)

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
      ...getStyles('indicator', { className: attrs.class, style: attrs.style as any }),
    }"
    :variant="props.variant"
    :size="props.size"
    :mod="[{ checked, disabled: props.disabled, 'radio-dot': withDot }, props.mod]"
  >
    <slot name="icon" v-bind="iconStyles">
      <component :is="props.icon || RadioIcon" v-bind="iconStyles" />
    </slot>
  </Box>
</template>
