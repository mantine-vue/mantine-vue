<script lang="ts">
import { createVarsResolver, getFontSize, getRadius, getSize, toMountableNode } from '../../core'

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>(
  (theme, { size, radius, variant, color, autoContrast }) => {
    const colors = theme.variantColorResolver({
      color: color || theme.primaryColor,
      theme,
      variant: variant || 'filled',
      autoContrast,
    })

    return {
      root: {
        '--chip-fz': getFontSize(size),
        '--chip-size': getSize(size, 'chip-size'),
        '--chip-radius': radius === undefined ? undefined : getRadius(radius),
        '--chip-checked-padding': getSize(size, 'chip-checked-padding'),
        '--chip-padding': getSize(size, 'chip-padding'),
        '--chip-icon-size': getSize(size, 'chip-icon-size'),
        '--chip-bg': color || variant ? colors.background : undefined,
        '--chip-hover': color || variant ? colors.hover : undefined,
        '--chip-color': color || variant ? colors.color : undefined,
        '--chip-bd': color || variant ? colors.border : undefined,
        '--chip-spacing': getSize(size, 'chip-spacing'),
      },
    }
  },
)

const defaultProps = { size: 'sm', type: 'checkbox', variant: 'filled' } as const

export { varsResolver, defaultProps }
</script>

<script setup lang="ts">
import type { Primitive, RootRefProps } from '../../core'
import { ref, computed, h, useAttrs } from 'vue'
import { assignRef, useId, useUncontrolled } from '@mantine-vue/hooks'
import {
  Box,
  extractStyleProps,
  omitAttrs,
  useProps,
  useReactiveSlots,
  useStyles,
} from '../../core'
import { CheckIcon } from '../Checkbox'
import { useChipGroupContext } from './ChipGroup/ChipGroup'
import type { ChipOwnProps, ChipSlots } from './Chip.types'
import classes from './Chip.module.css'

defineOptions({
  name: 'Chip',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<ChipOwnProps & RootRefProps<Element>>(), {
  modelValue: undefined,
  checked: undefined,
  defaultChecked: undefined,
  autoContrast: undefined,
  // `icon` is tri-state: `undefined` uses the default check icon, `null`/`false` hides it.
  icon: undefined,
  value: undefined,
  disabled: false,
  readOnly: false,
  unstyled: false,
})

const emit = defineEmits<{
  'update:modelValue': [checked: boolean]
  'update:checked': [checked: boolean]
  change: [checked: boolean]
}>()

defineSlots<ChipSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()

const props = useProps('Chip', defaultProps, rawProps)

const groupContext = useChipGroupContext()
const uuid = useId(props.id)

const [value, setValue] = useUncontrolled<boolean>({
  value: () => (props.modelValue !== undefined ? props.modelValue : props.checked),
  defaultValue: props.defaultChecked,
  finalValue: false,
  onChange: (nextValue) => {
    emit('update:modelValue', nextValue)
    emit('update:checked', nextValue)
    emit('change', nextValue)
  },
})

const getStyles = useStyles({
  name: 'Chip',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

const id = computed(() => uuid.value || props.id || '')
const chipValue = computed(() => props.value ?? (attrs.value as Primitive) ?? '')

/** Checkboxes of a multiple group keep their own names. */
const name = computed(
  () =>
    (attrs.name as string | undefined) ?? (groupContext?.multiple ? undefined : groupContext?.name),
)

const checked = computed(() =>
  groupContext ? groupContext.isChipSelected(chipValue.value) : value.value,
)

/** Inside a group the input type follows the group's selection mode. */
const inputType = computed(() =>
  groupContext ? (groupContext.multiple ? 'checkbox' : 'radio') : props.type,
)

const icon = computed(() => props.icon ?? slots.icon)
const showIcon = computed(() => checked.value && icon.value !== null && icon.value !== false)

/** Stable functional component: the icon may be a node, a render function or the default. */
const renderIcon = () => {
  const iconProps = getStyles('checkIcon')

  if (icon.value === undefined) {
    return h(CheckIcon, iconProps)
  }

  return toMountableNode(typeof icon.value === 'function' ? icon.value(iconProps) : icon.value)
}

const rootElement = ref<Element | null>(null)

function setRootRef(node: any) {
  const element = (node?.$el ?? node ?? null) as Element | null
  rootElement.value = element
  assignRef(props.rootRef, element)
}

defineExpose({ rootElement })

function onClick(event: MouseEvent) {
  if (props.readOnly) {
    event.preventDefault()
  }
}

function onChange(event: Event) {
  if (props.readOnly) {
    return
  }

  const nextChecked = (event.currentTarget as HTMLInputElement).checked

  if (groupContext) {
    groupContext.onChange(event, chipValue.value)
  }

  setValue(nextChecked)
}

/**
 * `class`, `style` and `value` are consumed by the root and the input explicitly, so
 * they are dropped from the object spread onto the input.
 */
const splitAttrs = computed(() =>
  extractStyleProps(omitAttrs(attrs, ['class', 'style', 'value']) as any),
)
const rootStyleProps = computed(() => splitAttrs.value.styleProps)
const inputAttrs = computed(() => splitAttrs.value.rest)
</script>

<template>
  <Box
    :ref="setRootRef"
    v-bind="{
      ...getStyles('root', { className: attrs.class, style: attrs.style as any }),
      ...rootStyleProps,
      ...props.wrapperProps,
    }"
    component="div"
    :size="props.size"
    :variant="props.variant"
    :mod="props.mod"
  >
    <input
      v-bind="{ ...inputAttrs, ...getStyles('input') }"
      :id="id"
      :type="inputType"
      :name="name"
      :checked="checked"
      :disabled="props.disabled"
      :readonly="props.readOnly"
      :value="chipValue"
      @click="onClick"
      @change="onChange"
    />

    <Box
      component="label"
      :for="id"
      :variant="props.variant || 'filled'"
      :mod="{ checked, disabled: props.disabled }"
      v-bind="getStyles('label')"
    >
      <span v-if="showIcon" v-bind="getStyles('iconWrapper')">
        <component :is="renderIcon" />
      </span>

      <span><slot /></span>
    </Box>
  </Box>
</template>
