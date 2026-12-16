import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByRole, render, tests } from '@mantine-vue-tests/core'
import { VisuallyHidden } from '../VisuallyHidden'
import { Burger } from './index'

const defaultProps = {}

function withProvider(props: Record<string, any> = {}, children?: any) {
  return render(() => h(Burger, props, children)).wrapper
}

describe('@mantine-vue/core/Burger', () => {
  tests.itSupportsSystemProps({
    component: Burger,
    props: defaultProps,
    varsResolver: true,
    displayName: 'Burger',
    stylesApiSelectors: ['root'],
  })

  it('sets data-opened attribute based on opened prop', async () => {
    const { rerender } = render(() => h(Burger, { opened: true }))
    expect(getByRole('button').firstElementChild!.getAttribute('data-opened')).toBe('true')

    await rerender(() => h(Burger, { opened: false }))
    expect(getByRole('button').firstElementChild!.hasAttribute('data-opened')).toBe(false)
  })

  it('renders burger variables and accessible hidden label', () => {
    const wrapper = withProvider(
      {
        color: 'red.6',
        size: 'lg',
        lineSize: 3,
        transitionDuration: 150,
        transitionTimingFunction: 'linear',
      },
      () => h(VisuallyHidden, null, () => 'Menu'),
    )
    const root = wrapper.find('button.mantine-Burger-root')
    const burger = wrapper.find('.mantine-Burger-burger')

    expect(root.attributes('type')).toBe('button')
    expect(root.attributes('style')).toContain('--burger-color: var(--mantine-color-red-6)')
    expect(root.attributes('style')).toContain('--burger-size: var(--burger-size-lg)')
    expect(root.attributes('style')).toContain(
      '--burger-line-size: calc(0.1875rem * var(--mantine-scale))',
    )
    expect(root.attributes('style')).toContain('--burger-transition-duration: 150ms')
    expect(root.attributes('style')).toContain('--burger-transition-timing-function: linear')
    expect(burger.attributes('data-reduce-motion')).toBe('true')
    expect(wrapper.find('.mantine-VisuallyHidden-root').text()).toBe('Menu')
  })
})
