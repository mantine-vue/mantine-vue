import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { fireEvent, render, tests } from '@mantine-vue-tests/core'
import { Tilt } from './Tilt'
import { TiltLayer } from './TiltLayer/TiltLayer'

function mockRect(node: Element) {
  node.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0 }) as DOMRect
}

const mouseMove = (target: Element, clientX: number, clientY: number) =>
  fireEvent.dispatch(target, new MouseEvent('mousemove', { bubbles: true, clientX, clientY }))

const content = () => h('div', 'content')

function renderTilt(props: Record<string, any> = {}, children = content) {
  const result = render(() => h(Tilt, props, { default: children }))
  const root = result.container.querySelector('.mantine-Tilt-root')!
  mockRect(root)
  return {
    ...result,
    root,
    content: () => result.container.querySelector('.mantine-Tilt-content') as HTMLElement,
  }
}

describe('@mantine-vue/core/Tilt', () => {
  tests.itSupportsSystemProps({
    component: Tilt,
    props: { withGlare: true },
    slots: { default: () => h(Tilt.Layer, null, () => 'content') },
    varsResolver: true,
    size: false,
    displayName: 'Tilt',
    stylesApiSelectors: ['root', 'content', 'glare', 'layer'],
  })

  it('exposes TiltLayer as Tilt.Layer', () => {
    expect(Tilt.Layer).toBe(TiltLayer)
  })

  it('renders glare only when withGlare is set', async () => {
    const { container, rerender } = render(() => h(Tilt, null, { default: content }))
    expect(container.querySelector('.mantine-Tilt-glare')).toBeNull()

    await rerender(() => h(Tilt, { withGlare: true }, { default: content }))
    expect(container.querySelector('.mantine-Tilt-glare')).not.toBeNull()
  })

  it('sets data-track-window attribute when trackWindow is set', async () => {
    const { container, rerender } = render(() => h(Tilt, null, { default: content }))
    expect(container.querySelector('.mantine-Tilt-root')!.hasAttribute('data-track-window')).toBe(
      false,
    )

    await rerender(() => h(Tilt, { trackWindow: true }, { default: content }))
    expect(container.querySelector('.mantine-Tilt-root')!.hasAttribute('data-track-window')).toBe(
      true,
    )
  })

  it('rotates the content based on the pointer position', async () => {
    const view = renderTilt({ maxRotate: 20 })
    await mouseMove(view.root, 200, 0)

    expect(view.content().style.transform).toContain('rotateX(20deg)')
    expect(view.content().style.transform).toContain('rotateY(20deg)')
  })

  it('shifts Tilt.Layer based on its depth', async () => {
    const view = renderTilt({}, () => h(Tilt.Layer, { depth: 1, shift: 20 }, () => 'layer'))
    await mouseMove(view.root, 200, 0)

    const layer = view.container.querySelector('.mantine-Tilt-layer') as HTMLElement
    expect(layer.style.transform).toBe('translate(20px, -20px)')
  })

  it('resets the content when the pointer leaves', async () => {
    const view = renderTilt({ maxRotate: 20 })
    await mouseMove(view.root, 200, 0)
    expect(view.content().style.transform).toContain('rotateX(20deg)')

    await fireEvent.mouseLeave(view.root)
    expect(view.content().style.transform).toBe('rotateX(0deg) rotateY(0deg)')
  })

  it('moves the glare towards the pointer', async () => {
    const view = renderTilt({ withGlare: true })
    await mouseMove(view.root, 200, 0)

    const glare = view.container.querySelector('.mantine-Tilt-glare') as HTMLElement
    expect(glare.style.getPropertyValue('--tilt-glare-transform')).toBe('translate(28%, -28%)')
    expect(glare.style.transform).toBe('')
  })

  it('uses transitionDuration while moving and twice the duration on reset by default', async () => {
    const view = renderTilt({ transitionDuration: 100 })

    await mouseMove(view.root, 200, 0)
    expect(view.content().style.transition).toBe('transform 100ms ease-out')

    await fireEvent.mouseLeave(view.root)
    expect(view.content().style.transition).toBe('transform 200ms ease-out')
  })

  it('uses resetTransitionDuration when the content returns to the neutral position', async () => {
    const view = renderTilt({ transitionDuration: 100, resetTransitionDuration: 600 })

    await mouseMove(view.root, 200, 0)
    expect(view.content().style.transition).toBe('transform 100ms ease-out')

    await fireEvent.mouseLeave(view.root)
    expect(view.content().style.transition).toBe('transform 600ms ease-out')
  })

  it('clamps rotation to maxRotate when the pointer is outside the element with trackWindow', async () => {
    const view = renderTilt({ trackWindow: true, maxRotate: 20 })

    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 2000, clientY: 1000 }))
    await nextTick()

    expect(view.content().style.transform).toBe('rotateX(-20deg) rotateY(20deg)')
  })

  it('does not rotate the content when reduced motion is preferred', async () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    try {
      const view = renderTilt({ maxRotate: 20 })
      await nextTick()
      await mouseMove(view.root, 200, 0)
      expect(view.content().style.transform).toBe('rotateX(0deg) rotateY(0deg)')
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })
})
