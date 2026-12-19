import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { fireEvent, render } from '@mantine-vue-tests/core'
import { DirectionProvider } from '../../core'
import { ScrollArea } from './ScrollArea'

const getViewport = (container: Element) =>
  container.querySelector<HTMLElement>('.mantine-ScrollArea-viewport')!

function setMetrics(viewport: HTMLElement, metrics: Record<string, number>) {
  Object.entries(metrics).forEach(([key, value]) =>
    Object.defineProperty(viewport, key, { value, configurable: true }),
  )
}

const content = () => h('div', { style: { width: '500px', height: '500px' } }, 'Content')

describe('@mantine-vue/core/ScrollArea scrollFade', () => {
  it('does not set scroll fade attributes when scrollFade is not set', () => {
    const { container } = render(() => h(ScrollArea, { h: 100 }, content))
    const viewport = getViewport(container)
    expect(viewport.hasAttribute('data-scroll-fade')).toBe(false)
    expect(viewport.hasAttribute('data-fade-top')).toBe(false)
    expect(viewport.hasAttribute('data-fade-bottom')).toBe(false)
  })

  it('resolves true to the scrollbars axis', () => {
    const { container } = render(() => [
      h(ScrollArea, { h: 100, scrollFade: true }, content),
      h(ScrollArea, { h: 100, scrollFade: true, scrollbars: 'y' }, content),
      h(ScrollArea, { h: 100, scrollFade: true, scrollbars: false }, content),
    ])
    const viewports = container.querySelectorAll('.mantine-ScrollArea-viewport')
    expect(viewports[0].getAttribute('data-scroll-fade')).toBe('xy')
    expect(viewports[1].getAttribute('data-scroll-fade')).toBe('y')
    expect(viewports[2].hasAttribute('data-scroll-fade')).toBe(false)
  })

  it('sets the --scrollarea-fade-size variable from scrollFadeSize', () => {
    const { container } = render(() =>
      h(ScrollArea, { h: 100, scrollFade: true, scrollFadeSize: 40 }, content),
    )
    expect(
      container
        .querySelector<HTMLElement>('.mantine-ScrollArea-root')!
        .style.getPropertyValue('--scrollarea-fade-size'),
    ).toBe('calc(2.5rem * var(--mantine-scale))')
  })

  it('shows the end fade and hides the start fade based on vertical scroll position', async () => {
    const { container } = render(() => h(ScrollArea, { h: 100, scrollFade: 'y' }, content))
    const viewport = getViewport(container)
    setMetrics(viewport, { scrollHeight: 500, clientHeight: 100, scrollTop: 0 })
    await fireEvent.dispatch(viewport, new Event('scroll'))
    expect(viewport.hasAttribute('data-fade-top')).toBe(false)
    expect(viewport.hasAttribute('data-fade-bottom')).toBe(true)

    setMetrics(viewport, { scrollTop: 200 })
    await fireEvent.dispatch(viewport, new Event('scroll'))
    expect(viewport.hasAttribute('data-fade-top')).toBe(true)
    expect(viewport.hasAttribute('data-fade-bottom')).toBe(true)

    setMetrics(viewport, { scrollTop: 400 })
    await fireEvent.dispatch(viewport, new Event('scroll'))
    expect(viewport.hasAttribute('data-fade-top')).toBe(true)
    expect(viewport.hasAttribute('data-fade-bottom')).toBe(false)
  })

  it('recomputes fade attributes when the fade axis changes', async () => {
    const axis = ref<'x' | 'y'>('x')
    const { container } = render(() => h(ScrollArea, { w: 100, scrollFade: axis.value }, content))
    const viewport = getViewport(container)
    setMetrics(viewport, {
      scrollWidth: 500,
      clientWidth: 100,
      scrollHeight: 500,
      clientHeight: 100,
      scrollLeft: 200,
      scrollTop: 200,
    })
    await fireEvent.dispatch(viewport, new Event('scroll'))
    expect(viewport.hasAttribute('data-fade-left')).toBe(true)
    expect(viewport.hasAttribute('data-fade-right')).toBe(true)
    expect(viewport.hasAttribute('data-fade-top')).toBe(false)

    axis.value = 'y'
    await nextTick()
    await nextTick()
    expect(viewport.hasAttribute('data-fade-left')).toBe(false)
    expect(viewport.hasAttribute('data-fade-right')).toBe(false)
    expect(viewport.hasAttribute('data-fade-top')).toBe(true)
    expect(viewport.hasAttribute('data-fade-bottom')).toBe(true)
  })

  it('mirrors horizontal fades in RTL', async () => {
    const { container } = render(() =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        h(ScrollArea, { w: 100, scrollFade: 'x' }, content),
      ),
    )
    const viewport = getViewport(container)
    setMetrics(viewport, { scrollWidth: 500, clientWidth: 100, scrollLeft: 0 })
    await fireEvent.dispatch(viewport, new Event('scroll'))
    expect(viewport.hasAttribute('data-fade-right')).toBe(false)
    expect(viewport.hasAttribute('data-fade-left')).toBe(true)

    setMetrics(viewport, { scrollLeft: -400 })
    await fireEvent.dispatch(viewport, new Event('scroll'))
    expect(viewport.hasAttribute('data-fade-right')).toBe(true)
    expect(viewport.hasAttribute('data-fade-left')).toBe(false)
  })
})
