import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Space } from './Space'

const defaultProps = {}

describe('@mantine-vue/core/Space', () => {
  tests.itSupportsSystemProps({
    component: Space,
    props: defaultProps,
    children: true,
    classes: false,
    displayName: 'Space',
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
      return render(() => h(component, props, children)).wrapper
    }

    it('renders Space dimensions through Box sizing props', () => {
      const wrapper = withProvider(Space, { w: 16, h: '2rem' })
      const node = wrapper.find('div')

      expect(node.attributes('style')).toContain('width: calc(1rem * var(--mantine-scale))')
      expect(node.attributes('style')).toContain('height: 2rem')
      expect(node.attributes('style')).toContain('min-width: calc(1rem * var(--mantine-scale))')
      expect(node.attributes('style')).toContain('min-height: 2rem')
    })
  })
})
