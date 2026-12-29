<script lang="ts">
import { createVarsResolver, getRadius, getSize, getThemeColor, rem } from '../../../core'

/**
 * `label` and `scale` default to functions. They are resolved by `useProps`, never by
 * `withDefaults`, which would treat a function default as a prop *factory* and call it.
 */
const defaultProps = {
  min: 0,
  max: 100,
  step: 1,
  minRange: 10,
  maxRange: Infinity,
  pushOnOverlap: true,
  marks: [],
  label: (value: number) => value,
  showLabelOnHover: true,
  scale: (value: number) => value,
  size: 'md',
  radius: 'xl',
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
import { computed, ref, useAttrs, watch, type VNodeChild } from 'vue'
import { assignRef, useMove, useUncontrolled } from '@mantine-vue/hooks'
import { useDirection, useProps, useReactiveSlots, useStyles, toMountableNode } from '../../../core'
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
import type {
  RangeSliderEmits,
  RangeSliderOwnProps,
  RangeSliderSlots,
  RangeSliderValue,
} from './RangeSlider.types'
import classes from '../Slider.module.css'

defineOptions({
  name: 'RangeSlider',
  inheritAttrs: false,
})

// Intentionally undefined to preserve downstream defaults.
const rawProps = withDefaults(defineProps<RangeSliderOwnProps & RootRefProps<Element>>(), {
  modelValue: undefined,
  defaultValue: undefined,
  label: undefined,
  labelAlwaysOn: false,
  showLabelOnHover: undefined,
  pushOnOverlap: undefined,
  disabled: false,
  inverted: false,
  restrictToMarks: false,
  unstyled: false,
})

const emit = defineEmits<RangeSliderEmits>()

function getThumbLabel(index: number) {
  const own = index === 0 ? props.thumbFromLabel : props.thumbToLabel
  return own ?? (Array.isArray(props.thumbLabel) ? props.thumbLabel[index] : props.thumbLabel)
}

defineSlots<RangeSliderSlots>()

const slots = useReactiveSlots()
const attrs = useAttrs()

const props = useProps('RangeSlider', defaultProps as any, rawProps) as any

const direction = useDirection()
const activeThumb = ref(0)
const focused = ref(0)
const hovered = ref(false)

const [current, setCurrent] = useUncontrolled<RangeSliderValue>({
  value: () => props.modelValue,
  defaultValue: props.defaultValue,
  finalValue: [props.min, props.max],
  onChange: (value) => {
    emit('update:modelValue', value)
    emit('change', value)
  },
})

/** Read synchronously by `onScrubEnd`, which runs outside the reactive update. */
const valueRef = ref<RangeSliderValue>([...current.value])
watch(current, (value) => {
  valueRef.value = [...value]
})

const largeStepValue = computed(() => props.largeStep ?? props.step * 10)
const domain = computed(() => props.domain ?? ([props.min, props.max] as RangeSliderValue))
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
      props.minRange,
      props.maxRange,
    ),
)

const getStyles = useStyles({
  name: 'RangeSlider',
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

function setRangedValue(value: number, index: number, end = false) {
  if (props.disabled) {
    return
  }

  const next = [...valueRef.value] as RangeSliderValue

  if (props.restrictToMarks && props.marks?.length) {
    const marks = props.marks as SliderMark[]
    const sortedMarks = [...marks].sort((a, b) => a.value - b.value)
    const closest = findClosest(
      value,
      marks.map((mark: SliderMark) => mark.value),
    )
    const currentValue = next[index]
    const otherIndex = index === 0 ? 1 : 0
    next[index] = closest

    if (closest === sortedMarks[sortedMarks.length - 1].value && next[otherIndex] === closest) {
      next[index] = currentValue
    } else if (closest === sortedMarks[0].value && next[otherIndex] === closest) {
      next[index] = currentValue
    } else if (closest === next[otherIndex]) {
      next[otherIndex] =
        currentValue > next[otherIndex]
          ? getPreviousMarkValue(closest, marks)
          : getNextMarkValue(closest, marks)
    }
  } else {
    const { minRange, maxRange } = props
    const otherValue = next[1 - index]
    const rangeLimit = otherValue + (index === 0 ? -maxRange : maxRange)
    const tolerance = Number.EPSILON * Math.max(Math.abs(value), Math.abs(otherValue))
    const clampedValue = clamp(
      Math.abs(value - rangeLimit) <= tolerance ? rangeLimit : value,
      minValue.value,
      maxValue.value,
    )
    const roundedRange = getFloatingValue(minRange, precision.value)
    const pushRange = roundedRange < minRange ? roundedRange + 10 ** -precision.value : roundedRange
    next[index] = clampedValue

    // `pushOnOverlap` moves the other thumb out of the way; otherwise this one stops.
    if (index === 0) {
      if (clampedValue > next[1] - (minRange - 0.000000001)) {
        if (props.pushOnOverlap) {
          next[1] = Math.min(clampedValue + pushRange, maxValue.value)
          next[0] = Math.max(minValue.value, next[1] - pushRange)
        } else {
          next[index] = valueRef.value[index]
        }
      }

      if (clampedValue < rangeLimit) {
        if (props.pushOnOverlap) next[1] = clampedValue + maxRange
        else next[index] = valueRef.value[index]
      }
    }

    if (index === 1) {
      if (clampedValue < next[0] + minRange) {
        if (props.pushOnOverlap) {
          next[0] = Math.max(clampedValue - pushRange, minValue.value)
          next[1] = Math.min(maxValue.value, next[0] + pushRange)
        } else {
          next[index] = valueRef.value[index]
        }
      }

      if (clampedValue > rangeLimit) {
        if (props.pushOnOverlap) next[0] = clampedValue - maxRange
        else next[index] = valueRef.value[index]
      }
    }
  }

  next[0] = getFloatingValue(next[0], precision.value)
  next[1] = getFloatingValue(next[1], precision.value)
  next.sort((a, b) => a - b)

  setCurrent(next)
  valueRef.value = next

  if (end) {
    emit('change-end', next)
  }
}

/** Snaps a pointer position, given as a fraction of the track, to the step grid. */
function setFromPosition(position: number) {
  const value = getChangeValue({
    value: position,
    min: domain.value[0],
    max: domain.value[1],
    step: props.step,
    precision: precision.value,
  })
  setRangedValue(value, activeThumb.value)
}

const move = useMove<HTMLDivElement>(
  ({ x, y }) => setFromPosition(props.orientation === 'vertical' ? 1 - y : x),
  { onScrubEnd: () => !props.disabled && emit('change-end', valueRef.value) },
  direction.dir.value,
)

function onThumbKeydown(index: number, event: KeyboardEvent) {
  const isPageKey = event.key === 'PageUp' || event.key === 'PageDown'
  const isRtl = direction.dir.value === 'rtl'
  const increase =
    event.key === 'ArrowUp' ||
    event.key === 'PageUp' ||
    event.key === (isRtl ? 'ArrowLeft' : 'ArrowRight')
  const decrease =
    event.key === 'ArrowDown' ||
    event.key === 'PageDown' ||
    event.key === (isRtl ? 'ArrowRight' : 'ArrowLeft')

  if (props.disabled || (!increase && !decrease)) {
    return
  }

  event.preventDefault()

  const currentValue = valueRef.value[index]
  const next = props.restrictToMarks
    ? increase
      ? getNextMarkValue(currentValue, props.marks)
      : getPreviousMarkValue(currentValue, props.marks)
    : currentValue +
      (increase ? 1 : -1) * (isPageKey || event.shiftKey ? largeStepValue.value : props.step)

  // Keyboard steps are added to the current value as is, without snapping it to the step grid.
  const value = getFloatingValue(clamp(next, minValue.value, maxValue.value), precision.value)
  setRangedValue(value, index, true)
}

const positions = computed(
  () =>
    current.value.map((value) =>
      getPosition({ value, min: domain.value[0], max: domain.value[1] }),
    ) as RangeSliderValue,
)

/** Picks the thumb nearest the press so dragging starts from the expected one. */
function onTrackPressCapture(event: MouseEvent | TouchEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const { clientX, clientY } = 'touches' in event ? event.touches[0] : event
  const trackPosition =
    props.orientation === 'vertical'
      ? (rect.bottom - clientY) / rect.height
      : (direction.dir.value === 'rtl' ? rect.right - clientX : clientX - rect.left) / rect.width

  const midpoint = (positions.value[0] + positions.value[1]) / 2
  activeThumb.value = trackPosition * 100 > midpoint ? 1 : 0
}

const containerProps = computed(() => ({
  ref: (node: any) => move.ref(node?.$el ?? node),
  onMouseenter: () => {
    hovered.value = true
  },
  onMouseleave: () => {
    hovered.value = false
  },
  onMousedownCapture: onTrackPressCapture,
  onTouchstartCapture: onTrackPressCapture,
}))

function scaledAt(index: number) {
  return props.scale(current.value[index])
}

/**
 * An explicitly passed `label` wins; otherwise the scoped slot is tried before falling
 * back to the default `label` function. `rawProps` rather than `props` is what
 * distinguishes "set by the consumer" from "supplied by `defaultProps`".
 */
function labelAt(index: number) {
  const value = scaledAt(index)

  if (rawProps.label !== undefined) {
    return typeof props.label === 'function' ? props.label(value) : props.label
  }

  return (
    slots.label?.({ value, index }) ??
    (typeof props.label === 'function' ? props.label(value) : props.label)
  )
}

/** Stable functional component: thumb content is arbitrary renderable content. */
const renderThumbChildren = (index: number) => () =>
  toMountableNode(
    (props.thumbChildren !== undefined
      ? props.thumbChildren[index]
      : slots.thumbChildren?.({ index })) as VNodeChild,
  )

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
      :offset="positions[0]"
      :marks-offset="current[0]"
      :filled="positions[1] - positions[0]"
      :marks="props.marks"
      :min="domain[0]"
      :max="domain[1]"
      :value="current[1]"
      :disabled="props.disabled"
      :inverted="props.inverted"
      :container-props="containerProps"
    >
      <Thumb
        v-for="index in [0, 1]"
        :key="index"
        v-bind="props.thumbProps?.(index)"
        :max="props.max"
        :min="props.min"
        :value="scaledAt(index)"
        :position="positions[index]"
        :dragging="move.active.value && activeThumb === index"
        :label="labelAt(index)"
        :label-always-on="props.labelAlwaysOn"
        :thumb-label="getThumbLabel(index)"
        :thumb-value-text="props.thumbValueText"
        :show-label-on-hover="props.showLabelOnHover"
        :is-hovered="hovered"
        :disabled="props.disabled"
        :orientation="props.orientation"
        @mousedown="activeThumb = index"
        @focus="focused = index"
        @keydown="onThumbKeydown(index, $event)"
      >
        <component :is="renderThumbChildren(index)" />
      </Thumb>
    </Track>

    <input
      type="hidden"
      :name="props.name ? `${props.name}_from` : undefined"
      :value="current[0]"
      v-bind="props.hiddenInputProps"
    />
    <input
      type="hidden"
      :name="props.name ? `${props.name}_to` : undefined"
      :value="current[1]"
      v-bind="props.hiddenInputProps"
    />
  </SliderRoot>
</template>
