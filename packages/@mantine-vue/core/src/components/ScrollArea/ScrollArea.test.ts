import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { fireEvent, flush, render, tests } from '@mantine-vue-tests/core'
import { ScrollArea } from './ScrollArea'

const defaultProps = {
  type: 'always',
}

const content = (style: Record<string, any>) => () => h('div', { style }, 'Content')

function getViewport(container: Element) {
  const viewport = container.querySelector('[data-scrollarea-viewport]') as HTMLElement | null

  if (!viewport) {
    throw new Error('Viewport not found')
  }

  return viewport
}

function setScroll(viewport: HTMLElement, values: Record<string, number>) {
  Object.entries(values).forEach(([key, value]) => {
    Object.defineProperty(viewport, key, { value, configurable: true })
  })
}

function mockResizeObserver(observe: () => void, unobserve: () => void) {
  const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'ResizeObserver')

  Object.defineProperty(window, 'ResizeObserver', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation(function ResizeObserver() {
      return { observe, unobserve, disconnect: vi.fn() }
    }),
  })

  return () => {
    if (originalDescriptor) {
      Object.defineProperty(window, 'ResizeObserver', originalDescriptor)
    } else {
      Reflect.deleteProperty(window, 'ResizeObserver')
    }
  }
}

describe('@mantine-vue/core/ScrollArea', () => {
  tests.itSupportsSystemProps({
    component: ScrollArea,
    props: defaultProps,
    slots: { default: () => 'test' },
    varsResolver: true,
    children: true,
    displayName: 'ScrollArea',
    stylesApiSelectors: ['root', 'viewport'],
  })

  it('calls onScrollPositionChange when scrolled', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(
        ScrollArea,
        { h: 100, w: 100, onScrollPositionChange: spy },
        content({ height: '500px', width: '500px' }),
      ),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollTop: 50, scrollLeft: 25 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).toHaveBeenCalledWith({ x: 25, y: 50 })
  })

  it('calls onBottomReached when scrolled to bottom', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(ScrollArea, { h: 100, onBottomReached: spy }, content({ height: '500px' })),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollHeight: 500, clientHeight: 100, scrollTop: 400 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls onBottomReached when rounded dimensions leave a 1px difference at the bottom', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(ScrollArea, { h: 100, onBottomReached: spy }, content({ height: '500px' })),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollHeight: 2789, clientHeight: 416, scrollTop: 2372 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does not call onBottomReached when more than 1px away from the bottom', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(ScrollArea, { h: 100, onBottomReached: spy }, content({ height: '500px' })),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollHeight: 500, clientHeight: 100, scrollTop: 398.9 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).not.toHaveBeenCalled()
  })

  it('calls onTopReached when scrolled to top', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(ScrollArea, { h: 100, onTopReached: spy }, content({ height: '500px' })),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollTop: 50 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    setScroll(viewport, { scrollTop: 0 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls onLeftReached when scrolled to left', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(ScrollArea, { w: 100, onLeftReached: spy }, content({ width: '500px' })),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollLeft: 50 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    setScroll(viewport, { scrollLeft: 0 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls onRightReached when scrolled to right', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(ScrollArea, { w: 100, onRightReached: spy }, content({ width: '500px' })),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollWidth: 500, clientWidth: 100, scrollLeft: 400 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls onRightReached when rounded dimensions leave a 1px difference at the right edge', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(ScrollArea, { w: 100, onRightReached: spy }, content({ width: '500px' })),
    )

    const viewport = getViewport(container)
    setScroll(viewport, { scrollWidth: 500, clientWidth: 100, scrollLeft: 399 })
    await fireEvent.dispatch(viewport, new Event('scroll'))

    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls scrollTo with startScrollPosition on mount', async () => {
    const scrollToSpy = vi.fn()
    const originalScrollTo = Element.prototype.scrollTo
    Element.prototype.scrollTo = scrollToSpy

    try {
      render(() =>
        h(
          ScrollArea,
          { h: 100, w: 100, startScrollPosition: { x: 50, y: 100 } },
          content({ height: '500px', width: '500px' }),
        ),
      )
      await flush()

      expect(scrollToSpy).toHaveBeenCalledWith({ left: 50, top: 100 })
    } finally {
      Element.prototype.scrollTo = originalScrollTo
    }
  })

  it('does not call scrollTo when startScrollPosition is not provided', async () => {
    const scrollToSpy = vi.fn()
    const originalScrollTo = Element.prototype.scrollTo
    Element.prototype.scrollTo = scrollToSpy

    try {
      render(() => h(ScrollArea, { h: 100, w: 100 }, content({ height: '500px', width: '500px' })))
      await flush()

      expect(scrollToSpy).not.toHaveBeenCalled()
    } finally {
      Element.prototype.scrollTo = originalScrollTo
    }
  })

  it('does not call boundary callbacks multiple times when at boundary', async () => {
    const topSpy = vi.fn()
    const bottomSpy = vi.fn()
    const { container } = render(() =>
      h(
        ScrollArea,
        { h: 100, onTopReached: topSpy, onBottomReached: bottomSpy },
        content({ height: '500px' }),
      ),
    )

    const viewport = getViewport(container)
    const scroll = () => fireEvent.dispatch(viewport, new Event('scroll'))

    setScroll(viewport, { scrollTop: 200, scrollHeight: 500, clientHeight: 100 })
    await scroll()

    setScroll(viewport, { scrollTop: 0 })
    await scroll()
    await scroll()
    await scroll()

    expect(topSpy).toHaveBeenCalledTimes(1)
    expect(bottomSpy).toHaveBeenCalledTimes(0)

    setScroll(viewport, { scrollTop: 200 })
    await scroll()

    setScroll(viewport, { scrollTop: 400 })
    await scroll()
    await scroll()

    expect(bottomSpy).toHaveBeenCalledTimes(1)
  })

  it('observes viewport when offsetScrollbars is present', () => {
    const observe = vi.fn()
    const unobserve = vi.fn()
    const restoreResizeObserver = mockResizeObserver(observe, unobserve)

    try {
      render(() =>
        h(ScrollArea, { h: 100, offsetScrollbars: 'present' }, content({ height: '500px' })),
      )

      expect(observe).toHaveBeenCalled()
    } finally {
      restoreResizeObserver()
    }
  })

  it('sets data-vertical-scrollbar-position on viewport and scrollbars when verticalScrollbarPosition is set', () => {
    const { container } = render(() =>
      h(
        ScrollArea,
        { type: 'always', h: 100, verticalScrollbarPosition: 'right' },
        content({ height: '500px', width: '500px' }),
      ),
    )

    const viewport = container.querySelector('[data-scrollarea-viewport]')!
    const verticalScrollbar = container.querySelector('[data-orientation="vertical"]')!
    const horizontalScrollbar = container.querySelector('[data-orientation="horizontal"]')!

    expect(viewport.getAttribute('data-vertical-scrollbar-position')).toBe('right')
    expect(verticalScrollbar.getAttribute('data-vertical-scrollbar-position')).toBe('right')
    expect(horizontalScrollbar.getAttribute('data-vertical-scrollbar-position')).toBe('right')
  })

  it('does not set data-vertical-scrollbar-position when verticalScrollbarPosition is omitted', () => {
    const { container } = render(() =>
      h(ScrollArea, { type: 'always', h: 100 }, content({ height: '500px', width: '500px' })),
    )

    const viewport = container.querySelector('[data-scrollarea-viewport]')!
    const verticalScrollbar = container.querySelector('[data-orientation="vertical"]')!

    expect(viewport.hasAttribute('data-vertical-scrollbar-position')).toBe(false)
    expect(verticalScrollbar.hasAttribute('data-vertical-scrollbar-position')).toBe(false)
  })

  it('does not set --scrollarea-offset-size by default', () => {
    const { container } = render(() => h(ScrollArea, { scrollbarSize: 6 }))
    const root = container.querySelector('.mantine-ScrollArea-root') as HTMLElement

    expect(root.style.getPropertyValue('--scrollarea-offset-size')).toBe('')
  })
})

describe('@mantine-vue/core/ScrollAreaAutosize', () => {
  tests.itSupportsSystemProps({
    component: ScrollArea.Autosize,
    props: defaultProps,
    slots: { default: () => 'test' },
    children: true,
    displayName: 'ScrollAreaAutosize',
  })

  it('observes viewport when onOverflowChange is provided', () => {
    const observe = vi.fn()
    const unobserve = vi.fn()
    const restoreResizeObserver = mockResizeObserver(observe, unobserve)

    try {
      render(() =>
        h(ScrollArea.Autosize, { h: 100, onOverflowChange: vi.fn() }, content({ height: '500px' })),
      )

      expect(observe).toHaveBeenCalled()
    } finally {
      restoreResizeObserver()
    }
  })
})

describe('@mantine-vue/core/ScrollArea Vue-specific behavior', () => {
  function withProvider(props: Record<string, any> = {}, children?: any) {
    return render(() => h(ScrollArea, props, children)).wrapper
  }

  function setViewportOverflow(
    viewport: HTMLDivElement,
    { x = false, y = false }: { x?: boolean; y?: boolean },
  ) {
    Object.defineProperty(viewport, 'offsetWidth', { value: 100, configurable: true })
    Object.defineProperty(viewport, 'offsetHeight', { value: 100, configurable: true })
    Object.defineProperty(viewport, 'scrollWidth', { value: x ? 200 : 100, configurable: true })
    Object.defineProperty(viewport, 'scrollHeight', { value: y ? 200 : 100, configurable: true })
  }

  it('sets scrollbar and thumb css variables from measured dimensions', async () => {
    const resizeCallbacks: ResizeObserverCallback[] = []
    const animationFrameCallbacks: FrameRequestCallback[] = []

    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      animationFrameCallbacks.push(callback)
      return animationFrameCallbacks.length
    })
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function ResizeObserverMock(this: ResizeObserver, callback: ResizeObserverCallback) {
        resizeCallbacks.push(callback)
        this.observe = vi.fn()
        this.unobserve = vi.fn()
        this.disconnect = vi.fn()
      }),
    )

    const wrapper = withProvider({ type: 'always', scrollbars: 'y' }, () =>
      h('div', { style: { height: '400px' } }, 'Content'),
    )
    const viewport = wrapper.find('.mantine-ScrollArea-viewport').element as HTMLDivElement
    const scrollbar = wrapper.find('.mantine-ScrollArea-scrollbar').element as HTMLDivElement

    Object.defineProperty(viewport, 'scrollHeight', { value: 400, configurable: true })
    Object.defineProperty(viewport, 'offsetHeight', { value: 100, configurable: true })
    Object.defineProperty(scrollbar, 'clientHeight', { value: 100, configurable: true })
    resizeCallbacks.forEach((callback) =>
      callback([] as unknown as ResizeObserverEntry[], {} as ResizeObserver),
    )
    animationFrameCallbacks.splice(0).forEach((callback) => callback(0))
    await nextTick()
    await nextTick()

    const thumb = wrapper.find('.mantine-ScrollArea-thumb')
    expect(wrapper.find('.mantine-ScrollArea-scrollbar').attributes('style')).toContain(
      '--sa-thumb-height: 25px',
    )
    expect(thumb.exists()).toBe(true)
    expect(thumb.attributes('style')).toContain('--thumb-opacity: 1')

    vi.unstubAllGlobals()
  })
  it('renders viewport, content, scrollbars, and children', () => {
    const wrapper = withProvider({ type: 'always', scrollbars: 'xy' }, () => h('div', 'Content'))

    expect(wrapper.find('.mantine-ScrollArea-root').exists()).toBe(true)
    expect(wrapper.find('.mantine-ScrollArea-viewport').exists()).toBe(true)
    expect(wrapper.find('.mantine-ScrollArea-content').text()).toBe('Content')
    expect(wrapper.findAll('.mantine-ScrollArea-scrollbar')).toHaveLength(2)
    expect(wrapper.find('.mantine-ScrollArea-scrollbar').attributes('style')).toContain(
      'position: absolute',
    )
    expect(wrapper.find('.mantine-ScrollArea-scrollbar').attributes('data-mantine-scrollbar')).toBe(
      'true',
    )
    expect(wrapper.find('.mantine-ScrollArea-root').attributes('style')).toContain(
      '--sa-corner-width: 0px',
    )
    expect(wrapper.find('.mantine-ScrollArea-root').attributes('style')).toContain(
      '--sa-corner-height: 0px',
    )
  })
  it('shows scrollbars according to type prop', async () => {
    vi.useFakeTimers()

    const always = withProvider({ type: 'always', scrollbars: 'xy' }, () => 'Content')
    expect(
      always.findAll('.mantine-ScrollArea-scrollbar').map((node) => node.attributes('data-state')),
    ).toEqual(['visible', 'visible'])

    const never = withProvider({ type: 'never', scrollbars: 'xy' }, () => 'Content')
    expect(
      never
        .findAll('.mantine-ScrollArea-scrollbar')
        .every((node) => node.attributes('data-hidden') === 'true'),
    ).toBe(true)

    const auto = withProvider({ type: 'auto', scrollbars: 'xy' }, () => 'Content')
    const autoViewport = auto.find('.mantine-ScrollArea-viewport').element as HTMLDivElement
    setViewportOverflow(autoViewport, { y: true })
    await auto.find('.mantine-ScrollArea-viewport').trigger('scroll')
    expect(
      auto.findAll('.mantine-ScrollArea-scrollbar').map((node) => node.attributes('data-state')),
    ).toEqual(['hidden', 'visible'])

    const hover = withProvider({ type: 'hover', scrollbars: 'y' }, () => 'Content')
    const hoverViewport = hover.find('.mantine-ScrollArea-viewport').element as HTMLDivElement
    setViewportOverflow(hoverViewport, { y: true })
    await hover.find('.mantine-ScrollArea-viewport').trigger('scroll')
    expect(hover.find('.mantine-ScrollArea-scrollbar').attributes('data-state')).toBe('hidden')
    await hover.find('.mantine-ScrollArea-root').trigger('pointerenter')
    expect(hover.find('.mantine-ScrollArea-scrollbar').attributes('data-state')).toBe('visible')

    const scroll = withProvider({ type: 'scroll', scrollHideDelay: 100, scrollbars: 'y' }, () =>
      h('div', 'Content'),
    )
    const scrollViewport = scroll.find('.mantine-ScrollArea-viewport').element as HTMLDivElement
    setViewportOverflow(scrollViewport, { y: true })
    Object.defineProperty(scrollViewport, 'scrollTop', { value: 10, configurable: true })
    await scroll.find('.mantine-ScrollArea-viewport').trigger('scroll')
    expect(scroll.find('.mantine-ScrollArea-scrollbar').attributes('data-state')).toBe('visible')
    vi.advanceTimersByTime(100)
    await nextTick()
    expect(scroll.find('.mantine-ScrollArea-scrollbar').attributes('data-state')).toBe('hidden')

    vi.useRealTimers()
  })
})
