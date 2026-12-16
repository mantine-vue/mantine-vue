import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  createContextContainer,
  fireEvent,
  getByRole,
  getByText,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { Menu, MenuSubItem } from './Menu'

const TestContainer = createContextContainer(MenuSubItem, Menu, { opened: true })

const defaultProps = { leftSection: '$$' }
const children = { default: () => 'test-menu-item' }

const renderItem = (props: Record<string, any> = {}) =>
  render(() => h(TestContainer, { ...defaultProps, ...props }, children))

describe('@mantine-vue/core/MenuSubItem', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    slots: children,
    polymorphic: true,
    children: true,
    displayName: 'MenuSubItem',
    stylesApiSelectors: ['item', 'itemSection', 'itemLabel'],
    stylesApiName: 'Menu',
    compound: true,
    providerStylesApi: false,
  })

  it('allows to add onMouseEnter and onMouseLeave events', async () => {
    const onMouseenter = vi.fn()
    const onMouseleave = vi.fn()
    renderItem({ onMouseenter, onMouseleave })

    await fireEvent.mouseEnter(getByRole('menuitem'))
    expect(onMouseenter).toHaveBeenCalled()
    expect(onMouseleave).not.toHaveBeenCalled()

    await fireEvent.mouseLeave(getByRole('menuitem'))
    expect(onMouseleave).toHaveBeenCalled()
  })

  it('allows to add onClick event', async () => {
    const spy = vi.fn()
    renderItem({ onClick: spy })
    expect(spy).not.toHaveBeenCalled()

    await userEvent.click(getByRole('menuitem'))
    expect(spy).toHaveBeenCalled()
  })

  it('renders given leftSection and rightSection', () => {
    renderItem({ leftSection: 'test-left-section', rightSection: 'test-right-section' })
    expect(getByText('test-left-section')).toBeTruthy()
    expect(getByText('test-right-section')).toBeTruthy()
  })

  it('sets aria-disabled when data-disabled is set', () => {
    renderItem({ 'data-disabled': true })
    expect(getByRole('menuitem').getAttribute('aria-disabled')).toBe('true')
  })

  it('does not set aria-disabled by default', () => {
    renderItem()
    expect(getByRole('menuitem').hasAttribute('aria-disabled')).toBe(false)
  })

  it('keeps explicit aria-disabled prop', async () => {
    const { rerender } = renderItem({ 'aria-disabled': true })
    expect(getByRole('menuitem').getAttribute('aria-disabled')).toBe('true')
    expect(getByRole('menuitem').hasAttribute('data-disabled')).toBe(false)

    await rerender(() => h(TestContainer, { ...defaultProps, 'aria-disabled': false }, children))
    expect(getByRole('menuitem').getAttribute('aria-disabled')).toBe('false')
  })
})
