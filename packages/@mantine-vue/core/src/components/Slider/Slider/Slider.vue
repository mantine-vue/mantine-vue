<script lang="ts">
import { createVarsResolver, getRadius, getSize, getThemeColor, rem } from '../../../core'

/**
 * `label` and `scale` default to functions. They are resolved by `useProps`, never by
 * `withDefaults`, which would treat a function default as a prop *factory* and call it.
 */
const defaultProps = {
  radius: 'xl',
  min: 0,
  max: 100,
  step: 1,
  marks: [],
  label: (value: number) => value,
  thumbLabel: '',
  showLabelOnHover: true,
  scale: (value: number) => value,
  size: 'md',
  orientation: 'horizontal',
} as const

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((theme, { size, color, thumbSize, radius }) => ({
  root: {
    '--slider-size': getSize(size, 'slider-size'),
    '--slider-color': color ? getThemeColor(color, theme) : undefined,
    '--slider-radius': radius === undefined ? undefined : getRadius(radius),
    '--slider-thumb-size':
      thumbSize !== undefined ? rem(thumbSize) : 'calc(var(--slider-size) * 2)',
  },
}))

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../../core'
import { computed, ref, useAttrs, watch } from 'vue'
import { assignRef, useMove, useUncontrolled } from '@mantine-vue/hooks'
import {
  resolveNode,
  useDirection,
  useProps,
  useReactiveSlots,
  useStyles,
  toMountableNode,
} from '../../../core'
import { provideSliderContext } from '../Slider.context'
import type { SliderMark } from '../SliderMark'
import { SliderRoot } from '../SliderRoot/SliderRoot'
import { Thumb } from '../Thumb/Thumb'
import { Track } from '../Track/Track'
import {
  clamp,
  findClosest,
  getChangeValue,
  getFloatingValue,
  getNextMarkValue,
  getPosition,
  getPrecision,
  getPreviousMarkValue,
} from '../utils/slider-utils'
import type { SliderEmits, SliderOwnProps, SliderSlots } from './Slider.types'
import classes from '../Slider.module.css'

defineOptions({
  name: 'Slider',
  inheritAttrs: false,
})

// Intentionally undefined to preserve downstream defaults.
const rawProps = withDefaults(defineProps<SliderOwnProps & RootRefProps<Element>>(), {
  modelValue: undefined,
  defaultValue: undefined,
  label: undefined,
  thumbChildren: undefined,
  labelAlwaysOn: false,
  showLabelOnHover: undefined,
  disabled: false,
  inverted: false,
  restrictToMarks: false,
  unstyled: false,
})

const emit = defineEmits<SliderEmits>()

defineSlots<SliderSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()

const props = useProps('Slider', defaultProps as any, rawProps) as any

const direction = useDirection()
const hovered = ref(false)
const thumb = ref<HTMLElement | null>(null)

const [current, setCurrent] = useUncontrolled<number>({
  value: () => {
    const controlledValue = props.modelValue
    return controlledValue === undefined ? undefined : clamp(controlledValue, props.min, props.max)
  },
  defaultValue:
    props.defaultValue === undefined ? undefined : clamp(props.defaultValue, props.min, props.max),
  finalValue: clamp(0, props.min, props.max),
  onChange: (value) => {
    emit('update:modelValue', value)
    emit('change', value)
  },
})

/** Read synchronously by `onScrubEnd`, which runs outside the reactive update. */
const valueRef = ref(current.value)
watch(current, (value) => {
  valueRef.value = value
})

const largeStepValue = computed(() => props.largeStep ?? props.step * 10)
const domain = computed(() => props.domain ?? ([props.min, props.max] as [number, number]))
const minValue = computed(() => Math.max(props.min, domain.value[0]))
const maxValue = computed(() => Math.min(props.max, domain.value[1]))
const precision = computed(
  () =>
    props.precision ??
    getPrecision(
      props.step,
      props.largeStep ?? 0,
      minValue.value,
      maxValue.value,
      domain.value[0],
      domain.value[1],
    ),
)

const getStyles = useStyles({
  name: 'Slider',
  props,
  classes,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  unstyled: props.unstyled,
  varsResolver,
})

provideSliderContext({ getStyles })

function update(raw: number, end = false) {
  if (props.disabled) {
    return
  }

  let next = getChangeValue({
    value: raw,
    min: domain.value[0],
    max: domain.value[1],
    step: props.step,
    precision: precision.value,
  })

  if (props.restrictToMarks) {
    next = findClosest(
      next,
      props.marks.map((mark: SliderMark) => mark.value),
    )
  }

  next = getFloatingValue(clamp(next, minValue.value, maxValue.value), precision.value)
  setCurrent(next)
  valueRef.value = next

  if (end) {
    emit('change-end', next)
  }
}

const move = useMove<HTMLDivElement>(
  ({ x, y }) => update(props.orientation === 'vertical' ? 1 - y : x),
  { onScrubEnd: () => !props.disabled && emit('change-end', valueRef.value) },
  direction.dir.value,
)

function onKeydown(event: KeyboardEvent) {
  if (props.disabled) {
    return
  }

  // `PageUp`/`PageDown` always move by the large step and are not mirrored in RTL.
  const isPageKey = event.key === 'PageUp' || event.key === 'PageDown'
  const increase =
    event.key === 'PageUp' ||
    event.key === 'ArrowUp' ||
    (event.key === 'ArrowRight' && direction.dir.value === 'ltr') ||
    (event.key === 'ArrowLeft' && direction.dir.value === 'rtl')
  const decrease =
    event.key === 'PageDown' ||
    event.key === 'ArrowDown' ||
    (event.key === 'ArrowLeft' && direction.dir.value === 'ltr') ||
    (event.key === 'ArrowRight' && direction.dir.value === 'rtl')

  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    thumb.value?.focus()
    const marks = props.restrictToMarks && props.marks?.length ? props.marks : null
    const sortedMarks = marks ? [...marks].sort((a, b) => a.value - b.value) : null
    const next = sortedMarks
      ? event.key === 'Home'
        ? sortedMarks[0].value
        : sortedMarks[sortedMarks.length - 1].value
      : event.key === 'Home'
        ? minValue.value
        : maxValue.value
    setCurrent(next)
    valueRef.value = next
    emit('change-end', next)
    return
  }

  if (!increase && !decrease) {
    return
  }

  event.preventDefault()

  const delta = isPageKey || event.shiftKey ? largeStepValue.value : props.step
  const next = props.restrictToMarks
    ? increase
      ? getNextMarkValue(current.value, props.marks)
      : getPreviousMarkValue(current.value, props.marks)
    : current.value + (increase ? delta : -delta)

  // Keyboard steps are added to the current value as is, without snapping it to the step grid.
  const value = getFloatingValue(clamp(next, minValue.value, maxValue.value), precision.value)
  setCurrent(value)
  valueRef.value = value
  emit('change-end', value)
}

const position = computed(() =>
  getPosition({ value: current.value, min: domain.value[0], max: domain.value[1] }),
)

const scaled = computed(() => props.scale(current.value))

/**
 * An explicitly passed `label` wins; otherwise the scoped slot is tried before falling
 * back to the default `label` function. `rawProps` rather than `props` is what
 * distinguishes "set by the consumer" from "supplied by `defaultProps`".
 */
const label = computed(() => {
  if (rawProps.label !== undefined) {
    return typeof props.label === 'function' ? props.label(scaled.value) : props.label
  }

  return (
    slots.label?.({ value: scaled.value }) ??
    (typeof props.label === 'function' ? props.label(scaled.value) : props.label)
  )
})

const start = computed(() =>
  typeof props.startPointValue === 'number' && !props.inverted
    ? getPosition({ value: props.startPointValue, min: domain.value[0], max: domain.value[1] })
    : 0,
)

const containerProps = computed(() => ({
  ref: (node: any) => move.ref(node?.$el ?? node),
  onMouseenter: () => {
    hovered.value = true
  },
  onMouseleave: () => {
    hovered.value = false
  },
}))

function setThumbRef(node: any) {
  thumb.value = node?.$el ?? node
}

const thumbChildren = computed(() => resolveNode(props.thumbChildren, slots.thumbChildren))
const renderThumbChildren = () => toMountableNode(thumbChildren.value)

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <SliderRoot
    :root-ref="setRootRef"
    v-bind="attrs"
    :size="props.size"
    :disabled="props.disabled"
    :orientation="props.orientation"
  >
    <Track
      :filled="Math.abs(position - start)"
      :offset="Math.min(position, start)"
      :marks="props.marks"
      :min="domain[0]"
      :max="domain[1]"
      :value="current"
      :disabled="props.disabled"
      :inverted="props.inverted"
      :start-point-value="props.startPointValue"
      :container-props="containerProps"
    >
      <Thumb
        :ref="setThumbRef"
        v-bind="props.thumbProps"
        :max="props.max"
        :min="props.min"
        :value="scaled"
        :position="position"
        :dragging="move.active.value"
        :label="label"
        :label-transition-props="props.labelTransitionProps"
        :label-always-on="props.labelAlwaysOn"
        :thumb-label="props.thumbLabel"
        :thumb-value-text="props.thumbValueText"
        :show-label-on-hover="props.showLabelOnHover"
        :is-hovered="hovered"
        :disabled="props.disabled"
        :orientation="props.orientation"
        @keydown="onKeydown"
      >
        <component :is="renderThumbChildren" />
      </Thumb>
    </Track>

    <input type="hidden" :name="props.name" :value="scaled" v-bind="props.hiddenInputProps" />
  </SliderRoot>
</template>
