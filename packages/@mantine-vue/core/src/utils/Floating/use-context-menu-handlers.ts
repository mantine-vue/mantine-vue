import { ref } from 'vue'
import { useLongPress } from '@mantine-vue/hooks'

/**
 * The returned handlers are merged into the child with `cloneVNode(child, handlers, true)`,
 * which keeps the child's own listeners and runs them first, so they are not chained here.
 */
export function useContextMenuHandlers(options: {
  childProps: Record<string, any>
  disabled?: boolean
  opened: boolean
  longPressDelay?: number
  setReference: (node: object) => void
  open: () => void
}) {
  const touchActive = ref(false)
  const gestureHandled = ref(false)
  const touchTarget = ref<EventTarget | null>(null)
  /** A press that starts while disabled never opens, even if it is enabled before the delay. */
  let startedDisabled = false
  const openAtPoint = (clientX: number, clientY: number, contextElement: object | null) => {
    options.setReference({
      getBoundingClientRect: () => ({
        x: clientX,
        y: clientY,
        width: 0,
        height: 0,
        top: clientY,
        left: clientX,
        right: clientX,
        bottom: clientY,
        toJSON: () => undefined,
      }),
      contextElement,
    })
    options.open()
  }
  const longPress = useLongPress(
    (event) => {
      if (options.disabled || startedDisabled || gestureHandled.value || !('touches' in event)) {
        return
      }
      const touch = event.touches[0] ?? event.changedTouches[0]
      if (!touch) return
      openAtPoint(touch.clientX, touch.clientY, touchTarget.value as object | null)
      gestureHandled.value = true
    },
    {
      threshold: options.longPressDelay ?? 500,
      events: ['touch'],
      cancelOnMove: true,
      onStart: (event) => {
        touchActive.value = true
        gestureHandled.value = false
        touchTarget.value = event.currentTarget
        startedDisabled = !!options.disabled
      },
      onFinish: (event) => {
        touchActive.value = false
        gestureHandled.value = false
        if (!options.disabled) event.preventDefault()
      },
      onCancel: () => {
        touchActive.value = false
        gestureHandled.value = false
      },
    },
  )
  return {
    onMousedown: (event: MouseEvent) => {
      if (!options.disabled && event.button === 2) event.stopPropagation()
    },
    onContextmenu: (event: MouseEvent) => {
      if (options.disabled || event.defaultPrevented) return
      event.preventDefault()
      if (gestureHandled.value) return
      openAtPoint(event.clientX, event.clientY, event.currentTarget)
      if (touchActive.value) gestureHandled.value = true
    },
    onTouchstart: (event: TouchEvent) => {
      longPress.onTouchstart?.(event)
    },
    onTouchend: (event: TouchEvent) => {
      longPress.onTouchend?.(event)
    },
    onTouchcancel: (event: TouchEvent) => {
      longPress.onTouchcancel?.(event)
    },
    onTouchmove: (event: TouchEvent) => {
      longPress.onTouchmove?.(event)
    },
    // A getter: `disabled` can change after the handlers are created.
    get style() {
      return options.disabled
        ? options.childProps.style
        : {
            ...options.childProps.style,
            WebkitTouchCallout: 'none',
            WebkitUserSelect: 'none',
            userSelect: 'none',
          }
    },
    get 'data-expanded'() {
      return options.opened || undefined
    },
  }
}
