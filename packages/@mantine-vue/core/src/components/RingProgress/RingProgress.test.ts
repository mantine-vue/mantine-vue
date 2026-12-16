import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { render, tests, userEvent } from '@mantine-vue-tests/core'
import { RingProgress } from './RingProgress'

const defaultProps = {
  size: 100,
  thickness: 10,
  label: 'test',
  sections: [{ value: 20, color: 'orange' }],
}

describe('@mantine-vue/core/RingProgress', () => {
  tests.itSupportsSystemProps({
    component: RingProgress,
    props: defaultProps,
    varsResolver: true,
    // `size` is a number; the shared check passes strings, which Vue rejects at runtime
    size: false,
    displayName: 'RingProgress',
    stylesApiSelectors: ['root', 'svg', 'curve', 'label'],
  })

  it('clamps thickness to size / 4', () => {
    const { container } = render(() =>
      h(RingProgress, { sections: [{ value: 50, color: 'blue' }], size: 100, thickness: 50 }),
    )
    container.querySelectorAll('circle').forEach((circle) => {
      expect(Number(circle.getAttribute('stroke-width'))).toBeLessThanOrEqual(25)
    })
  })

  it('handles sections summing to > 100', () => {
    const { container } = render(() =>
      h(RingProgress, {
        sections: [
          { value: 60, color: 'blue' },
          { value: 60, color: 'red' },
        ],
      }),
    )
    expect(container.querySelectorAll('circle').length).toBeGreaterThanOrEqual(3)
  })

  it('forwards section event handlers', async () => {
    const handleClick = vi.fn()
    const { container } = render(() =>
      h(RingProgress, { sections: [{ value: 50, color: 'blue', onClick: handleClick }] }),
    )

    for (const circle of Array.from(container.querySelectorAll('circle'))) {
      await userEvent.click(circle)
    }

    expect(handleClick).toHaveBeenCalled()
  })

  it('applies roundCaps to appropriate curves', () => {
    const { container } = render(() =>
      h(RingProgress, {
        sections: [
          { value: 40, color: 'blue' },
          { value: 30, color: 'red' },
        ],
        roundCaps: true,
      }),
    )
    const roundCaps = Array.from(container.querySelectorAll('circle')).filter(
      (circle) => circle.getAttribute('stroke-linecap') === 'round',
    )
    expect(roundCaps.length).toBeGreaterThan(0)
  })

  it('renders label when provided', () => {
    const { container } = render(() =>
      h(RingProgress, {
        sections: [{ value: 50, color: 'blue' }],
        label: h('span', { 'data-testid': 'test-label' }, '50%'),
      }),
    )
    expect(container.querySelector('[data-testid="test-label"]')).not.toBe(null)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(props: Record<string, any>, slots?: Record<string, any>) {
      return render(() => h(RingProgress, props, slots)).wrapper
    }

    it('renders label and svg geometry', () => {
      const wrapper = withProvider({
        size: 100,
        thickness: 10,
        label: 'Progress label',
        sections: [{ value: 20, color: 'orange' }],
      })

      expect(wrapper.find('.mantine-RingProgress-label').text()).toBe('Progress label')
      expect(wrapper.find('svg').attributes('viewBox')).toBe('0 0 100 100')
      expect(wrapper.find('.mantine-RingProgress-root').attributes('style')).toContain(
        '--rp-size: calc(6.25rem * var(--mantine-scale))',
      )
    })
    it('applies transition duration, start angle, and section gaps', () => {
      const wrapper = withProvider({
        sections: [{ value: 50, color: 'blue' }],
        transitionDuration: 150,
        startAngle: 180,
        sectionGap: 36,
      })

      const root = wrapper.find('.mantine-RingProgress-root')
      const svg = wrapper.find('.mantine-RingProgress-svg')
      const section = wrapper.findAll('circle')[1]

      expect(root.attributes('style')).toContain('--rp-transition-duration: 150ms')
      expect(svg.attributes('style')).toContain('--rp-start-angle: 180deg')
      expect(section.attributes('stroke-dasharray')).toContain('40')
    })
  })
})
