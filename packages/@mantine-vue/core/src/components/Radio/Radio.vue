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
} from '../../core'
import { InlineInputClasses } from '../../utils'
import classes from './Radio.module.css'

const mergedClasses = { ...InlineInputClasses, ...classes }

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>(
  (theme, { size, radius, color, iconColor, variant, autoContrast }) => {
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

    return {
      root: {
        '--radio-size': getSize(size, 'radio-size'),
        '--radio-radius': radius === undefined ? undefined : getRadius(radius),
        '--radio-color': resolvedColor,
        '--radio-bg': lightColors?.background,
        '--radio-icon-color': iconColor
          ? getThemeColor(iconColor, theme)
          : lightColors
            ? lightColors.color
            : getAutoContrastValue(autoContrast, theme)
              ? getContrastColor({ color, theme, autoContrast })
              : undefined,
        '--radio-icon-size': getSize(size, 'radio-icon-size'),
        '--radio-icon-padding': isNumberLike(size) ? '0px' : getSize(size, 'radio-icon-padding'),
      },
    }
  },
)

/**
 * `size` is deliberately absent: `useProps` would fill it in before the parent
 * group is consulted, and the group fallback could never apply. It is applied as
 * `DEFAULT_SIZE` only after both the prop and the group have been checked.
 */
const DEFAULT_SIZE = 'sm'

const defaultProps = {
  labelPosition: 'right',
  radius: 'xl',
  variant: 'filled',
  withErrorStyles: true,
} as const

export { mergedClasses, varsResolver, defaultProps, DEFAULT_SIZE }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { ref, computed, nextTick, useAttrs } from 'vue'
import { assignRef, useId, useUncontrolled } from '@mantine-vue/hooks'
import {
  Box,
  extractStyleProps,
  omitAttrs,
  resolveNode,
  useMantineIsHeadless,
  useProps,
  useReactiveSlots,
  useStyles,
} from '../../core'
import { InlineInput } from '../../utils'
import { RadioIcon } from './RadioIcon'
import { useRadioGroupContext } from './RadioGroup/RadioGroup'
import type { RadioOwnProps, RadioSlots } from './Radio.types'

defineOptions({
  name: 'Radio',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<RadioOwnProps & RootRefProps<Element>>(), {
  label: undefined,
  description: undefined,
  error: undefined,
  modelValue: undefined,
  checked: undefined,
  defaultChecked: undefined,
  autoContrast: undefined,
  withErrorStyles: undefined,
  disabled: false,
  readOnly: false,
  unstyled: false,
})

const emit = defineEmits<{
  'update:modelValue': [checked: boolean]
  'update:checked': [checked: boolean]
  change: [checked: boolean]
}>()

defineSlots<RadioSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()

const props = useProps('Radio', defaultProps, rawProps)

const uuid = useId(props.id)
const groupContext = useRadioGroupContext()

const [localChecked, setLocalChecked] = useUncontrolled<boolean>({
  value: () => (props.modelValue !== undefined ? props.modelValue : props.checked),
  defaultValue: props.defaultChecked,
  finalValue: false,
  onChange: (value) => {
    emit('update:modelValue', value)
    emit('update:checked', value)
    emit('change', value)
  },
})

const getStyles = useStyles({
  name: 'Radio',
  props,
  classes: mergedClasses,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

const id = computed(() => uuid.value || props.id || '')

const label = computed(() => resolveNode(props.label, slots.label))
const description = computed(() => resolveNode(props.description, slots.description))
const error = computed(() => resolveNode(props.error, slots.error))

const describedBy = computed(() => {
  const descriptionId = description.value ? `${id.value}-description` : undefined
  const errorId = error.value && typeof error.value !== 'boolean' ? `${id.value}-error` : undefined

  return [descriptionId, errorId, attrs['aria-describedby']].filter(Boolean).join(' ') || undefined
})

const checked = computed(() =>
  groupContext ? (groupContext.rawValue ?? groupContext.value) === attrs.value : localChecked.value,
)
const disabled = computed(() => groupContext?.disabled || props.disabled)
const name = computed(() => groupContext?.name ?? attrs.name)

const size = computed(() => props.size ?? groupContext?.size ?? DEFAULT_SIZE)

const iconStyles = computed(() => getStyles('icon'))
const IconComponent = computed(() => props.icon || RadioIcon)
const headless = useMantineIsHeadless()

/** The default icon is centered with a wrapper, custom icons are positioned on their own. */
const withDot = computed(() => IconComponent.value === RadioIcon && !props.unstyled && !headless)

const rootElement = ref<Element | null>(null)

function setRootRef(node: any) {
  const element = (node?.$el ?? node ?? null) as Element | null
  rootElement.value = element
  assignRef(props.rootRef, element)
}

const inputElement = ref<Element | null>(null)

function setInputRef(node: any) {
  inputElement.value = (node?.$el ?? node ?? null) as Element | null
}

defineExpose({ rootElement, inputElement })

function onInputClick(event: MouseEvent) {
  if (props.readOnly) {
    event.preventDefault()
  }
}

function onInputChange(event: Event) {
  if (props.readOnly) {
    ;(event.currentTarget as HTMLInputElement).checked = Boolean(checked.value)
    return
  }

  const input = event.currentTarget as HTMLInputElement
  groupContext?.onChange(event, attrs.value)
  setLocalChecked(input.checked)

  // The DOM state follows the resolved value: a controlled or
  // read-only group that keeps its value leaves the clicked radio unchecked and restores the
  // radio the browser unchecked when it checked the clicked one.
  nextTick(() => {
    if (groupContext && input.name) {
      const groupValue = groupContext.value
      const root = input.getRootNode() as ParentNode
      root.querySelectorAll<HTMLInputElement>('input[type="radio"]').forEach((radio) => {
        if (radio.name === input.name) {
          radio.checked = radio.value === groupValue
        }
      })
    }

    // Values of different types (`0` and `'0'`) have the same DOM value
    input.checked = Boolean(checked.value)
  })
}

/**
 * The input receives the fallthrough attributes, so a consumer `onChange` would be
 * merged with the handler below and fire twice. It reaches the consumer through
 * `useUncontrolled` instead.
 */
const splitAttrs = computed(() => extractStyleProps(omitAttrs(attrs, ['onChange']) as any))
const rootStyleProps = computed(() => splitAttrs.value.styleProps)
const inputAttrs = computed(() => splitAttrs.value.rest)
</script>

<template>
  <InlineInput
    :ref="setRootRef"
    v-bind="{
      ...rootStyleProps,
      ...props.wrapperProps,
      ...getStyles('root', { className: attrs.class, style: attrs.style as any }),
    }"
    __static-selector="Radio"
    :__styles-api-props="props"
    :id="id"
    :size="size"
    :label-position="props.labelPosition"
    :label="label"
    :description="description"
    :error="error"
    :disabled="disabled"
    :class-names="props.classNames"
    :styles="props.styles"
    :unstyled="props.unstyled"
    :data-checked="checked || undefined"
    :variant="props.variant"
    :mod="props.mod"
  >
    <Box v-bind="getStyles('inner')" :mod="{ labelPosition: props.labelPosition }">
      <Box
        :ref="setInputRef"
        v-bind="{ ...inputAttrs, ...getStyles('radio') }"
        component="input"
        type="radio"
        :id="id"
        :checked="checked"
        :disabled="disabled"
        :readonly="props.readOnly"
        :name="name"
        :aria-describedby="describedBy"
        :mod="{ error: Boolean(error), withErrorStyles: props.withErrorStyles }"
        :variant="props.variant"
        @click="onInputClick"
        @change="onInputChange"
      />

      <slot name="icon" v-bind="iconStyles">
        <span v-if="withDot" data-radio-dot>
          <RadioIcon v-bind="iconStyles" />
        </span>
        <component :is="IconComponent" v-else v-bind="iconStyles" />
      </slot>
    </Box>
  </InlineInput>
</template>
