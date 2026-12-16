import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { ThemeIcon } from './ThemeIcon'

const defaultProps = {}

describe('@mantine-vue/core/ThemeIcon', () => {
  tests.itSupportsSystemProps({
    component: ThemeIcon,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'ThemeIcon',
    stylesApiSelectors: ['root'],
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
      return render(() => h(component, props, children)).wrapper
    }

    it('renders ThemeIcon with variant resolver variables', () => {
      const wrapper = withProvider(
        ThemeIcon,
        { color: 'green', variant: 'light', size: 'xl', radius: 'md' },
        () => h('span', 'i'),
      )
      const root = wrapper.find('.mantine-ThemeIcon-root')

      expect(root.attributes('data-variant')).toBe('light')
      expect(root.attributes('style')).toContain('--ti-size: var(--ti-size-xl)')
      expect(root.attributes('style')).toContain('--ti-radius: var(--mantine-radius-md)')
      expect(root.attributes('style')).toContain('--ti-bg: var(--mantine-color-green-light)')
      expect(root.attributes('style')).toContain(
        '--ti-color: var(--mantine-color-green-light-color)',
      )
      expect(root.text()).toBe('i')
    })
  })
})
