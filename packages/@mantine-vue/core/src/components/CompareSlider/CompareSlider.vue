<script lang="ts">
const defaultProps = {
  orientation: 'horizontal',
  defaultPosition: 50,
  withHandle: true,
  changePositionOnHover: false,
  keyboardStep: 5,
  transition: false,
} as const
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { computed, ref, useAttrs, useSlots } from 'vue'
import { assignRef, clamp, useMove, useUncontrolled } from '@mantine-vue/hooks'
import { Box, useProps, useStyles } from '../../core'
import CompareSliderHandleIcon from './CompareSliderHandleIcon.vue'
import type {
  CompareSliderEmits,
  CompareSliderOwnProps,
  CompareSliderSlots,
} from './CompareSlider.types'
import classes from './CompareSlider.module.css'

defineOptions({
  name: 'CompareSlider',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<CompareSliderOwnProps & RootRefProps<Element>>(), {
  rootRef: undefined,
  orientation: undefined,
  position: undefined,
  defaultPosition: undefined,
  withHandle: undefined,
  changePositionOnHover: undefined,
  keyboardStep: undefined,
  transition: undefined,
  disabled: undefined,
  mod: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

const emit = defineEmits<CompareSliderEmits>()
defineSlots<CompareSliderSlots>()

const attrs = useAttrs()
const slots = useSlots()
const props = useProps('CompareSlider', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'CompareSlider',
  classes,
  props,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  unstyled: props.unstyled,
})

/** Accessible name, description and tab order belong to the slider handle */
const handleAttrs = computed(() => ({
  'aria-label': attrs['aria-label'] as string | undefined,
  'aria-labelledby': attrs['aria-labelledby'] as string | undefined,
  'aria-describedby': attrs['aria-describedby'] as string | undefined,
  tabindex: attrs.tabindex ?? attrs.tabIndex,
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

const [currentPosition, setPosition] = useUncontrolled<number>({
  value: () => props.position,
  defaultValue: props.defaultPosition,
  finalValue: 50,
  onChange: (value) => {
    emit('update:position', value)
    emit('positionChange', value)
  },
})

const { ref: moveRef, active } = useMove(({ x, y }) => {
  if (!props.disabled) {
    setPosition((props.orientation === 'vertical' ? y : x) * 100)
  }
})

const handleElement = ref<HTMLElement | null>(null)

const transitionDuration = computed(() =>
  typeof props.transition === 'number' ? props.transition : props.transition ? 150 : 0,
)
const applyTransition = computed(() => !active.value && !props.changePositionOnHover)

const focusHandle = () => {
  if (!props.disabled) {
    handleElement.value?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  }
}

const handleMouseMove = (event: MouseEvent) => {
  if (!props.changePositionOnHover || props.disabled || active.value) {
    return
  }

  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const value =
    props.orientation === 'vertical'
      ? (event.clientY - rect.top) / rect.height
      : (event.clientX - rect.left) / rect.width

  setPosition(clamp(value * 100, 0, 100))
}

const handleKeyDown = (event: KeyboardEvent) => {
  if (props.disabled) {
    return
  }

  const decreaseKeys =
    props.orientation === 'vertical' ? ['ArrowUp', 'ArrowLeft'] : ['ArrowLeft', 'ArrowDown']
  const increaseKeys =
    props.orientation === 'vertical' ? ['ArrowDown', 'ArrowRight'] : ['ArrowRight', 'ArrowUp']

  const position = currentPosition.value
  let newPosition = position

  if (decreaseKeys.includes(event.key)) {
    newPosition = clamp(position - props.keyboardStep!, 0, 100)
  } else if (increaseKeys.includes(event.key)) {
    newPosition = clamp(position + props.keyboardStep!, 0, 100)
  } else if (event.key === 'Home') {
    newPosition = 0
  } else if (event.key === 'End') {
    newPosition = 100
  } else {
    return
  }

  event.preventDefault()
  setPosition(newPosition)
}

const roundedPosition = computed(() => Math.round(currentPosition.value))

const rootElement = ref<Element | null>(null)

const setRootRef = (node: Element | null) => {
  rootElement.value = node
  moveRef(node)
  assignRef(props.rootRef, node)
}

defineExpose({ rootElement })
</script>

<template>
  <Box
    :rootRef="setRootRef"
    v-bind="{
      ...rootAttrs,
      ...getStyles('root', {
        style: {
          '--compare-position': `${currentPosition}%`,
          '--compare-transition-duration': applyTransition ? `${transitionDuration}ms` : '0ms',
        },
      }),
    }"
    :mod="[{ orientation: props.orientation, disabled: props.disabled }, props.mod]"
    @mousemove="handleMouseMove"
    @mousedown.capture="focusHandle"
    @touchstart.capture.passive="focusHandle"
  >
    <div v-bind="getStyles('after')"><slot name="after" /></div>
    <div v-bind="getStyles('before')"><slot name="before" /></div>

    <div v-bind="getStyles('divider')">
      <div
        ref="handleElement"
        v-bind="getStyles('handle', { focusable: true })"
        role="slider"
        :tabindex="
          props.disabled ? -1 : ((handleAttrs.tabindex as number | string | undefined) ?? 0)
        "
        :aria-label="handleAttrs['aria-label']"
        :aria-labelledby="handleAttrs['aria-labelledby']"
        :aria-describedby="handleAttrs['aria-describedby']"
        :aria-orientation="props.orientation"
        :aria-valuemin="0"
        :aria-valuemax="100"
        :aria-valuenow="roundedPosition"
        :aria-valuetext="`${roundedPosition}%`"
        :aria-disabled="props.disabled || undefined"
        :data-hidden="!props.withHandle || undefined"
        :data-custom="slots.handle ? true : undefined"
        @keydown="handleKeyDown"
      >
        <slot name="handle"><CompareSliderHandleIcon /></slot>
      </div>
    </div>
  </Box>
</template>
