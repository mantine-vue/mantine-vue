import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { CloseButton, CloseIcon } from './index'

const defaultProps = {}

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/CloseButton', () => {
  tests.itSupportsFocusEvents({
    component: CloseButton,
    props: defaultProps,
  })

  tests.itSupportsSystemProps({
    component: CloseButton,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'CloseButton',
    stylesApiSelectors: ['root'],
  })

  it('allows rendering custom icon', () => {
    const { container } = render(() =>
      h(CloseButton, { icon: () => h('span', { 'data-testid': 'test-icon' }) }),
    )
    expect(container.querySelector('[data-testid="test-icon"]')).not.toBe(null)
  })

  it('renders CloseButton with default close icon and size variables', () => {
    const wrapper = withProvider(CloseButton, {
      size: 'xl',
      radius: 'md',
      iconSize: 12,
      disabled: true,
    })
    const root = wrapper.find('button.mantine-CloseButton-root')

    expect(root.attributes('disabled')).toBeDefined()
    expect(root.attributes('data-disabled')).toBe('true')
    expect(root.attributes('style')).toContain('--cb-size: var(--cb-size-xl)')
    expect(root.attributes('style')).toContain('--cb-radius: var(--mantine-radius-md)')
    expect(root.attributes('style')).toContain(
      '--cb-icon-size: calc(0.75rem * var(--mantine-scale))',
    )
    expect(wrapper.find('svg').exists()).toBe(true)
  })
})

describe('@mantine-vue/core/CloseIcon', () => {
  tests.itSupportsRef({ component: CloseIcon, refType: SVGSVGElement, props: {} })

  it('sets width and height to size prop', () => {
    const { container } = render(() => h(CloseIcon, { size: '10%' }))
    const svg = container.querySelector('svg')!
    expect(svg.style.width).toBe('10%')
    expect(svg.style.height).toBe('10%')
  })
})
