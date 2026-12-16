import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Skeleton } from './Skeleton'

const defaultProps = {}

const root = (container: Element) => container.querySelector('.mantine-Skeleton-root')!

describe('@mantine-vue/core/Skeleton', () => {
  tests.itSupportsSystemProps({
    component: Skeleton,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Skeleton',
    stylesApiSelectors: ['root'],
  })

  it('sets data-visible attribute based on visible prop', async () => {
    const { rerender, container } = render(() => h(Skeleton, { visible: false }))
    expect(root(container).hasAttribute('data-visible')).toBe(false)

    await rerender(() => h(Skeleton, { visible: true }))
    expect(root(container).hasAttribute('data-visible')).toBe(true)
  })

  it('sets data-animate attribute based on animate prop', async () => {
    const { rerender, container } = render(() => h(Skeleton, { animate: false }))
    expect(root(container).hasAttribute('data-animate')).toBe(false)

    await rerender(() => h(Skeleton, { animate: true }))
    expect(root(container).hasAttribute('data-animate')).toBe(true)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
      return render(() => h(component, props, children)).wrapper
    }

    it('renders Skeleton modifiers and dimensions', () => {
      const wrapper = withProvider(Skeleton, {
        height: 24,
        width: '50%',
        visible: true,
        animate: true,
        radius: 'sm',
      })
      const node = wrapper.find('.mantine-Skeleton-root')

      expect(node.attributes('data-visible')).toBe('true')
      expect(node.attributes('data-animate')).toBe('true')
      expect(node.attributes('style')).toContain(
        '--skeleton-height: calc(1.5rem * var(--mantine-scale))',
      )
      expect(node.attributes('style')).toContain('--skeleton-width: 50%')
      expect(node.attributes('style')).toContain('--skeleton-radius: var(--mantine-radius-sm)')
    })
  })
})
