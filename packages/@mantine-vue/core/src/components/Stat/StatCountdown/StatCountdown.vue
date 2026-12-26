<script lang="ts">
const defaultProps = { format: 'HH:mm:ss' } as const

function getInitialRemaining(value: number | Date | undefined) {
  if (value === undefined) {
    return 0
  }

  const remaining = new Date(value).getTime() - Date.now()
  return Number.isNaN(remaining) ? 0 : Math.max(0, remaining)
}
</script>

<script setup lang="ts">
import { computed, h, useAttrs } from 'vue'
import { useCountdown, useMounted } from '@mantine-vue/hooks'
import { useProps, useReactiveSlots } from '../../../core'
import { formatCountdown, hasFractionToken } from '../format-countdown'
import Stat from '../Stat.vue'
import { StatIcon } from '../StatIcon/StatIcon'
import { StatLabel } from '../StatLabel/StatLabel'
import { StatValue } from '../StatValue/StatValue'
import type {
  StatCountdownEmits,
  StatCountdownOwnProps,
  StatCountdownSlots,
} from './StatCountdown.types'

defineOptions({ name: 'StatCountdown', inheritAttrs: false })

const rawProps = withDefaults(defineProps<StatCountdownOwnProps>(), {
  value: undefined,
  format: undefined,
  label: undefined,
  prefix: undefined,
  suffix: undefined,
  color: undefined,
  icon: undefined,
  size: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})
const emit = defineEmits<StatCountdownEmits>()
defineSlots<StatCountdownSlots>()

const attrs = useAttrs()
const slots = useReactiveSlots()
const props = useProps(['Stat', 'StatCountdown'], defaultProps, rawProps)

const mounted = useMounted()
const countdown = useCountdown({
  targetDate: () => props.value,
  interval: () => (hasFractionToken(props.format!) ? Math.ceil(1000 / 30) : 1000),
  onTick: (remaining) => emit('tick', remaining),
  onComplete: () => emit('finish'),
})

const remaining = computed(() =>
  mounted.value ? countdown.count.value : getInitialRemaining(props.value),
)

const renderContent = (content: unknown) =>
  typeof content === 'string' ? content : (content as any)

const renderCountdown = () =>
  h(
    Stat,
    {
      ...attrs,
      size: props.size,
      mod: props.mod,
      classNames: props.classNames,
      styles: props.styles,
      vars: props.vars,
    },
    () => [
      slots.icon || props.icon != null
        ? h(StatIcon, null, () => (slots.icon ? slots.icon() : renderContent(props.icon)))
        : null,
      slots.label || props.label != null
        ? h(StatLabel, null, () => (slots.label ? slots.label() : renderContent(props.label)))
        : null,
      h(
        StatValue,
        { prefix: props.prefix, suffix: props.suffix, c: props.color, 'aria-live': 'off' },
        {
          default: () =>
            h(
              'span',
              { 'data-allow-mismatch': 'text' },
              formatCountdown(remaining.value, props.format!),
            ),
          ...(slots.prefix ? { prefix: slots.prefix } : {}),
          ...(slots.suffix ? { suffix: slots.suffix } : {}),
        },
      ),
    ],
  )
</script>

<template>
  <component :is="renderCountdown" />
</template>
