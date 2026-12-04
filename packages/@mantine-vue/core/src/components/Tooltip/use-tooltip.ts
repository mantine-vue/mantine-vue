import {
  arrow,
  autoUpdate,
  flip,
  hide,
  inline,
  offset,
  shift,
  useFloating,
  type Middleware,
} from '@floating-ui/vue'
import { computed, inject, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { useId } from '@mantine-vue/hooks'
import { useMantineEnv } from '../../core'
import type { FloatingAxesOffsets, FloatingPosition, FloatingStrategy } from '../../utils/Floating'
import type { TooltipMiddlewares } from './Tooltip.types'
import { TooltipGroupKey } from './TooltipGroup/TooltipGroup.context'
import type { TooltipGroupContextValue } from './TooltipGroup/TooltipGroup.types'

export interface TooltipEvents {
  hover: boolean
  focus: boolean
  touch: boolean
}

export interface UseTooltipOptions {
  position: () => FloatingPosition
  opened: () => boolean | undefined
  defaultOpened: boolean
  disabled?: () => boolean | undefined
  openDelay?: () => number | undefined
  closeDelay?: () => number | undefined
  offset: () => number | FloatingAxesOffsets
  arrowOffset: () => number
  events: () => TooltipEvents
  interactive?: () => boolean | undefined
  inline?: () => boolean | undefined
  strategy: () => FloatingStrategy
  middlewares: () => TooltipMiddlewares | undefined
  hideDetached?: () => boolean | undefined
  onPositionChange?: (position: FloatingPosition) => void
}

const NO_GROUP: TooltipGroupContextValue = {
  withinGroup: false,
  openDelay: 0,
  closeDelay: 0,
  currentId: null,
  setCurrentId: () => {},
}

const INTERACTIVE_GRACE_PERIOD = 50

function getDefaultMiddlewares(middlewares: TooltipMiddlewares | undefined): TooltipMiddlewares {
  if (middlewares === undefined) {
    return { shift: true, flip: true }
  }

  const result = { ...middlewares }

  if (middlewares.shift === undefined) {
    result.shift = true
  }

  if (middlewares.flip === undefined) {
    result.flip = true
  }

  return result
}

function getTooltipMiddlewares(options: UseTooltipOptions, arrowElement: Ref<HTMLElement | null>) {
  const config = getDefaultMiddlewares(options.middlewares())
  const middlewares: Middleware[] = [offset(options.offset()), hide()]

  if (config.shift) {
    middlewares.push(
      shift(typeof config.shift === 'boolean' ? { padding: 8 } : { padding: 8, ...config.shift }),
    )
  }

  if (config.flip) {
    middlewares.push(typeof config.flip === 'boolean' ? flip() : flip(config.flip))
  }

  middlewares.push(arrow({ element: arrowElement, padding: options.arrowOffset() }))

  if (config.inline) {
    middlewares.push(typeof config.inline === 'boolean' ? inline() : inline(config.inline))
  } else if (options.inline?.()) {
    middlewares.push(inline())
  }

  return middlewares
}

function isMouseLikePointerType(pointerType: string | undefined) {
  return (
    pointerType === undefined ||
    pointerType === '' ||
    pointerType === 'mouse' ||
    pointerType === 'pen'
  )
}

function matchesFocusVisible(element: EventTarget | null) {
  if (!element || typeof (element as Element).matches !== 'function') {
    return true
  }

  try {
    return (element as Element).matches(':focus-visible')
  } catch {
    return true
  }
}

function contains(parent: Node | null | undefined, child: EventTarget | null) {
  return !!parent && !!child && parent.contains(child as Node)
}

export function useTooltip(options: UseTooltipOptions) {
  const group = inject(TooltipGroupKey, NO_GROUP)
  const env = useMantineEnv()
  const uid = useId().value
  const internal = ref(options.defaultOpened)
  const controlled = () => typeof options.opened() === 'boolean'
  const opened = computed(
    () => !options.disabled?.() && (controlled() ? !!options.opened() : internal.value),
  )
  const reference = ref<HTMLElement | null>(null)
  const floating = ref<HTMLElement | null>(null)
  const arrowRef = ref<HTMLElement | null>(null)
  const middleware = computed(() => getTooltipMiddlewares(options, arrowRef))

  const state = useFloating(reference, floating, {
    open: opened,
    placement: computed(() => options.position()),
    strategy: computed(() => options.strategy()),
    middleware,
    whileElementsMounted: autoUpdate,
  })

  let openTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  let interactiveCloseTimer: ReturnType<typeof setTimeout> | undefined
  let pointerType: string | undefined

  const clear = () => {
    clearTimeout(openTimer)
    clearTimeout(closeTimer)
    clearTimeout(interactiveCloseTimer)
    openTimer = undefined
    closeTimer = undefined
    interactiveCloseTimer = undefined
  }

  const change = (value: boolean) => {
    if (value && options.disabled?.()) {
      return
    }

    internal.value = value

    if (value && group.withinGroup) {
      group.setCurrentId(uid)
    }
  }

  const setOpened = (value: boolean, delay = 0) => {
    clear()

    if (delay > 0) {
      const apply = () => change(value)
      if (value) openTimer = setTimeout(apply, delay)
      else closeTimer = setTimeout(apply, delay)
    } else {
      change(value)
    }
  }

  const getOpenDelay = () =>
    group.withinGroup ? (group.currentId ? 0 : group.openDelay) : (options.openDelay?.() ?? 0)
  const getCloseDelay = () => (group.withinGroup ? group.closeDelay : (options.closeDelay?.() ?? 0))

  const open = () => {
    if (!options.disabled?.()) {
      setOpened(true, getOpenDelay())
    }
  }

  const close = () => setOpened(false, getCloseDelay())

  const closeFromPointer = () => {
    if (options.interactive?.()) {
      clearTimeout(interactiveCloseTimer)
      interactiveCloseTimer = setTimeout(close, INTERACTIVE_GRACE_PERIOD)
    } else {
      close()
    }
  }

  const onPointer = (event: PointerEvent) => {
    pointerType = event.pointerType
  }

  const onReferenceMouseEnter = () => {
    const events = options.events()

    if (!events.hover || (!events.touch && !isMouseLikePointerType(pointerType))) {
      return
    }

    open()
  }

  const onReferenceMouseLeave = (event: MouseEvent) => {
    if (!options.events().hover) {
      return
    }

    if (pointerType === 'touch' && contains(floating.value, event.relatedTarget)) {
      return
    }

    closeFromPointer()
  }

  const onReferenceFocus = (event: FocusEvent) => {
    if (!options.events().focus || !matchesFocusVisible(event.target)) {
      return
    }

    setOpened(true)
  }

  const onReferenceBlur = (event: FocusEvent) => {
    if (!options.events().focus || contains(floating.value, event.relatedTarget)) {
      return
    }

    setOpened(false)
  }

  const listeners = [
    ['pointerdown', onPointer],
    ['pointerenter', onPointer],
    ['mouseenter', onReferenceMouseEnter],
    ['mouseleave', onReferenceMouseLeave],
    ['focus', onReferenceFocus],
    ['blur', onReferenceBlur],
  ] as const

  watch(
    reference,
    (element, previous) => {
      listeners.forEach(([name, listener]) => {
        previous?.removeEventListener(name, listener as EventListener)
        element?.addEventListener(name, listener as EventListener)
      })
    },
    { flush: 'sync' },
  )

  const floatingHandlers = {
    onMouseenter: () => {
      if (options.interactive?.() && options.events().hover) {
        clear()
      }
    },
    onMouseleave: () => {
      if (options.interactive?.() && options.events().hover) {
        closeFromPointer()
      }
    },
  }

  watch(
    opened,
    (isOpened, _, onCleanup) => {
      if (!isOpened || controlled() || typeof document === 'undefined') {
        return
      }

      const dismiss = () => setOpened(false)
      const onKeydown = (event: KeyboardEvent) => event.key === 'Escape' && dismiss()
      const onPointerdown = (event: PointerEvent) => {
        if (!contains(reference.value, event.target) && !contains(floating.value, event.target)) {
          dismiss()
        }
      }

      document.addEventListener('keydown', onKeydown)
      document.addEventListener('pointerdown', onPointerdown, true)
      onCleanup(() => {
        document.removeEventListener('keydown', onKeydown)
        document.removeEventListener('pointerdown', onPointerdown, true)
      })
    },
    { immediate: true },
  )

  watch(
    () => options.disabled?.(),
    (disabled) => {
      if (disabled) {
        clear()
        internal.value = false
      }
    },
  )

  watch(
    () => group.currentId,
    (currentId) => {
      if (currentId && currentId !== uid && internal.value) {
        clear()
        internal.value = false
      }
    },
  )

  watch(opened, (isOpened) => {
    if (!isOpened && group.currentId === uid) {
      group.setCurrentId(null)
    }
  })

  const previousPlacement = ref(state.placement.value)
  watch(state.placement, (value) => {
    if (value !== previousPlacement.value) {
      previousPlacement.value = value
      options.onPositionChange?.(value as FloatingPosition)
    }
  })

  onBeforeUnmount(() => {
    clear()
    reference.value = null

    if (group.currentId === uid) {
      group.setCurrentId(null)
    }
  })

  return {
    id: uid,
    opened,
    reference,
    floating,
    arrowRef,
    floatingHandlers,
    x: state.x,
    y: state.y,
    placement: state.placement,
    arrowX: computed(() => state.middlewareData.value.arrow?.x),
    arrowY: computed(() => state.middlewareData.value.arrow?.y),
    referenceHidden: computed(
      () =>
        options.hideDetached?.() !== false &&
        env !== 'test' &&
        !!state.middlewareData.value.hide?.referenceHidden,
    ),
    isGroupPhase: computed(() => opened.value && !!group.currentId && group.currentId !== uid),
    open,
    close,
    setOpened,
  }
}
