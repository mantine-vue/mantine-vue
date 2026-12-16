import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useFocusReturn } from '@mantine-vue/hooks'
import { useDirection } from '../../core'

export interface UseTourStateInput {
  active: () => boolean | undefined
  step: () => number | undefined
  defaultStep: () => number | undefined
  mode: () => 'guided' | 'beacon'
  stepsCount: () => number
  closeOnEscape: () => boolean | undefined
  withKeyboardNavigation: () => boolean | undefined
  /** Element of the current step, arrow keys pressed inside it are left to the element */
  targetElement: () => HTMLElement | null
  onClose: () => void
  onStepChange: (step: number) => void
  onStepOpen: (step: number) => void
  onStepClose: (step: number) => void
}

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable
}

/** Step state, lifecycle callbacks, focus return and keyboard handling shared by Tour and Tour.Root */
export function useTourState(input: UseTourStateInput) {
  const { dir } = useDirection()
  const internalStep = ref<number>(input.defaultStep() ?? 0)
  const beaconOpenStep = ref<number | null>(null)

  const controlled = computed(() => input.step() !== undefined)
  const currentStep = computed<number>(() =>
    controlled.value ? (input.step() as number) : internalStep.value,
  )
  const showTooltip = computed(
    () => !!input.active() && (input.mode() === 'guided' || beaconOpenStep.value !== null),
  )
  const displayStepIndex = computed(() =>
    input.mode() === 'beacon' && beaconOpenStep.value !== null
      ? beaconOpenStep.value
      : currentStep.value,
  )
  const openStep = computed(() =>
    showTooltip.value && displayStepIndex.value >= 0 ? displayStepIndex.value : null,
  )

  function setCurrentStep(value: number) {
    if (!controlled.value) internalStep.value = value
    input.onStepChange(value)
  }

  function setStep(value: number) {
    if (input.mode() === 'beacon' && beaconOpenStep.value !== null) beaconOpenStep.value = value
    setCurrentStep(value)
  }

  function openBeaconStep(index: number) {
    beaconOpenStep.value = index
    setCurrentStep(index)
  }

  let reportedStep: number | null = null
  function syncOpenStep(next: number | null) {
    const previous = reportedStep
    if (previous === next) return
    reportedStep = next
    if (previous !== null) input.onStepClose(previous)
    if (next !== null) input.onStepOpen(next)
  }
  // Runs after render, so steps collected from the default slot are available
  watch(openStep, syncOpenStep, { flush: 'post' })
  onMounted(() => syncOpenStep(openStep.value))

  function close() {
    const opened = reportedStep
    if (opened !== null) {
      reportedStep = null
      input.onStepClose(opened)
    }
    beaconOpenStep.value = null
    input.onClose()
  }

  watch(
    () => !!input.active(),
    (active, previous) => {
      if (previous && !active) {
        const initialStep = input.defaultStep() ?? 0
        if (!controlled.value && currentStep.value !== initialStep) setCurrentStep(initialStep)
      }
      if (!active) beaconOpenStep.value = null
    },
  )

  useFocusReturn({ opened: () => !!input.active(), shouldReturnFocus: true })

  function isInsideTarget(event: KeyboardEvent) {
    const target = input.targetElement()
    return !!target && event.target instanceof Node && target.contains(event.target)
  }

  function onEscape(event: KeyboardEvent) {
    if (
      event.key === 'Escape' &&
      showTooltip.value &&
      input.closeOnEscape() &&
      !event.isComposing &&
      (event.target as HTMLElement | null)?.getAttribute?.('data-mantine-stop-propagation') !==
        'true'
    ) {
      close()
    }
  }

  function onArrowKey(event: KeyboardEvent) {
    if (
      !input.active() ||
      input.mode() !== 'guided' ||
      !input.withKeyboardNavigation() ||
      event.isComposing ||
      isEditable(event.target) ||
      isInsideTarget(event)
    )
      return

    const nextKey = dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const previousKey = dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'

    if (event.key === nextKey) {
      event.preventDefault()
      if (currentStep.value < input.stepsCount() - 1) setCurrentStep(currentStep.value + 1)
      else close()
    } else if (event.key === previousKey) {
      event.preventDefault()
      if (currentStep.value > 0) setCurrentStep(currentStep.value - 1)
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', onEscape, true)
    document.documentElement.addEventListener('keydown', onArrowKey)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onEscape, true)
    document.documentElement.removeEventListener('keydown', onArrowKey)
  })

  return {
    currentStep,
    setStep,
    beaconOpenStep,
    openBeaconStep,
    showTooltip,
    displayStepIndex,
    close,
  }
}
