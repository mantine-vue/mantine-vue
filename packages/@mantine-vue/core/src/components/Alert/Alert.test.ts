import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { Alert } from './index'

const defaultProps = {
  withCloseButton: true,
  icon: 'test-icon',
  closeButtonLabel: 'test-close',
  title: 'test-title',
}

const defaultSlots = { default: () => 'test-children' }

function withProvider(
  props: Record<string, any> = {},
  children?: any,
  slots?: Record<string, any>,
) {
  return render(() => h(Alert, props, slots ?? children)).wrapper
}

function renderSlots(component: any, props: Record<string, any> = {}, slots?: any) {
  return render(() => h(component, props, slots)).wrapper
}

describe('@mantine-vue/core/Alert', () => {
  tests.itSupportsSystemProps({
    component: Alert,
    props: defaultProps,
    slots: defaultSlots,
    varsResolver: true,
    children: true,
    displayName: 'Alert',
    stylesApiSelectors: [
      'root',
      'body',
      'label',
      'title',
      'icon',
      'wrapper',
      'message',
      'closeButton',
    ],
  })

  it('renders ARIA structure, title, icon and message', () => {
    const wrapper = withProvider(
      { id: 'test-alert', title: 'Alert title', icon: () => h('span', { id: 'icon' }, '!') },
      () => 'Alert message',
    )
    const root = wrapper.find('.mantine-Alert-root')

    expect(root.attributes('role')).toBe('alert')
    expect(root.attributes('aria-labelledby')).toBe('test-alert-title')
    expect(root.attributes('aria-describedby')).toBe('test-alert-body')
    expect(wrapper.find('#test-alert-title').text()).toBe('Alert title')
    expect(wrapper.find('#test-alert-body').text()).toBe('Alert message')
    expect(wrapper.find('#icon').exists()).toBe(true)
  })

  it('resolves variant variables and close button props', async () => {
    const onClose = vi.fn()
    const wrapper = withProvider(
      {
        id: 'close-alert',
        title: 'Closable',
        withCloseButton: true,
        closeButtonLabel: 'Close alert',
        onClose,
        color: 'red.6',
        variant: 'outline',
        radius: 'sm',
      },
      () => 'Message',
    )
    const root = wrapper.find('.mantine-Alert-root')

    expect(root.attributes('data-variant')).toBe('outline')
    expect(root.attributes('style')).toContain('--alert-radius: var(--mantine-radius-sm)')
    expect(root.attributes('style')).toContain('--alert-color: var(--mantine-color-red-6)')
    expect(root.attributes('style')).toContain(
      '--alert-bd: calc(0.0625rem * var(--mantine-scale)) solid var(--mantine-color-red-6)',
    )
    expect(wrapper.find('.mantine-Alert-title').attributes('data-with-close-button')).toBe('')

    await wrapper.find('button[aria-label="Close alert"]').trigger('click')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('supports title and icon slots', () => {
    const wrapper = withProvider({}, undefined, {
      title: () => h('span', 'Slot title'),
      icon: () => h('span', 'i'),
      default: () => 'Slot message',
    })

    expect(wrapper.find('.mantine-Alert-title').text()).toBe('Slot title')
    expect(wrapper.find('.mantine-Alert-icon').text()).toBe('i')
    expect(wrapper.find('.mantine-Alert-message').text()).toBe('Slot message')
  })

  it('Alert: prop title/icon and slot title/icon both render, slot taking precedence', () => {
    const fromProps = renderSlots(Alert, {
      title: 'Prop title',
      icon: () => h('span', { class: 'prop-icon' }, 'I'),
    })
    expect(fromProps.text()).toContain('Prop title')
    expect(fromProps.find('.prop-icon').exists()).toBe(true)

    const fromSlots = renderSlots(
      Alert,
      {},
      {
        title: () => h('span', { class: 'slot-title' }, 'Slot title'),
        icon: () => h('span', { class: 'slot-icon' }, 'I'),
        default: () => 'Message',
      },
    )
    expect(fromSlots.find('.slot-title').exists()).toBe(true)
    expect(fromSlots.find('.slot-icon').exists()).toBe(true)
    expect(fromSlots.text()).toContain('Message')

    // Slot wins over prop (precedence)
    const both = renderSlots(
      Alert,
      { title: 'Prop loses' },
      {
        title: () => h('span', { class: 'slot-title' }, 'Slot wins'),
      },
    )
    expect(both.text()).toContain('Slot wins')
    expect(both.find('.slot-title').exists()).toBe(true)
  })

  describe('Vue-specific behavior', () => {
    it('keeps the prop-based API for icon and title render functions', () => {
      const wrapper = withProvider({
        icon: () => h('span', { class: 'prop-icon' }, 'I'),
        title: () => h('span', { class: 'prop-title' }, 'T'),
      })
      expect(wrapper.find('.prop-icon').exists()).toBe(true)
      expect(wrapper.find('.prop-title').exists()).toBe(true)
    })
  })
})
