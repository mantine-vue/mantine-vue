import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

function toNumber(value: string) {
  return Number.parseInt(value, 10) || 0
}

export interface UseFloatingIndicatorInput {
  target: Ref<HTMLElement | null | undefined>
  parent: Ref<HTMLElement | null | undefined>
  floatingRef: Ref<HTMLElement | null>
  displayAfterTransitionEnd?: boolean
  onTransitionStart?: () => void
  onTransitionEnd?: () => void
}

export function useFloatingIndicator({
  target,
  parent,
  floatingRef,
  displayAfterTransitionEnd,
  onTransitionStart,
  onTransitionEnd,
}: UseFloatingIndicatorInput) {
  const initialized = ref(false)
  const hidden = ref(
    typeof displayAfterTransitionEnd === 'boolean' ? displayAfterTransitionEnd : false,
  )
  let targetResizeObserver: ResizeObserver | undefined
  let parentResizeObserver: ResizeObserver | undefined
  let parentMutationObserver: MutationObserver | undefined
  let transitionTimeout: ReturnType<typeof setTimeout> | undefined
  let previousTarget: HTMLElement | null | undefined = target.value

  const updatePosition = () => {
    const targetElement = target.value
    const parentElement = parent.value
    const floatingElement = floatingRef.value

    if (!targetElement || !parentElement || !floatingElement || typeof window === 'undefined') {
      return
    }

    const targetRect = targetElement.getBoundingClientRect()
    const parentRect = parentElement.getBoundingClientRect()
    const scaleX =
      parentElement.offsetWidth === 0 ? 1 : parentRect.width / parentElement.offsetWidth
    const scaleY =
      parentElement.offsetHeight === 0 ? 1 : parentRect.height / parentElement.offsetHeight
    const targetStyle = window.getComputedStyle(targetElement)
    const parentStyle = window.getComputedStyle(parentElement)
    const borderTopWidth =
      toNumber(targetStyle.borderTopWidth) + toNumber(parentStyle.borderTopWidth)
    const borderLeftWidth =
      toNumber(targetStyle.borderLeftWidth) + toNumber(parentStyle.borderLeftWidth)

    floatingElement.style.transform = `translateY(${(targetRect.top - parentRect.top) / scaleY - borderTopWidth}px) translateX(${(targetRect.left - parentRect.left) / scaleX - borderLeftWidth}px)`
    floatingElement.style.width = `${targetRect.width / scaleX}px`
    floatingElement.style.height = `${targetRect.height / scaleY}px`
  }

  const updatePositionWithoutAnimation = () => {
    if (transitionTimeout) {
      clearTimeout(transitionTimeout)
    }

    if (floatingRef.value) {
      floatingRef.value.style.transitionDuration = '0ms'
    }

    updatePosition()
    transitionTimeout = setTimeout(() => {
      if (floatingRef.value) {
        floatingRef.value.style.transitionDuration = ''
      }
    }, 30)
  }

  const cleanupObservers = () => {
    targetResizeObserver?.disconnect()
    parentResizeObserver?.disconnect()
    parentMutationObserver?.disconnect()
    targetResizeObserver = undefined
    parentResizeObserver = undefined
    parentMutationObserver = undefined
  }

  const observe = () => {
    cleanupObservers()

    const canObserveResize = typeof ResizeObserver !== 'undefined'

    if (target.value && canObserveResize) {
      targetResizeObserver = new ResizeObserver(updatePositionWithoutAnimation)
      targetResizeObserver.observe(target.value)
    }

    if (parent.value) {
      const parentElement = parent.value
      if (canObserveResize) {
        parentResizeObserver = new ResizeObserver(updatePositionWithoutAnimation)
        parentResizeObserver.observe(parentElement)
      }

      parentMutationObserver = new MutationObserver(() => {
        if (target.value && parentElement.contains(target.value)) {
          updatePosition()
        }
      })
      parentMutationObserver.observe(parentElement, { childList: true, subtree: true })
    }
  }

  watch(
    [target, parent],
    () => {
      if (initialized.value && previousTarget !== target.value) {
        onTransitionStart?.()
      }

      previousTarget = target.value
      nextTick(() => {
        updatePosition()
        observe()
      })
    },
    { immediate: true },
  )

  onMounted(() => {
    setTimeout(() => {
      initialized.value = true
    }, 20)

    const parentElement = parent.value
    const handleTransitionEnd = () => {
      updatePositionWithoutAnimation()
      hidden.value = false
    }
    const handleIndicatorTransitionEnd = (event: TransitionEvent) => {
      if (event.propertyName === 'transform') {
        onTransitionEnd?.()
      }
    }

    parentElement?.addEventListener('transitionend', handleTransitionEnd)
    floatingRef.value?.addEventListener('transitionend', handleIndicatorTransitionEnd)

    onBeforeUnmount(() => {
      parentElement?.removeEventListener('transitionend', handleTransitionEnd)
      floatingRef.value?.removeEventListener('transitionend', handleIndicatorTransitionEnd)
    })
  })

  onBeforeUnmount(() => {
    cleanupObservers()
    if (transitionTimeout) {
      clearTimeout(transitionTimeout)
    }
  })

  return { initialized, hidden, updatePosition }
}
