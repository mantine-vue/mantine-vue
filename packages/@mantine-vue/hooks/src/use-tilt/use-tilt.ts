import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'

export interface UseTiltOptions {
  /** If set, the hook reacts to the pointer position anywhere on the page instead of only
   *  when the target element is hovered, `false` by default */
  trackWindow?: MaybeRefOrGetter<boolean | undefined>

  /** If set, `roll` and `tilt` reset to `0` when the pointer leaves the target element.
   *  Ignored when the `trackWindow` option is set to `true`, `true` by default */
  resetOnLeave?: MaybeRefOrGetter<boolean | undefined>

  /** Adjusts normalized device orientation roll value before it is returned */
  deviceOrientationRollAdjust?: (value: number) => number

  /** Adjusts normalized device orientation tilt value before it is returned */
  deviceOrientationTiltAdjust?: (value: number) => number

  /** Adjusts normalized mouse roll value before it is returned */
  mouseRollAdjust?: (value: number) => number

  /** Adjusts normalized mouse tilt value before it is returned */
  mouseTiltAdjust?: (value: number) => number
}

export type UseTiltSource = 'mouse' | 'deviceOrientation'

export interface UseTiltReturnValue<T extends HTMLElement = any> {
  /** Template ref that must be assigned to the target element */
  ref: Ref<T | null>

  /** Vertical tilt normalized to `[-0.5, 0.5]` for mouse input, positive when the pointer is above the center of the element */
  roll: ComputedRef<number>

  /** Horizontal tilt normalized to `[-0.5, 0.5]` for mouse input, positive when the pointer is right of the center of the element */
  tilt: ComputedRef<number>

  /** Input source that produced the current `roll` and `tilt` values */
  source: ComputedRef<UseTiltSource>
}

interface TiltState {
  roll: number
  tilt: number
  source: UseTiltSource
}

export function useTilt<T extends HTMLElement = any>(
  options: UseTiltOptions = {},
): UseTiltReturnValue<T> {
  const target = ref<T | null>(null) as Ref<T | null>
  const state = shallowRef<TiltState>({ roll: 0, tilt: 0, source: 'mouse' })
  let hasDeviceOrientation = false

  const handleOrientation = (event: DeviceOrientationEvent) => {
    const { beta, gamma } = event
    const isEmptyReading = (beta === null || beta === 0) && (gamma === null || gamma === 0)

    if (!hasDeviceOrientation && isEmptyReading) {
      return
    }

    hasDeviceOrientation = true
    state.value = {
      source: 'deviceOrientation',
      roll: -(beta ?? 0) / 90,
      tilt: (gamma ?? 0) / 90,
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('deviceorientation', handleOrientation)
  }

  watch(
    [
      target,
      () => toValue(options.trackWindow) ?? false,
      () => toValue(options.resetOnLeave) ?? true,
    ],
    ([node, trackWindow, resetOnLeave], _, onCleanup) => {
      if (!node) {
        return
      }

      const handleMouseMove = (event: MouseEvent) => {
        if (hasDeviceOrientation) {
          return
        }

        const rect = node.getBoundingClientRect()

        if (!rect.width || !rect.height) {
          return
        }

        state.value = {
          source: 'mouse',
          roll: -(event.clientY - rect.top - rect.height / 2) / rect.height,
          tilt: (event.clientX - rect.left - rect.width / 2) / rect.width,
        }
      }

      const handleMouseLeave = () => {
        if (!hasDeviceOrientation) {
          state.value = { source: 'mouse', roll: 0, tilt: 0 }
        }
      }

      const eventTarget: HTMLElement | Window = trackWindow ? window : node
      eventTarget.addEventListener('mousemove', handleMouseMove as EventListener)

      if (!trackWindow && resetOnLeave) {
        node.addEventListener('mouseleave', handleMouseLeave)
      }

      onCleanup(() => {
        eventTarget.removeEventListener('mousemove', handleMouseMove as EventListener)
        node.removeEventListener('mouseleave', handleMouseLeave)
      })
    },
    { immediate: true, flush: 'sync' },
  )

  if (getCurrentScope()) {
    onScopeDispose(() => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('deviceorientation', handleOrientation)
      }
    })
  }

  const isDeviceOrientation = () => state.value.source === 'deviceOrientation'

  const roll = computed(() => {
    const adjust = isDeviceOrientation()
      ? options.deviceOrientationRollAdjust
      : options.mouseRollAdjust
    return adjust ? adjust(state.value.roll) : state.value.roll
  })

  const tilt = computed(() => {
    const adjust = isDeviceOrientation()
      ? options.deviceOrientationTiltAdjust
      : options.mouseTiltAdjust
    return adjust ? adjust(state.value.tilt) : state.value.tilt
  })

  const source = computed(() => state.value.source)

  return { ref: target, roll, tilt, source }
}
