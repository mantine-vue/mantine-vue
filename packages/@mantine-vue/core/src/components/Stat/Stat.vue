<script lang="ts">
import { Comment, Fragment, isVNode, Text, type VNode, type VNodeChild } from 'vue'
import { createVarsResolver, getSize } from '../../core'

const defaultProps = {
  size: 'md',
  animate: false,
  loading: false,
  withDiffIcon: true,
} as const

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((_, { size }) => ({
  root: {
    '--stat-gap': getSize(size, 'stat-gap'),
    '--stat-value-fz': getSize(size, 'stat-value-fz'),
    '--stat-label-fz': getSize(size, 'stat-label-fz'),
    '--stat-diff-fz': getSize(size, 'stat-diff-fz'),
    '--stat-icon-size': getSize(size, 'stat-icon-size'),
  },
}))

const NUMERIC_STRING_REGEX = /^[+-]?(\d+\.?\d*|\.\d+)$/

function isFormattableValue(value: number | string) {
  return typeof value === 'number' || NUMERIC_STRING_REGEX.test(value.trim())
}

function isStatIcon(node: unknown) {
  return (
    isVNode(node) &&
    typeof node.type === 'object' &&
    (node.type as { name?: string }).name === 'StatIcon'
  )
}

function collectStatParts(nodes: unknown) {
  const body: unknown[] = []
  let icon: VNode | null = null

  const walk = (list: unknown) => {
    ;(Array.isArray(list) ? list : [list]).forEach((node) => {
      if (isVNode(node) && node.type === Fragment) {
        walk(node.children)
      } else if (isStatIcon(node)) {
        icon = node as VNode
      } else if (
        node != null &&
        typeof node !== 'boolean' &&
        !(isVNode(node) && node.type === Comment) &&
        !(isVNode(node) && node.type === Text && node.children === '')
      ) {
        body.push(node)
      }
    })
  }

  walk(nodes)
  return { icon: icon as VNode | null, body }
}

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { h, ref, useAttrs } from 'vue'
import { assignRef } from '@mantine-vue/hooks'
import { Box, useProps, useReactiveSlots, useStyles, toMountableNode } from '../../core'
import { NumberFormatter } from '../NumberFormatter'
import { RollingNumber } from '../RollingNumber'
import { Skeleton } from '../Skeleton'
import { provideStatContext } from './Stat.context'
import { StatDiff } from './StatDiff/StatDiff'
import { StatIcon } from './StatIcon/StatIcon'
import { StatLabel } from './StatLabel/StatLabel'
import { StatValue } from './StatValue/StatValue'
import type { StatOwnProps, StatSlots } from './Stat.types'
import classes from './Stat.module.css'

defineOptions({ name: 'Stat', inheritAttrs: false })

const rawProps = withDefaults(defineProps<StatOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  label: undefined,
  value: undefined,
  decimalScale: undefined,
  fixedDecimalScale: undefined,
  decimalSeparator: undefined,
  thousandSeparator: undefined,
  prefix: undefined,
  suffix: undefined,
  formatter: undefined,
  diff: undefined,
  positiveDirection: undefined,
  diffFormatter: undefined,
  diffLabels: undefined,
  withDiffIcon: undefined,
  animate: undefined,
  animationDuration: undefined,
  loading: undefined,
  color: undefined,
  icon: undefined,
  size: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
defineSlots<StatSlots>()

const attrs = useAttrs()
const slots = useReactiveSlots()
const props = useProps('Stat', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'Stat',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  varsResolver,
  unstyled: props.unstyled,
})

provideStatContext({
  getStyles,
  get unstyled() {
    return props.unstyled
  },
  get positiveDirection() {
    return props.positiveDirection
  },
})

const renderValue = () => {
  const value = props.value

  if (props.loading) {
    return h(Skeleton, { width: '3.5em', flex: 'none' }, () =>
      h('span', { 'aria-hidden': 'true' }, '0000'),
    )
  }

  if (value === undefined) {
    return null
  }

  if (props.formatter) {
    return props.formatter(value)
  }

  if (typeof value === 'number' && !Number.isFinite(value)) {
    return null
  }

  if (!isFormattableValue(value)) {
    return toMountableNode(value as VNodeChild)
  }

  const formatProps = {
    decimalScale: props.decimalScale,
    fixedDecimalScale: props.fixedDecimalScale,
    decimalSeparator: props.decimalSeparator,
    thousandSeparator: props.thousandSeparator,
  }

  if (props.animate && typeof value === 'number') {
    return h(RollingNumber, {
      value,
      ...formatProps,
      animationDuration: props.animationDuration,
    })
  }

  return h(NumberFormatter, { value, ...formatProps })
}

const renderContent = (content: unknown) =>
  isVNode(content) ? toMountableNode(content) : String(content)

const renderStat = () => {
  const parts = slots.default ? collectStatParts(slots.default()) : null

  let iconNode: unknown = null
  if (parts) {
    iconNode = parts.icon
  } else if (slots.icon) {
    iconNode = h(StatIcon, null, () => slots.icon!())
  } else if (props.icon != null) {
    iconNode = h(StatIcon, null, () => renderContent(props.icon))
  }

  const showValue = props.loading || props.value !== undefined
  const showDiff = !props.loading && props.diff !== undefined && Number.isFinite(props.diff)

  const bodyContent = parts
    ? parts.body
    : [
        slots.label
          ? h(StatLabel, null, () => slots.label!())
          : props.label != null
            ? h(StatLabel, null, () => renderContent(props.label))
            : null,
        showValue
          ? h(
              StatValue,
              { prefix: props.prefix, suffix: props.suffix, c: props.color },
              {
                default: renderValue,
                ...(slots.prefix ? { prefix: slots.prefix } : {}),
                ...(slots.suffix ? { suffix: slots.suffix } : {}),
              },
            )
          : null,
        showDiff
          ? h(StatDiff, {
              value: props.diff,
              formatter: props.diffFormatter,
              withIcon: props.withDiffIcon,
              labels: props.diffLabels,
            })
          : null,
      ]

  return h(
    Box,
    {
      rootRef: setRootRef,
      ...attrs,
      ...getStyles('root'),
      mod: [{ loading: props.loading }, props.mod],
      'aria-busy': props.loading || undefined,
    },
    () => [iconNode as any, h('div', getStyles('body'), bodyContent as any)],
  )
}

const rootElement = ref<Element | null>(null)

function setRootRef(node: Element | null) {
  rootElement.value = node
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <component :is="renderStat" />
</template>
