import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Spoiler } from './Spoiler'

const defaultProps = {
  maxHeight: 100,
  showLabel: 'show',
  hideLabel: 'hide',
}

describe('@mantine-vue/core/Spoiler', () => {
  tests.itSupportsSystemProps({
    component: Spoiler,
    props: defaultProps,
    slots: { default: () => 'test-children' },
    varsResolver: true,
    children: true,
    displayName: 'Spoiler',
    stylesApiSelectors: ['root', 'content'],
  })

  describe('Vue-specific behavior', () => {
    function withProvider(props: Record<string, any> = {}) {
      return render(() =>
        h(Spoiler, { showLabel: 'Show more', hideLabel: 'Hide', maxHeight: 20, ...props }, () =>
          h('div', 'Hidden content'),
        ),
      ).wrapper
    }

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('renders content region with collapsed max height', () => {
      const wrapper = withProvider()
      const content = wrapper.find('.mantine-Spoiler-content')

      expect(content.attributes('role')).toBe('region')
      expect(content.attributes('style')).toContain(
        'max-height: calc(1.25rem * var(--mantine-scale))',
      )
      expect(wrapper.text()).toContain('Hidden content')
    })
    it('shows control when measured content exceeds maxHeight and toggles state', async () => {
      let resizeCallback: ResizeObserverCallback | undefined
      vi.stubGlobal(
        'ResizeObserver',
        vi.fn(function ResizeObserverMock(this: ResizeObserver, callback: ResizeObserverCallback) {
          resizeCallback = callback
          return {
            observe: vi.fn(),
            disconnect: vi.fn(),
          }
        }),
      )

      const wrapper = withProvider()
      resizeCallback?.(
        [{ contentRect: { width: 200, height: 120 } } as ResizeObserverEntry],
        {} as ResizeObserver,
      )
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      await nextTick()

      const control = wrapper.find('button')
      expect(control.exists()).toBe(true)
      expect(control.text()).toBe('Show more')

      await control.trigger('click')
      expect(wrapper.find('button').text()).toBe('Hide')
      expect(wrapper.find('button').attributes('aria-expanded')).toBe('true')
    })
    it('supports controlled expanded state', () => {
      const wrapper = withProvider({ expanded: true })
      expect(wrapper.find('.mantine-Spoiler-content').attributes('style') ?? '').not.toContain(
        'max-height: 1.25rem',
      )
    })
  })
})
