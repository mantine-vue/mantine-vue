import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByText, render, tests } from '@mantine-vue-tests/core'
import { SemiCircleProgress } from './SemiCircleProgress'

const defaultProps = {
  size: 200,
  thickness: 12,
  value: 40,
  label: 'Test label',
}

describe('@mantine-vue/core/SemiCircleProgress', () => {
  tests.itSupportsSystemProps({
    component: SemiCircleProgress,
    props: defaultProps,
    varsResolver: true,
    // `size` is a number; the shared check passes strings, which Vue rejects at runtime
    size: false,
    displayName: 'SemiCircleProgress',
    stylesApiSelectors: ['root', 'svg', 'emptySegment', 'filledSegment', 'label'],
  })

  it('renders given label', () => {
    render(() => h(SemiCircleProgress, { ...defaultProps, label: 'test-label' }))
    expect(getByText('test-label')).toBeTruthy()
  })

  it('assigns labelPosition prop to label data-position attribute', () => {
    render(() =>
      h(SemiCircleProgress, { ...defaultProps, label: 'test-label', labelPosition: 'center' }),
    )
    expect(getByText('test-label').getAttribute('data-position')).toBe('center')
  })

  it('clamps value between 0 and 100', async () => {
    const { container, rerender } = render(() =>
      h(SemiCircleProgress, { ...defaultProps, value: -10 }),
    )
    let circles = container.querySelectorAll('circle')
    expect(circles[1].getAttribute('style')).toContain('0')

    await rerender(() => h(SemiCircleProgress, { ...defaultProps, value: 150 }))
    circles = container.querySelectorAll('circle')
    const circumference = Math.PI * ((200 - 2 * 12) / 2)
    expect(circles[1].getAttribute('style')).toContain(String(circumference))
  })

  it('hides the filled segment when value is 0 to avoid a sliver', async () => {
    const { container, rerender } = render(() =>
      h(SemiCircleProgress, { ...defaultProps, value: 0 }),
    )
    let filledSegment = container.querySelectorAll('circle')[1] as SVGElement
    expect(filledSegment.style.strokeOpacity).toBe('0')

    await rerender(() => h(SemiCircleProgress, { ...defaultProps, value: 40 }))
    filledSegment = container.querySelectorAll('circle')[1] as SVGElement
    expect(filledSegment.style.strokeOpacity).not.toBe('0')
  })

  it('assigns orientation to label data-orientation attribute', () => {
    render(() =>
      h(SemiCircleProgress, { ...defaultProps, label: 'test-label', orientation: 'down' }),
    )
    expect(getByText('test-label').getAttribute('data-orientation')).toBe('down')
  })

  it('sets svg dimensions based on size prop', () => {
    const { container } = render(() => h(SemiCircleProgress, { ...defaultProps, size: 240 }))
    const svg = container.querySelector('svg')!

    expect(svg.getAttribute('width')).toBe('240')
    expect(svg.getAttribute('height')).toBe('120')
    expect(svg.getAttribute('viewBox')).toBe('0 0 240 120')
  })

  describe('Vue-specific behavior', () => {
    function withProvider(props: Record<string, any>) {
      return render(() => h(SemiCircleProgress, props)).wrapper
    }

    it('sets orientation and fill direction variables', () => {
      const wrapper = withProvider({
        value: 20,
        orientation: 'down',
        fillDirection: 'right-to-left',
        transitionDuration: 150,
      })
      const root = wrapper.find('.mantine-SemiCircleProgress-root')

      expect(root.attributes('style')).toContain('--scp-rotation: rotate(180deg) rotateY(180deg)')
      expect(root.attributes('style')).toContain('--scp-transition-duration: 150ms')
    })
  })
})
