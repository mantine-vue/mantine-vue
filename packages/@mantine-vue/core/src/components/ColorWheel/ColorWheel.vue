<script lang="ts">
import { createVarsResolver, rem } from '../../core'

const defaultProps = {
  step: 1,
  size: 180,
  thickness: 24,
  saturation: 100,
  lightness: 50,
  withThumbIndicator: true,
} as const

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>(
  (_, { size, thickness, thumbSize, saturation, lightness }) => {
    const stops = Array.from(
      { length: 13 },
      (_stop, index) => `hsl(${index * 30}, ${saturation}%, ${lightness}%)`,
    ).join(', ')

    return {
      root: {
        '--cw-size': rem(size),
        '--cw-thickness': rem(thickness),
        '--cw-thumb-size': rem(thumbSize),
        '--cw-ring-background': `conic-gradient(from 0deg, ${stops})`,
      },
    }
  },
)

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { computed, ref, useAttrs } from 'vue'
import { assignRef, useRadialMove, useUncontrolled } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../core'
import { getLastRadialStep, stepRadialValue } from '../AngleSlider/step-radial-value'
import type { ColorWheelEmits, ColorWheelOwnProps } from './ColorWheel.types'
import classes from './ColorWheel.module.css'

defineOptions({
  name: 'ColorWheel',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<ColorWheelOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  step: undefined,
  modelValue: undefined,
  defaultValue: undefined,
  size: undefined,
  thickness: undefined,
  thumbSize: undefined,
  saturation: undefined,
  lightness: undefined,
  withThumbIndicator: undefined,
  disabled: undefined,
  hiddenInputProps: undefined,
  name: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

const emit = defineEmits<ColorWheelEmits>()

const attrs = useAttrs()
const props = useProps('ColorWheel', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'ColorWheel',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  varsResolver,
  unstyled: props.unstyled,
})

const thumbAttrs = computed(() => ({
  'aria-label': attrs['aria-label'] as string | undefined,
  'aria-labelledby': attrs['aria-labelledby'] as string | undefined,
  'aria-describedby': attrs['aria-describedby'] as string | undefined,
  tabindex: (attrs.tabindex ?? attrs.tabIndex) as number | string | undefined,
}))

const rootAttrs = computed(() => {
  const {
    'aria-label': _label,
    'aria-labelledby': _labelledBy,
    'aria-describedby': _describedBy,
    tabindex: _tabindex,
    tabIndex: _tabIndex,
    ...others
  } = attrs
  return others
})

const rootElement = ref<Element | null>(null)
const thumbElement = ref<HTMLElement | null>(null)

const [value, setValue] = useUncontrolled<number>({
  value: () => props.modelValue,
  defaultValue: props.defaultValue,
  finalValue: 0,
  onChange: (next) => {
    emit('update:modelValue', next)
    emit('change', next)
  },
})

const update = (next: number) => {
  if (rootElement.value && !props.disabled) {
    setValue(next)
  }
}

const radialMove = useRadialMove(update, {
  step: () => props.step,
  onChangeEnd: (next: number) => {
    if (!props.disabled) {
      emit('change-end', next)
    }
  },
  onScrubStart: () => emit('scrub-start'),
  onScrubEnd: () => emit('scrub-end'),
})

const focusThumb = () => {
  if (!props.disabled) {
    thumbElement.value?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  }
}

const handleMouseDownCapture = (event: MouseEvent) => {
  if (!props.disabled) {
    event.preventDefault()
  }
  focusThumb()
}

const handleKeyDown = (event: KeyboardEvent) => {
  if (props.disabled) {
    return
  }

  const supportedKeys = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Home', 'End']

  if (!supportedKeys.includes(event.key)) {
    return
  }

  event.preventDefault()

  const step = props.step!
  let nextValue = value.value

  if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    nextValue = stepRadialValue(value.value, step, -1)
  }

  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    nextValue = stepRadialValue(value.value, step, 1)
  }

  if (event.key === 'Home') {
    nextValue = 0
  }

  if (event.key === 'End') {
    nextValue = getLastRadialStep(step)
  }

  setValue(nextValue)
  emit('change-end', nextValue)
}

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  radialMove.ref(node as HTMLElement | null)
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    v-bind="{ ...rootAttrs, ...getStyles('root', { focusable: true }) }"
    :mod="[{ disabled: props.disabled }, props.mod]"
    @mousedown.capture="handleMouseDownCapture"
    @touchstart.capture.passive="focusThumb"
  >
    <div
      ref="thumbElement"
      :tabindex="thumbAttrs.tabindex ?? (props.disabled ? -1 : 0)"
      role="slider"
      :aria-valuemax="360"
      :aria-valuemin="0"
      :aria-valuenow="value"
      :aria-valuetext="`${value}°`"
      :aria-label="thumbAttrs['aria-label']"
      :aria-labelledby="thumbAttrs['aria-labelledby']"
      :aria-describedby="thumbAttrs['aria-describedby']"
      :aria-disabled="props.disabled"
      :data-hidden="!props.withThumbIndicator || undefined"
      v-bind="
        getStyles('thumb', {
          style: {
            backgroundColor: `hsl(${value}, ${props.saturation}%, ${props.lightness}%)`,
            transform: `rotate(${value}deg) translateY(calc(-1 * var(--cw-thumb-offset)))`,
          },
        })
      "
      @keydown="handleKeyDown"
    />
    <input type="hidden" :name="props.name" :value="value" v-bind="props.hiddenInputProps" />
  </Box>
</template>
