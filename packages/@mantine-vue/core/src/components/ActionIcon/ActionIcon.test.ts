import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { render, tests } from '@mantine-vue-tests/core'
import { MantineProvider } from '../../core'
import { ActionIcon, ActionIconGroup, ActionIconGroupSection } from './index'

const defaultProps = {}

function withProvider(component: any, props: Record<string, any> = {}, children?: any) {
  return render(() => h(component, props, children)).wrapper
}

describe('@mantine-vue/core/ActionIcon', () => {
  tests.itSupportsFocusEvents({
    component: ActionIcon,
    props: defaultProps,
  })

  tests.itSupportsSystemProps({
    component: ActionIcon,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    children: true,
    displayName: 'ActionIcon',
    stylesApiSelectors: ['root'],
  })

  it('sets data-loading attribute when loading prop is set to true', async () => {
    const { container, rerender } = render(() => h(ActionIcon, { loading: true }))
    expect(container.querySelector('[data-loading]')).not.toBe(null)
    await rerender(() => h(ActionIcon, { loading: false }))
    expect(container.querySelector('[data-loading]')).toBe(null)
  })

  it('sets data-disabled attribute when disabled prop is set to true', async () => {
    const { container, rerender } = render(() => h(ActionIcon, { disabled: true }))
    expect(container.querySelector('[data-disabled]')).not.toBe(null)
    await rerender(() => h(ActionIcon, { disabled: false }))
    expect(container.querySelector('[data-disabled]')).toBe(null)
  })

  it('sets disabled attribute when disabled prop is set to true', async () => {
    const { container, rerender } = render(() => h(ActionIcon, { disabled: true }))
    expect(container.querySelector('button')!.hasAttribute('disabled')).toBe(true)
    await rerender(() => h(ActionIcon, { disabled: false }))
    expect(container.querySelector('button')!.hasAttribute('disabled')).toBe(false)
  })

  it('sets aria-busy on the button while loading', async () => {
    const { container, rerender } = render(() =>
      h(ActionIcon, { 'aria-label': 'test', loading: true }),
    )
    expect(container.querySelector('button')!.getAttribute('aria-busy')).toBe('true')
    await rerender(() => h(ActionIcon, { 'aria-label': 'test' }))
    expect(container.querySelector('button')!.hasAttribute('aria-busy')).toBe(false)
  })

  it('does not override a consumer-provided aria-busy when not loading', () => {
    const { container } = render(() => h(ActionIcon, { 'aria-label': 'test', 'aria-busy': true }))
    expect(container.querySelector('button')!.getAttribute('aria-busy')).toBe('true')
  })

  it('renders the loader and forwards loaderProps while loading', () => {
    const { container } = render(() =>
      h(ActionIcon, { 'aria-label': 'test', loading: true, loaderProps: { class: 'test-loader' } }),
    )
    expect(container.querySelector('.test-loader')).not.toBe(null)
  })

  it('disables the button while loading', () => {
    const { container } = render(() => h(ActionIcon, { 'aria-label': 'test', loading: true }))
    expect(container.querySelector('button')!.hasAttribute('disabled')).toBe(true)
  })

  it('exposes internal components as static properties', () => {
    expect(ActionIcon.Group).toBe(ActionIconGroup)
    expect(ActionIcon.GroupSection).toBe(ActionIconGroupSection)
  })

  it('renders ActionIcon variant variables and icon slot', () => {
    const wrapper = withProvider(
      ActionIcon,
      { color: 'red.6', variant: 'outline', size: 'lg', radius: 'sm' },
      () => h('span', { id: 'icon' }, 'A'),
    )
    const root = wrapper.find('button.mantine-ActionIcon-root')

    expect(root.attributes('type')).toBe('button')
    expect(root.classes()).toContain('mantine-active')
    expect(root.attributes('data-variant')).toBe('outline')
    expect(root.attributes('style')).toContain('--ai-size: var(--ai-size-lg)')
    expect(root.attributes('style')).toContain('--ai-radius: var(--mantine-radius-sm)')
    expect(root.attributes('style')).toContain('--ai-color: var(--mantine-color-red-6)')
    expect(root.attributes('style')).toContain(
      '--ai-bd: calc(0.0625rem * var(--mantine-scale)) solid var(--mantine-color-red-6)',
    )
    expect(wrapper.find('#icon').text()).toBe('A')
  })

  it('renders ActionIcon loading state through Loader and Transition', () => {
    const wrapper = withProvider(ActionIcon, { loading: true }, () => h('span', 'Save'))
    const root = wrapper.find('button.mantine-ActionIcon-root')

    expect(root.attributes('disabled')).toBeDefined()
    expect(root.classes()).not.toContain('mantine-active')
    expect(root.attributes('data-loading')).toBe('true')
    expect(wrapper.find('.mantine-ActionIcon-loader').exists()).toBe(true)
    expect(wrapper.find('.mantine-Loader-root').exists()).toBe(true)
  })

  it('renders ActionIcon group and group section', () => {
    const wrapper = render(() =>
      h(ActionIconGroup, { orientation: 'vertical', borderWidth: 2 }, () => [
        h(ActionIcon, null, () => 'A'),
        h(ActionIconGroupSection, { variant: 'light', color: 'blue.6', size: 'lg' }, () => 'B'),
      ]),
    ).wrapper
    const group = wrapper.find('.mantine-ActionIconGroup-group')
    const section = wrapper.find('.mantine-ActionIconGroupSection-groupSection')

    expect(group.attributes('role')).toBe('group')
    expect(group.attributes('data-orientation')).toBe('vertical')
    expect(group.attributes('style')).toContain(
      '--ai-border-width: calc(0.125rem * var(--mantine-scale))',
    )
    expect(section.attributes('style')).toContain('--section-height: var(--section-height-lg)')
    expect(section.attributes('style')).toContain('--section-bg: #228be6')
  })

  describe('Vue-specific behavior', () => {
    it('withProps() merges fixed props and keeps the polymorphic root', () => {
      const LinkIcon = ActionIcon.withProps({ component: 'a', variant: 'subtle' })
      const wrapper = mount({
        render: () =>
          h(MantineProvider, { env: 'test' }, () => h(LinkIcon, { href: '/docs' }, () => '+')),
      })
      const root = wrapper.find('.mantine-ActionIcon-root')

      expect(root.element.tagName).toBe('A')
      expect(root.attributes('href')).toBe('/docs')
      expect(root.attributes('data-variant')).toBe('subtle')
    })
  })
})
