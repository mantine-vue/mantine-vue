import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { render as renderUi, tests } from '@mantine-vue-tests/core'
import { Notification } from './Notification'

const defaultProps = {
  title: 'test-notification',
  closeButtonProps: { title: 'test-close' },
  icon: 'test-icon',
}

const render = (props: Record<string, any> = {}) =>
  renderUi(() => h(Notification, { ...defaultProps, ...props }, () => 'test-description'))

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(props: Record<string, any> = {}) {
  return renderUi(() =>
    h(Notification, { title: 'Title', icon: 'I', ...props }, () => 'Description'),
  ).wrapper
}

const query = (container: Element, part: string) =>
  container.querySelector(`.mantine-Notification-${part}`)

describe('@mantine-vue/core/Notification', () => {
  tests.itSupportsSystemProps({
    component: Notification,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'Notification',
    stylesApiSelectors: ['root', 'icon', 'body', 'title', 'description', 'closeButton'],
  })

  it('renders close button based on withCloseButton prop', async () => {
    const { container, rerender } = render({ withCloseButton: false })
    expect(query(container, 'closeButton')).toBeNull()

    await rerender(() =>
      h(Notification, { ...defaultProps, withCloseButton: true }, () => 'test-description'),
    )
    expect(query(container, 'closeButton')).not.toBeNull()
  })

  it('renders given icon', async () => {
    const { container, rerender } = render({ icon: 'test-icon' })
    expect(query(container, 'icon')!.textContent).toContain('test-icon')

    await rerender(() => h(Notification, { ...defaultProps, icon: null }, () => 'test-description'))
    expect(query(container, 'icon')).toBeNull()
  })

  it('displays loader when loading prop is true', async () => {
    const { container, rerender } = render({ loading: true })
    expect(query(container, 'loader')).not.toBeNull()

    await rerender(() =>
      h(Notification, { ...defaultProps, loading: false }, () => 'test-description'),
    )
    expect(query(container, 'loader')).toBeNull()
  })

  it('renders given title', () => {
    const { container } = render({ title: 'test-title' })
    expect(query(container, 'title')!.textContent).toContain('test-title')
  })

  it('sets data-with-border attribute based on withBorder prop', async () => {
    const { container, rerender } = render({ withBorder: true })
    expect(query(container, 'root')!.hasAttribute('data-with-border')).toBe(true)

    await rerender(() =>
      h(Notification, { ...defaultProps, withBorder: false }, () => 'test-description'),
    )
    expect(query(container, 'root')!.hasAttribute('data-with-border')).toBe(false)
  })

  it('sets data-with-icon attribute based on icon prop', async () => {
    const { container, rerender } = render({ icon: 'test-icon' })
    expect(query(container, 'root')!.hasAttribute('data-with-icon')).toBe(true)

    await rerender(() =>
      h(Notification, { ...defaultProps, icon: null, loading: false }, () => 'test-description'),
    )
    expect(query(container, 'root')!.hasAttribute('data-with-icon')).toBe(false)
  })

  it('sets data-with-title attribute on description based on title prop', async () => {
    const { container, rerender } = render({ title: 'test-title' })
    expect(query(container, 'description')!.hasAttribute('data-with-title')).toBe(true)

    await rerender(() =>
      h(Notification, { ...defaultProps, title: null }, () => 'test-description'),
    )
    expect(query(container, 'description')!.hasAttribute('data-with-title')).toBe(false)
  })

  it('renders title, description, icon, and close button', () => {
    const wrapper = withProvider({ color: 'red', withBorder: true })
    const root = wrapper.find('.mantine-Notification-root')

    expect(root.attributes('role')).toBe('alert')
    expect(root.attributes('data-with-icon')).toBe('true')
    expect(root.attributes('data-with-border')).toBe('true')
    expect(root.attributes('style')).toContain(
      '--notification-color: var(--mantine-color-red-filled)',
    )
    expect(wrapper.find('.mantine-Notification-icon').text()).toBe('I')
    expect(wrapper.find('.mantine-Notification-title').text()).toBe('Title')
    expect(wrapper.find('.mantine-Notification-description').text()).toBe('Description')
    expect(wrapper.find('.mantine-Notification-closeButton').exists()).toBe(true)
  })

  it('hides close button and calls onClose when shown', async () => {
    const hidden = withProvider({ withCloseButton: false })
    expect(hidden.find('.mantine-Notification-closeButton').exists()).toBe(false)

    const onClose = vi.fn()
    const wrapper = withProvider({ onClose })
    await wrapper.find('.mantine-Notification-closeButton').trigger('click')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('calls closeButtonProps.onClick and onClose exactly once', async () => {
    const onClick = vi.fn()
    const onClose = vi.fn()
    const wrapper = withProvider({ closeButtonProps: { onClick }, onClose })

    await wrapper.find('.mantine-Notification-closeButton').trigger('click')

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
