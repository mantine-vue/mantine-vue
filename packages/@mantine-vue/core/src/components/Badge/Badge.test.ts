import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Badge } from './index'

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

const defaultProps = {
  leftSection: 'L',
  rightSection: 'R',
}

describe('@mantine-vue/core/Badge', () => {
  tests.itSupportsSystemProps({
    component: Badge,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'Badge',
    stylesApiSelectors: ['root', 'section', 'label'],
  })

  it('sets data-block attribute on root element if fullWidth prop is set', async () => {
    const { rerender, container } = render(() => h(Badge, { ...defaultProps, fullWidth: true }))
    expect(container.querySelector('.mantine-Badge-root')!.hasAttribute('data-block')).toBe(true)

    await rerender(() => h(Badge, { ...defaultProps, fullWidth: false }))
    expect(container.querySelector('.mantine-Badge-root')!.hasAttribute('data-block')).toBe(false)
  })

  it('renders given left and right sections', () => {
    const { container } = render(() =>
      h(Badge, { ...defaultProps, leftSection: 'test-left', rightSection: 'test-right' }),
    )

    expect(
      container.querySelector('.mantine-Badge-section[data-position="left"]')!.textContent,
    ).toBe('test-left')
    expect(
      container.querySelector('.mantine-Badge-section[data-position="right"]')!.textContent,
    ).toBe('test-right')
  })

  it('renders Badge with sections and variant variables', () => {
    const wrapper = withProvider(
      Badge,
      {
        color: 'red.6',
        variant: 'outline',
        size: 'lg',
        radius: 'sm',
        leftSection: 'L',
        rightSection: 'R',
      },
      () => 'Status',
    )
    const root = wrapper.find('.mantine-Badge-root')

    expect(root.attributes('data-variant')).toBe('outline')
    expect(root.attributes('data-with-left-section')).toBe('true')
    expect(root.attributes('data-with-right-section')).toBe('true')
    expect(root.attributes('style')).toContain('--badge-height: var(--badge-height-lg)')
    expect(root.attributes('style')).toContain('--badge-radius: var(--mantine-radius-sm)')
    expect(root.attributes('style')).toContain('--badge-color: var(--mantine-color-red-6)')
    expect(wrapper.find('.mantine-Badge-label').text()).toBe('Status')
    expect(wrapper.find('[data-position="left"]').text()).toBe('L')
    expect(wrapper.find('[data-position="right"]').text()).toBe('R')
  })

  it('renders dot and circle Badge modifiers', () => {
    const wrapper = withProvider(Badge, {
      color: 'blue.6',
      variant: 'dot',
      circle: true,
      fullWidth: true,
    })
    const root = wrapper.find('.mantine-Badge-root')

    expect(root.attributes('data-variant')).toBe('dot')
    expect(root.attributes('data-circle')).toBe('true')
    expect(root.attributes('data-block')).toBe('true')
    expect(root.attributes('style')).toContain('--badge-dot-color: var(--mantine-color-blue-6)')
  })

  it('renders VNode and render function section props', () => {
    const Icon = defineComponent({
      name: 'TestIcon',
      setup: () => () => h('svg', { class: 'test-icon' }),
    })
    const wrapper = withProvider(
      Badge,
      {
        leftSection: h(Icon, { 'data-icon': 'left' }),
        rightSection: () => h(Icon, { 'data-icon': 'right' }),
      },
      () => 'Status',
    )

    const sections = wrapper.findAll('.mantine-Badge-section')
    expect(sections).toHaveLength(2)
    expect(sections[0].attributes('data-position')).toBe('left')
    expect(sections[0].find('.test-icon').attributes('data-icon')).toBe('left')
    expect(sections[1].attributes('data-position')).toBe('right')
    expect(sections[1].find('.test-icon').attributes('data-icon')).toBe('right')
  })
})
