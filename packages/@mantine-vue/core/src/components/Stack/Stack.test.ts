import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Stack } from './Stack'

const defaultProps = {}

describe('@mantine-vue/core/Stack', () => {
  tests.itSupportsSystemProps({
    component: Stack,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Stack',
    stylesApiSelectors: ['root'],
  })

  describe('Vue-specific behavior', () => {
    it('withProps is chainable and caller props win', () => {
      const Fixed = Stack.withProps({ gap: 'xl' })
      const Rechained = Fixed.withProps({ align: 'center' })

      expect(typeof Rechained.withProps).toBe('function')

      const { container } = render(() => h(Rechained, { gap: 'xs' }))
      const root = container.querySelector<HTMLElement>('.mantine-Stack-root')!

      expect(root.style.getPropertyValue('--stack-gap')).toBe('var(--mantine-spacing-xs)')
      expect(root.style.getPropertyValue('--stack-align')).toBe('center')
    })
  })
})
