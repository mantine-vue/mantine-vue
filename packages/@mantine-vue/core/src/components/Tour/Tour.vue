<script lang="ts">
import { createVarsResolver, getShadow, getThemeColor } from '../../core'
const varsResolver = createVarsResolver<any>(
  (theme, { zIndex, overlayColor, tooltipShadow, color }) => ({
    root: {
      '--tour-color': color ? getThemeColor(color, theme) : undefined,
      '--tour-z-index': zIndex?.toString(),
      '--tour-overlay-color': overlayColor,
      '--tour-tooltip-radius': undefined,
      '--tour-tooltip-shadow': getShadow(tooltipShadow),
      '--tour-beacon-size': undefined,
      '--tour-beacon-color': undefined,
    },
  }),
)
export { varsResolver }
</script>

<script setup lang="ts">
import type { RootRefProps } from '../../core'
import { flip, offset, shift, size, useFloating } from '@floating-ui/vue'
import { computed, Fragment, ref, shallowRef, useAttrs, useSlots, watch, type VNode } from 'vue'
import { assignRef, useId } from '@mantine-vue/hooks'
import { Box, omitAttrs, useDirection, useProps, useStyles, toMountableNode } from '../../core'
import { getFloatingPosition } from '../../utils/Floating'
import { Button } from '../Button'
import { CloseButton } from '../CloseButton'
import { FocusTrap } from '../FocusTrap'
import { Group } from '../Group'
import { OptionalPortal } from '../Portal'
import { Transition as MantineTransition } from '../Transition'
import { defaultTourLabels, provideTourContext } from './Tour.context'
import { getOverlayHitPath } from './get-overlay-hit-path'
import { isElementInView } from './is-element-in-view'
import { pressAwareAutoUpdate } from './press-aware-auto-update'
import TourBeaconPositioned from './TourBeaconPositioned.vue'
import TourStep from './TourStep.vue'
import { resolveTarget, useTargetElement } from './use-target-element'
import { useTooltipAutoFocus } from './use-tooltip-auto-focus'
import { useTourState } from './use-tour-state'
import type { TourEmits, TourOwnProps, TourStepData } from './Tour.types'
import classes from './Tour.module.css'

defineOptions({ name: 'Tour', inheritAttrs: false })
const rawProps = withDefaults(defineProps<TourOwnProps & RootRefProps<Element>>(), {
  active: false,
  defaultStep: 0,
  mode: 'guided',
  withOverlay: true,
  withOverlayInteraction: false,
  withCloseButton: true,
  withKeyboardNavigation: true,
  withScrollIntoView: true,
  spotlightPadding: 8,
  spotlightRadius: 4,
  closeOnEscape: true,
  closeOnOverlayClick: false,
  withinPortal: true,
  zIndex: 10000,
  stepTransitionDuration: 300,
  maxWidth: 360,
  overlayColor: 'rgba(0, 0, 0, 0.5)',
  transitionProps: () => ({ duration: 200, transition: 'pop' }),
  unstyled: false,
})
const emit = defineEmits<TourEmits>()
defineSlots<{ default?: () => any }>()
const attrs = useAttrs()
const slots = useSlots()
const props = useProps('Tour', {} as any, rawProps) as any
const { dir } = useDirection()
const id = useId()
const maskId = computed(() => `${id.value}-mask`)
const titleId = computed(() => `${id.value}-title`)
const bodyId = computed(() => `${id.value}-body`)
const registeredTitleId = ref<string | null>(null)
const registeredBodyId = ref<string | null>(null)
const beaconToFocus = ref<number | null>(null)
const rootElement = ref<Element | null>(null)
const floating = ref<HTMLElement | null>(null)
const targetRect = ref<{ top: number; left: number; width: number; height: number } | null>(null)

function flatten(nodes: any[]): any[] {
  return nodes.flatMap((node) =>
    node?.type === Fragment && Array.isArray(node.children) ? flatten(node.children) : [node],
  )
}
const steps = shallowRef<TourStepData[]>([])
let latestSteps: TourStepData[] = []

function getSteps(nodes: VNode[]) {
  return flatten(nodes).flatMap((node) => {
    if (node?.type !== TourStep) return []
    const content = typeof node.children === 'object' ? node.children.default : undefined
    return [{ ...node.props, content }]
  }) as TourStepData[]
}

function areStepsEqual(current: TourStepData[], next: TourStepData[]) {
  if (current.length !== next.length) return false

  return current.every((step, index) => {
    const nextStep = next[index]
    const keys = new Set([...Object.keys(step), ...Object.keys(nextStep)])
    keys.delete('content')
    return [...keys].every((key) => {
      const value = step[key as keyof TourStepData]
      const nextValue = nextStep[key as keyof TourStepData]
      // Inline callbacks are recreated on every render, the latest ones are read from `latestSteps`
      return value === nextValue || (typeof value === 'function' && typeof nextValue === 'function')
    })
  })
}

const renderSteps = Object.assign(
  (slotProps: { nodes?: () => VNode[] }) => {
    const nextSteps = getSteps(slotProps.nodes?.() ?? [])
    // Compares with the untracked `latestSteps`: reading `steps` here would make this render
    // depend on its own write and loop when a step has a VNode title
    const changed = !areStepsEqual(latestSteps, nextSteps)
    latestSteps = nextSteps
    if (changed) steps.value = nextSteps
    return null
  },
  { props: { nodes: { type: Function, required: false } } },
)
const displayStep = computed(() => steps.value[displayStepIndex.value] ?? null)
const labels = computed(() => ({ ...defaultTourLabels, ...props.labels }))
const resolvedPadding = computed(
  () => displayStep.value?.spotlightPadding ?? props.spotlightPadding,
)
const resolvedRadius = computed(
  () => displayStep.value?.spotlightRadius ?? props.spotlightRadius ?? 4,
)
const resolvedWithOverlay = computed(() => displayStep.value?.withOverlay ?? props.withOverlay)
const focusTrapActive = computed(
  () =>
    showTooltip.value &&
    props.mode === 'guided' &&
    !!resolvedWithOverlay.value &&
    !props.withOverlayInteraction,
)
const isCentered = computed(() => !targetElement.value)

// Step state

function emitStepOpen(index: number) {
  emit('stepOpen', index)
  latestSteps[index]?.onStepOpen?.()
}
function emitStepClose(index: number) {
  emit('stepClose', index)
  latestSteps[index]?.onStepClose?.()
}

const { setStep, beaconOpenStep, openBeaconStep, showTooltip, displayStepIndex, close } =
  useTourState({
    active: () => props.active,
    step: () => rawProps.step,
    defaultStep: () => props.defaultStep,
    mode: () => props.mode,
    stepsCount: () => steps.value.length,
    closeOnEscape: () => props.closeOnEscape,
    withKeyboardNavigation: () => props.withKeyboardNavigation,
    targetElement: () => targetElement.value,
    onClose: () => emit('close'),
    onStepChange: (value) => {
      emit('update:step', value)
      emit('stepChange', value)
    },
    onStepOpen: emitStepOpen,
    onStepClose: emitStepClose,
  })

function openBeacon(index: number) {
  beaconToFocus.value = index
  openBeaconStep(index)
}
watch(
  () => props.active,
  (active) => {
    if (!active) beaconToFocus.value = null
  },
)

// Target element and rect

const targetElement = useTargetElement(() =>
  showTooltip.value ? displayStep.value?.target : undefined,
)

function updateRect() {
  const element = targetElement.value
  if (!element) return
  const r = element.getBoundingClientRect()
  const previous = targetRect.value
  if (
    previous &&
    previous.top === r.top &&
    previous.left === r.left &&
    previous.width === r.width &&
    previous.height === r.height
  )
    return
  targetRect.value = { top: r.top, left: r.left, width: r.width, height: r.height }
}
watch(
  targetElement,
  (element) => {
    if (element) updateRect()
    else targetRect.value = null
  },
  { immediate: true },
)

function scrollTargetIntoView(element: HTMLElement) {
  if (props.scrollToHandler) props.scrollToHandler(element)
  else if (!isElementInView(element))
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
watch(
  [() => props.active, targetElement, () => props.withScrollIntoView],
  ([active, element, withScrollIntoView]) => {
    if (active && withScrollIntoView && element) scrollTargetIntoView(element)
  },
  { immediate: true, flush: 'post' },
)

function nextTargetNeedsScroll() {
  if (!props.withScrollIntoView || props.scrollToHandler) return false
  const element = resolveTarget(displayStep.value?.target)
  return !!element && !isElementInView(element)
}

// Tooltip positioning

const stepPosition = computed(() => displayStep.value?.position ?? 'bottom')
const overTarget = computed(() => stepPosition.value === 'center')
const placement = computed(() =>
  getFloatingPosition(dir.value, stepPosition.value === 'center' ? 'bottom' : stepPosition.value),
)
const constrainedWidth = ref<number>(props.maxWidth)
const floatingMiddleware = computed(() => {
  const isSidePlacement = placement.value.startsWith('left') || placement.value.startsWith('right')
  const { maxWidth } = props

  return [
    offset(
      overTarget.value ? ({ rects }) => -(rects.reference.height + rects.floating.height) / 2 : 12,
    ),
    ...(overTarget.value
      ? []
      : [flip(isSidePlacement ? { fallbackAxisSideDirection: 'end' } : undefined)]),
    shift({ padding: 8, crossAxis: true }),
    size({
      padding: 8,
      apply({ availableWidth, placement: resolvedPlacement }) {
        const side = resolvedPlacement.split('-')[0]
        constrainedWidth.value =
          side === 'left' || side === 'right' ? maxWidth : Math.min(maxWidth, availableWidth)
      },
    }),
  ]
})
const { floatingStyles } = useFloating(targetElement, floating, {
  open: showTooltip,
  placement,
  transform: false,
  middleware: floatingMiddleware,
  whileElementsMounted: (reference, floatingElement, update) =>
    pressAwareAutoUpdate(reference, floatingElement, () => {
      update()
      updateRect()
    }),
})

// Animates the tooltip between step targets that are already in view
const hasPositioned = ref(false)
watch(
  () => props.active,
  (active, _, onCleanup) => {
    if (!active) {
      hasPositioned.value = false
      return
    }
    const frame = requestAnimationFrame(() => (hasPositioned.value = true))
    onCleanup(() => cancelAnimationFrame(frame))
  },
  { immediate: true },
)

const stepMoving = ref(false)
let previousStep = { index: displayStepIndex.value, shown: showTooltip.value }
watch([displayStepIndex, showTooltip], ([index, shown], _, onCleanup) => {
  const previous = previousStep
  previousStep = { index, shown }

  if (
    !shown ||
    !hasPositioned.value ||
    !previous.shown ||
    previous.index === index ||
    nextTargetNeedsScroll()
  ) {
    stepMoving.value = false
    return
  }

  stepMoving.value = true
  const timer = setTimeout(() => (stepMoving.value = false), props.stepTransitionDuration)
  onCleanup(() => clearTimeout(timer))
})
const animateStep = computed(() => hasPositioned.value && stepMoving.value)

// Focus

const autoFocusRef = useTooltipAutoFocus({
  autoFocus: () => showTooltip.value && !focusTrapActive.value,
  opened: () => showTooltip.value,
  step: () => displayStepIndex.value,
})
function setTooltipRef(node: any) {
  const element: HTMLElement | null = node?.$el ?? node ?? null
  floating.value = element
  autoFocusRef(element)
}

// Styles

const getStyles = useStyles({
  name: 'Tour',
  classes,
  props,
  attrs,
  classNames: props.classNames,
  styles: props.styles,
  vars: props.vars,
  unstyled: props.unstyled,
  varsResolver,
})
const rootStyles = computed(() => getStyles('root', { className: attrs.class, style: attrs.style }))
const tooltipStyles = computed(() => getStyles('tooltip'))
const spotlightStyles = computed(() =>
  getStyles('spotlight', {
    style: animateStep.value ? { transition: 'all 150ms ease' } : undefined,
  }),
)

function getTooltipStyle(transitionStyle: Record<string, any> = {}) {
  const { transitionProperty, transitionDuration, transitionTimingFunction, ...rest } =
    transitionStyle
  const transition = [
    ...(transitionProperty
      ? String(transitionProperty)
          .split(',')
          .map(
            (property) =>
              `${property.trim()} ${transitionDuration} ${transitionTimingFunction || 'ease'}`,
          )
      : []),
    ...(animateStep.value
      ? ['top', 'left', 'translate'].map(
          (property) =>
            `${property} ${props.stepTransitionDuration}ms cubic-bezier(0.16, 1, 0.3, 1)`,
        )
      : []),
  ].join(', ')

  return [
    tooltipStyles.value.style,
    isCentered.value ? {} : floatingStyles.value,
    rest,
    {
      width: `${isCentered.value ? props.maxWidth : constrainedWidth.value}px`,
      transition: transition || undefined,
    },
  ]
}

provideTourContext({
  getStyles,
  get step() {
    return displayStepIndex.value
  },
  setStep,
  get stepsCount() {
    return steps.value.length
  },
  close,
  get withOverlay() {
    return !!resolvedWithOverlay.value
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
    return resolvedPadding.value
  },
  get spotlightRadius() {
    return resolvedRadius.value
  },
  get color() {
    return props.color
  },
  get labels() {
    return labels.value
  },
  get transitionProps() {
    return props.transitionProps
  },
  get titleId() {
    return registeredTitleId.value ?? titleId.value
  },
  get bodyId() {
    return registeredBodyId.value ?? bodyId.value
  },
  get titleMounted() {
    return registeredTitleId.value !== null
  },
  get bodyMounted() {
    return registeredBodyId.value !== null
  },
  registerTitle: (value) => {
    registeredTitleId.value = value
  },
  registerBody: (value) => {
    registeredBodyId.value = value
  },
  get targetElement() {
    return targetElement.value
  },
  setTargetElement: (element) => {
    targetElement.value = element
  },
})

const renderTitle = () => toMountableNode(displayStep.value?.title) as any
const renderBody = () => toMountableNode(displayStep.value?.content?.()) as any
const overlayPath = computed(() =>
  getOverlayHitPath(targetRect.value, resolvedPadding.value, resolvedRadius.value),
)
const beaconData = computed(() =>
  props.active && props.mode === 'beacon' && beaconOpenStep.value === null
    ? steps.value
        .map((step, index) => ({ index, step }))
        .filter(({ step }) => step.withBeacon !== false)
    : [],
)
function getBeaconLabel(title: unknown) {
  return typeof title === 'string' || typeof title === 'number'
    ? `${labels.value.beacon}: ${title}`
    : labels.value.beacon
}
function setRootRef(node: any) {
  rootElement.value = node?.$el ?? node ?? null
  assignRef(props.rootRef, rootElement.value)
}
</script>

<template>
  <component :is="renderSteps" :nodes="slots.default" />
  <OptionalPortal v-bind="props.portalProps" :within-portal="props.withinPortal">
    <Box
      v-if="props.active"
      v-bind="{ ...omitAttrs(attrs, ['class', 'style']), ...rootStyles }"
      :root-ref="setRootRef"
    >
      <MantineTransition
        :mounted="showTooltip && resolvedWithOverlay"
        transition="fade"
        :duration="props.transitionProps?.duration ?? 200"
      >
        <template #default="transitionStyle">
          <svg
            v-bind="getStyles('overlay')"
            role="presentation"
            width="100%"
            height="100%"
            :style="transitionStyle"
            :data-with-overlay-interaction="props.withOverlayInteraction || undefined"
            @mousedown.prevent
            @click="props.closeOnOverlayClick && close()"
          >
            <defs>
              <mask :id="maskId">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                <rect
                  v-if="targetRect"
                  :x="targetRect.left - resolvedPadding"
                  :y="targetRect.top - resolvedPadding"
                  :width="targetRect.width + resolvedPadding * 2"
                  :height="targetRect.height + resolvedPadding * 2"
                  :rx="resolvedRadius"
                  :ry="resolvedRadius"
                  fill="black"
                  v-bind="spotlightStyles"
                />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              style="fill: var(--tour-overlay-color)"
              :mask="`url(#${maskId})`"
            />
            <path
              v-if="props.withOverlayInteraction"
              :d="overlayPath"
              fill-rule="evenodd"
              fill="transparent"
              style="pointer-events: auto"
            />
          </svg>
        </template>
      </MantineTransition>

      <TourBeaconPositioned
        v-for="beacon in beaconData"
        :key="beacon.index"
        :target="beacon.step.target"
        :label="getBeaconLabel(beacon.step.title)"
        :with-initial-focus="beaconToFocus === beacon.index"
        @click="openBeacon(beacon.index)"
        @initial-focus="beaconToFocus = null"
      />

      <MantineTransition :mounted="showTooltip && !!displayStep" v-bind="props.transitionProps">
        <template #default="transitionStyle">
          <FocusTrap :active="focusTrapActive">
            <Box
              :root-ref="setTooltipRef"
              role="dialog"
              :tabindex="-1"
              :aria-labelledby="displayStep?.title ? titleId : undefined"
              :aria-label="
                displayStep?.title
                  ? undefined
                  : labels.stepCounter(displayStepIndex + 1, steps.length)
              "
              :aria-describedby="displayStep?.content ? bodyId : undefined"
              v-bind="tooltipStyles"
              :data-centered="isCentered || undefined"
              :style="getTooltipStyle(transitionStyle)"
            >
              <FocusTrap.InitialFocus v-if="focusTrapActive" />
              <CloseButton
                v-if="props.withCloseButton"
                :aria-label="labels.close"
                v-bind="getStyles('closeButton')"
                @click="close"
              />
              <Box
                v-if="displayStep?.title"
                component="h3"
                :id="titleId"
                v-bind="getStyles('title')"
                ><component :is="renderTitle"
              /></Box>
              <Box v-if="displayStep?.content" :id="bodyId" v-bind="getStyles('body')"
                ><component :is="renderBody"
              /></Box>
              <Box v-bind="getStyles('navigation')"
                ><Group justify="space-between" wrap="nowrap">
                  <Button
                    variant="default"
                    size="compact-sm"
                    v-bind="getStyles('navigationButton')"
                    @click="close"
                    >{{ labels.skip }}</Button
                  >
                  <Box component="span" aria-live="polite" v-bind="getStyles('stepCounter')">{{
                    labels.stepCounter(displayStepIndex + 1, steps.length)
                  }}</Box>
                  <Group gap="xs" wrap="nowrap">
                    <Button
                      v-if="displayStepIndex > 0"
                      variant="default"
                      size="compact-sm"
                      v-bind="getStyles('navigationButton')"
                      @click="setStep(displayStepIndex - 1)"
                      >{{ labels.back }}</Button
                    >
                    <Button
                      size="compact-sm"
                      :color="props.color"
                      v-bind="getStyles('navigationButton')"
                      @click="
                        displayStepIndex === steps.length - 1
                          ? close()
                          : setStep(displayStepIndex + 1)
                      "
                      >{{
                        displayStepIndex === steps.length - 1 ? labels.close : labels.next
                      }}</Button
                    >
                  </Group>
                </Group></Box
              >
            </Box>
          </FocusTrap>
        </template>
      </MantineTransition>
    </Box>
  </OptionalPortal>
</template>
