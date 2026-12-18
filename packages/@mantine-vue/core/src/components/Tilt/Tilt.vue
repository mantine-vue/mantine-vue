<script lang="ts">
import { createVarsResolver, getRadius, rem } from '../../core'

/** Module scope: created once, not per component instance. */
const varsResolver = createVarsResolver<any>((_, { perspective, radius }) => ({
  root: {
    '--tilt-perspective': rem(perspective),
    '--tilt-radius': radius === undefined ? undefined : getRadius(radius),
  },
}))

const defaultProps = {
  maxRotate: 15,
  perspective: 1000,
  transitionDuration: 150,
  trackWindow: false,
  resetOnLeave: true,
  withGlare: false,
} as const

export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { computed, ref, useAttrs } from 'vue'
import { assignRef, clamp, useReducedMotion, useTilt } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../core'
import { provideTiltContext } from './Tilt.context'
import type { TiltOwnProps, TiltSlots } from './Tilt.types'
import classes from './Tilt.module.css'

defineOptions({
  name: 'Tilt',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<TiltOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  radius: undefined,
  maxRotate: undefined,
  perspective: undefined,
  transitionDuration: undefined,
  resetTransitionDuration: undefined,
  trackWindow: undefined,
  resetOnLeave: undefined,
  withGlare: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

defineSlots<TiltSlots>()

const attrs = useAttrs()

const props = useProps('Tilt', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'Tilt',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  varsResolver,
  unstyled: props.unstyled,
})

const toEdgeRatio = (value: number) => clamp(value * 2, -1, 1)

const reduceMotion = useReducedMotion()
const {
  ref: tiltRef,
  roll,
  tilt,
} = useTilt<HTMLDivElement>({
  trackWindow: () => props.trackWindow,
  resetOnLeave: () => props.resetOnLeave,
})

const activeRoll = computed(() => (reduceMotion.value ? 0 : toEdgeRatio(roll.value)))
const activeTilt = computed(() => (reduceMotion.value ? 0 : toEdgeRatio(tilt.value)))

const transition = computed(() => {
  const isNeutral = activeRoll.value === 0 && activeTilt.value === 0
  const duration = isNeutral
    ? (props.resetTransitionDuration ?? props.transitionDuration! * 2)
    : props.transitionDuration
  return `transform ${duration}ms ease-out`
})

provideTiltContext({
  getStyles,
  get roll() {
    return activeRoll.value
  },
  get tilt() {
    return activeTilt.value
  },
  get transition() {
    return transition.value
  },
})

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  tiltRef.value = node as HTMLDivElement | null
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    v-bind="{ ...attrs, ...getStyles('root') }"
    :mod="[{ 'track-window': props.trackWindow, glare: props.withGlare }, props.mod]"
  >
    <div
      v-bind="
        getStyles('content', {
          style: {
            transform: `rotateX(${activeRoll * props.maxRotate!}deg) rotateY(${activeTilt * props.maxRotate!}deg)`,
            transition,
          },
        })
      "
    >
      <slot />
      <div
        v-if="props.withGlare"
        v-bind="
          getStyles('glare', {
            style: {
              '--tilt-glare-transform': `translate(${activeTilt * 28}%, ${-activeRoll * 28}%)`,
              '--tilt-glare-transition': transition,
            },
          })
        "
      />
    </div>
  </Box>
</template>
