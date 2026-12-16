import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createContextContainer, render, userEvent } from '@mantine-vue-tests/core'
import { Tour, TourOverlay } from './Tour'

const TestContainer = createContextContainer(TourOverlay, Tour.Root, {
  active: true,
  stepsCount: 1,
  withinPortal: false,
})
const PaddedContainer = createContextContainer(TourOverlay, Tour.Root, {
  active: true,
  stepsCount: 1,
  withinPortal: false,
  spotlightPadding: 10,
  spotlightRadius: 6,
})

const defaultProps = {}
const targetRect = { top: 100, left: 200, width: 50, height: 30 }

describe('@mantine-vue/core/TourOverlay', () => {
  it('has correct component name', () => {
    expect((TourOverlay as any).name).toBe('TourOverlay')
  })

  it('renders svg overlay', () => {
    const { container } = render(() => h(TestContainer, defaultProps))
    expect(container.querySelector('svg')).not.toBe(null)
  })

  it('renders spotlight rect when targetRect is provided', () => {
    const { container } = render(() => h(TestContainer, { ...defaultProps, targetRect }))
    expect(container.querySelectorAll('mask rect').length).toBe(2)
  })

  it('derives spotlight geometry from targetRect, spotlightPadding and spotlightRadius', () => {
    const { container } = render(() => h(PaddedContainer, { ...defaultProps, targetRect }))
    const spotlight = container.querySelector('mask rect:nth-child(2)')!
    expect(spotlight.getAttribute('x')).toBe('190')
    expect(spotlight.getAttribute('y')).toBe('90')
    expect(spotlight.getAttribute('width')).toBe('70')
    expect(spotlight.getAttribute('height')).toBe('50')
    expect(spotlight.getAttribute('rx')).toBe('6')
    expect(spotlight.getAttribute('ry')).toBe('6')
  })

  it('keeps spotlightRadius={0}', () => {
    const Container = createContextContainer(TourOverlay, Tour.Root, {
      active: true,
      stepsCount: 1,
      withinPortal: false,
      spotlightRadius: 0,
    })
    const { container } = render(() => h(Container, { targetRect }))
    expect(container.querySelector('mask rect:nth-child(2)')!.getAttribute('rx')).toBe('0')
  })

  it('does not render spotlight rect when targetRect is null', () => {
    const { container } = render(() => h(TestContainer, { ...defaultProps, targetRect: null }))
    expect(container.querySelectorAll('mask rect').length).toBe(1)
  })

  it('renders an even-odd hit path with a hole at targetRect when withInteraction is set', () => {
    const { container } = render(() => h(PaddedContainer, { withInteraction: true, targetRect }))
    const svg = container.querySelector('svg')!
    const hitPath = svg.querySelector<SVGPathElement>(':scope > path')!
    expect(svg.hasAttribute('data-with-overlay-interaction')).toBe(true)
    expect(hitPath.getAttribute('fill-rule')).toBe('evenodd')
    expect(hitPath.style.pointerEvents).toBe('auto')
    expect(hitPath.getAttribute('d')).toBe(
      'M-100000 -100000H100000V100000H-100000Z' +
        'M196 90H254A6 6 0 0 1 260 96V134A6 6 0 0 1 254 140H196A6 6 0 0 1 190 134V96A6 6 0 0 1 196 90Z',
    )
  })

  it('does not render the hit path without withInteraction', () => {
    const { container } = render(() => h(TestContainer, { targetRect }))
    expect(container.querySelector('svg > path')).toBe(null)
  })

  it('closes on hit path click with withInteraction and closeOnOverlayClick', async () => {
    const onClose = vi.fn()
    const Container = createContextContainer(TourOverlay, Tour.Root, {
      active: true,
      stepsCount: 1,
      withinPortal: false,
      closeOnOverlayClick: true,
      onClose,
    })
    const { container } = render(() => h(Container, { withInteraction: true, targetRect }))
    await userEvent.click(container.querySelector('svg > path')!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  describe('Vue-specific behavior', () => {
    it('uses Tour.Root withOverlayInteraction when withInteraction is not set', () => {
      const Container = createContextContainer(TourOverlay, Tour.Root, {
        active: true,
        stepsCount: 1,
        withinPortal: false,
        withOverlayInteraction: true,
      })
      const { container } = render(() => h(Container, { targetRect }))
      expect(container.querySelector('svg > path')).not.toBe(null)
    })

    it('emits click', async () => {
      const onClick = vi.fn()
      const { container } = render(() => h(TestContainer, { onClick }))
      await userEvent.click(container.querySelector('svg')!)
      expect(onClick).toHaveBeenCalledTimes(1)
    })
  })
})
