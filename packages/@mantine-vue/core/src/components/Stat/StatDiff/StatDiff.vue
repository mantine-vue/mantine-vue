<script lang="ts">
import type { StatDiffDirection, StatDiffLabels } from './StatDiff.types'

const defaultProps = { withIcon: true } as const

const defaultLabels: Required<StatDiffLabels> = {
  increase: 'increase',
  decrease: 'decrease',
  neutral: 'no change',
}

function getDiffDirection(value: number | undefined): StatDiffDirection {
  if (value == null || !Number.isFinite(value) || value === 0) {
    return 'none'
  }

  return value > 0 ? 'up' : 'down'
}

function roundDiff(value: number) {
  const rounded = (Math.sign(value) * Math.round(Math.abs(value) * 10)) / 10
  return rounded === 0 ? 0 : rounded
}

function defaultDiffFormatter(value: number): string {
  const rounded = roundDiff(value)
  return `${rounded > 0 ? '+' : ''}${rounded}%`
}
</script>

<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { Box, useProps, useReactiveSlots } from '../../../core'
import { VisuallyHidden } from '../../VisuallyHidden'
import { useStatContext } from '../Stat.context'
import type { StatDiffOwnProps, StatDiffSlots } from './StatDiff.types'

defineOptions({ name: 'StatDiff', inheritAttrs: false })

const rawProps = withDefaults(defineProps<StatDiffOwnProps>(), {
  value: undefined,
  positiveDirection: undefined,
  formatter: undefined,
  withIcon: undefined,
  labels: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<StatDiffSlots>()

const attrs = useAttrs()
const slots = useReactiveSlots()
const props = useProps('StatDiff', defaultProps, rawProps)
const ctx = useStatContext()

const hasValue = computed(() => props.value != null && Number.isFinite(props.value))
const positiveDirection = computed<StatDiffDirection>(
  () => rawProps.positiveDirection ?? ctx.positiveDirection ?? props.positiveDirection ?? 'up',
)
const direction = computed(() => {
  const usesDefaultFormatter = !slots.default && !props.formatter
  return getDiffDirection(
    usesDefaultFormatter && hasValue.value ? roundDiff(props.value!) : props.value,
  )
})
const sentiment = computed(() =>
  direction.value === 'none' || positiveDirection.value === 'none'
    ? 'neutral'
    : direction.value === positiveDirection.value
      ? 'positive'
      : 'negative',
)
const directionLabel = computed(() => {
  const labels = { ...defaultLabels, ...props.labels }
  return direction.value === 'up'
    ? labels.increase
    : direction.value === 'down'
      ? labels.decrease
      : labels.neutral
})

const FormattedValue = () => (props.formatter ?? defaultDiffFormatter)(props.value!)
</script>

<template>
  <Box
    :mod="[{ direction, sentiment }, props.mod]"
    v-bind="{
      ...attrs,
      ...ctx.getStyles('diff', {
        className: attrs.class,
        style: attrs.style,
        classNames: props.classNames,
        styles: props.styles,
      }),
    }"
  >
    <svg
      v-if="props.withIcon && direction !== 'none'"
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      aria-hidden="true"
      v-bind="ctx.getStyles('diffIcon', { classNames: props.classNames, styles: props.styles })"
    >
      <path
        :d="direction === 'up' ? 'M8 4 L13 11 L3 11 Z' : 'M3 5 L13 5 L8 12 Z'"
        fill="currentColor"
      />
    </svg>
    <slot
      ><bdi v-if="hasValue" dir="ltr"><FormattedValue /></bdi
    ></slot>
    <VisuallyHidden v-if="hasValue">{{ ` ${directionLabel}` }}</VisuallyHidden>
  </Box>
</template>
