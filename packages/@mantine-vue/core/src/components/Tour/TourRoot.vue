<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { computed, ref, shallowRef, useAttrs } from 'vue'
import { assignRef, useId } from '@mantine-vue/hooks'
import { Box, omitAttrs, useStyles } from '../../core'
import { OptionalPortal } from '../Portal'
import { defaultTourLabels, provideTourContext } from './Tour.context'
import { varsResolver } from './Tour.vue'
import { useTourState } from './use-tour-state'
import type { TourEmits, TourRootProps } from './Tour.types'
import classes from './Tour.module.css'
defineOptions({ name: 'TourRoot', inheritAttrs: false })
const props = withDefaults(defineProps<TourRootProps & RootRefProps<Element>>(), {
  active: false,
  defaultStep: 0,
  withOverlay: true,
  withOverlayInteraction: false,
  withCloseButton: true,
  withKeyboardNavigation: true,
  spotlightPadding: 8,
  spotlightRadius: 4,
  closeOnEscape: true,
  closeOnOverlayClick: false,
  withinPortal: true,
  zIndex: 10000,
  overlayColor: 'rgba(0, 0, 0, 0.5)',
  transitionProps: () => ({ duration: 200, transition: 'fade' }),
  unstyled: false,
})
const emit = defineEmits<TourEmits>()
const attrs = useAttrs()
const rootElement = ref<Element | null>(null)
const id = useId()
const registeredTitleId = ref<string | null>(null)
const registeredBodyId = ref<string | null>(null)
const targetElement = shallowRef<HTMLElement | null>(null)
const labels = computed(() => ({ ...defaultTourLabels, ...props.labels }))
const getStyles = useStyles({
  name: 'Tour',
  classes,
  props: props as any,
  attrs,
  classNames: props.classNames as any,
  styles: props.styles as any,
  vars: props.vars as any,
  unstyled: props.unstyled,
  varsResolver,
})

const { currentStep, setStep, close } = useTourState({
  active: () => props.active,
  step: () => props.step,
  defaultStep: () => props.defaultStep,
  mode: () => 'guided',
  stepsCount: () => props.stepsCount,
  closeOnEscape: () => props.closeOnEscape,
  withKeyboardNavigation: () => props.withKeyboardNavigation,
  targetElement: () => targetElement.value,
  onClose: () => emit('close'),
  onStepChange: (value) => {
    emit('update:step', value)
    emit('stepChange', value)
  },
  onStepOpen: (value) => emit('stepOpen', value),
  onStepClose: (value) => emit('stepClose', value),
})

provideTourContext({
  getStyles,
  get step() {
    return currentStep.value
  },
  setStep,
  get stepsCount() {
    return props.stepsCount
  },
  close,
  get withOverlay() {
    return props.withOverlay
  },
  get withOverlayInteraction() {
    return props.withOverlayInteraction
  },
  get withCloseButton() {
    return props.withCloseButton
  },
  get closeOnOverlayClick() {
    return props.closeOnOverlayClick
  },
  get spotlightPadding() {
    return props.spotlightPadding
  },
  get spotlightRadius() {
    return props.spotlightRadius ?? 4
  },
  get color() {
    return props.color
  },
  get transitionProps() {
    return props.transitionProps
  },
  get labels() {
    return labels.value
  },
  get titleId() {
    return registeredTitleId.value ?? `${id.value}-title`
  },
  get bodyId() {
    return registeredBodyId.value ?? `${id.value}-body`
  },
  get titleMounted() {
    return registeredTitleId.value !== null
  },
  get bodyMounted() {
    return registeredBodyId.value !== null
  },
  registerTitle: (value) => (registeredTitleId.value = value),
  registerBody: (value) => (registeredBodyId.value = value),
  get targetElement() {
    return targetElement.value
  },
  setTargetElement: (element) => (targetElement.value = element),
})
function setRootRef(node: any) {
  rootElement.value = node?.$el ?? node ?? null
  assignRef(props.rootRef, rootElement.value)
}
</script>
<template>
  <OptionalPortal v-bind="props.portalProps" :within-portal="props.withinPortal"
    ><Box
      v-if="props.active"
      :root-ref="setRootRef"
      v-bind="{
        ...omitAttrs(attrs, ['class', 'style']),
        ...getStyles('root', { className: attrs.class, style: attrs.style }),
      }"
      ><slot /></Box
  ></OptionalPortal>
</template>
