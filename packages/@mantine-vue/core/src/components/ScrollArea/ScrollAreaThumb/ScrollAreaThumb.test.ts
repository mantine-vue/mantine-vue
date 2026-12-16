import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
import { fireEvent, render } from '@mantine-vue-tests/core'
import { ScrollAreaRoot } from '../ScrollAreaRoot/ScrollAreaRoot'
import { provideScrollbarContext } from '../ScrollAreaScrollbar/Scrollbar.context'
import { ScrollAreaViewport } from '../ScrollAreaViewport/ScrollAreaViewport'
import { ScrollAreaThumb } from './ScrollAreaThumb'

const scrollbarContext = {
  hasThumb: true,
  scrollbar: null,
  onThumbChange: vi.fn(),
  onThumbPointerUp: vi.fn(),
  onThumbPointerDown: vi.fn(),
  onThumbPositionChange: vi.fn(),
}

const ScrollbarProvider = defineComponent({
  setup(_, { slots }) {
    provideScrollbarContext(scrollbarContext)
    return () => slots.default?.()
  },
})

/** A deactivated `KeepAlive` keeps the thumb mounted while it is hidden. */
function renderThumb() {
  const visible = ref(true)
  const result = render(() =>
    h(ScrollAreaRoot, { getStyles: () => ({ className: '', style: {} }) }, () => [
      h(ScrollAreaViewport, { 'data-testid': 'viewport' }),
      h(ScrollbarProvider, null, () =>
        h(KeepAlive, null, [visible.value ? h(ScrollAreaThumb, { forceMount: true }) : null]),
      ),
    ]),
  )
  const viewport = result.container.querySelector('[data-testid="viewport"]') as HTMLElement
  return { ...result, viewport, visible }
}

describe('@mantine-vue/core/ScrollAreaThumb', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('stops requesting animation frames when unmounted before the scroll debounce ends', async () => {
    const requestFrame = vi.spyOn(window, 'requestAnimationFrame')
    const { unmount, viewport } = renderThumb()
    await nextTick()

    await fireEvent.dispatch(viewport, new Event('scroll'))
    vi.advanceTimersByTime(20)
    expect(requestFrame).toHaveBeenCalled()

    unmount()
    const frameCount = requestFrame.mock.calls.length
    vi.advanceTimersByTime(200)

    expect(requestFrame).toHaveBeenCalledTimes(frameCount)
  })

  it('stops requesting animation frames while deactivated and restarts after activation', async () => {
    const requestFrame = vi.spyOn(window, 'requestAnimationFrame')
    const { viewport, visible } = renderThumb()
    await nextTick()

    await fireEvent.dispatch(viewport, new Event('scroll'))
    vi.advanceTimersByTime(20)
    expect(requestFrame).toHaveBeenCalled()

    visible.value = false
    await nextTick()

    const frameCount = requestFrame.mock.calls.length
    vi.advanceTimersByTime(200)
    expect(requestFrame).toHaveBeenCalledTimes(frameCount)

    visible.value = true
    await nextTick()
    await fireEvent.dispatch(viewport, new Event('scroll'))
    expect(requestFrame.mock.calls.length).toBeGreaterThan(frameCount)
  })
})
