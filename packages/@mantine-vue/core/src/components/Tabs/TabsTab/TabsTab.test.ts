import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  createContextContainer,
  getByRole,
  getByText,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { Tabs } from '../Tabs'
import { TabsTab } from './TabsTab'

const defaultProps = {
  value: 'test',
  rightSection: 'r',
  leftSection: 'l',
}

const defaultSlots = { default: () => 'Test tab' }

const TestContainer = createContextContainer(TabsTab, Tabs)

const tab = () => getByRole('tab')

const renderIn = (tabsProps: Record<string, any>, props: Record<string, any> = {}) =>
  h(createContextContainer(TabsTab, Tabs, tabsProps), { ...defaultProps, ...props }, defaultSlots)

describe('@mantine-vue/core/TabsTab', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    slots: defaultSlots,
    displayName: 'TabsTab',
    children: true,
    selector: '[role="tab"]',
    stylesApiName: 'Tabs',
    stylesApiSelectors: ['tab', 'tabLabel', 'tabSection'],
    providerStylesApi: false,
    compound: true,
  })

  tests.itSupportsFocusEvents({
    component: TestContainer,
    props: defaultProps,
    slots: defaultSlots,
    selector: '[role="tab"]',
  })

  tests.itThrowsContextError({
    component: TabsTab,
    props: defaultProps,
    error: 'Tabs component was not found in the tree',
  })

  it('calls onClick function from props', async () => {
    const spy = vi.fn()
    render(() => h(TestContainer, { ...defaultProps, onClick: spy }, defaultSlots))
    await userEvent.click(tab())
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('calls onKeyDown function from props', async () => {
    const spy = vi.fn()
    render(() => h(TestContainer, { ...defaultProps, onKeydown: spy }, defaultSlots))
    await userEvent.click(tab())
    await userEvent.keyboard(tab(), 'R')
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('renders given right and left sections', () => {
    render(() =>
      h(
        TestContainer,
        { ...defaultProps, rightSection: 'test-right-section', leftSection: 'test-icon' },
        defaultSlots,
      ),
    )
    expect(getByText('test-right-section')).toBeTruthy()
    expect(getByText('test-icon')).toBeTruthy()
  })

  it('sets data-active attribute to true if tab is active', async () => {
    const { rerender } = render(() => renderIn({ modelValue: 'test' }))
    expect(tab().getAttribute('data-active')).toBe('true')

    await rerender(() => renderIn({ modelValue: 'test2' }))
    expect(tab().hasAttribute('data-active')).toBe(false)
  })

  it('sets data-disabled attribute to true if tab is disabled', async () => {
    const { rerender } = render(() =>
      h(TestContainer, { ...defaultProps, disabled: true }, defaultSlots),
    )
    expect(tab().getAttribute('data-disabled')).toBe('true')

    await rerender(() => h(TestContainer, { ...defaultProps, disabled: false }, defaultSlots))
    expect(tab().hasAttribute('data-disabled')).toBe(false)
  })

  it('sets disabled attribute to true if tab is disabled', async () => {
    const { rerender } = render(() =>
      h(TestContainer, { ...defaultProps, disabled: true }, defaultSlots),
    )
    expect(tab().hasAttribute('disabled')).toBe(true)

    await rerender(() => h(TestContainer, { ...defaultProps, disabled: false }, defaultSlots))
    expect(tab().hasAttribute('disabled')).toBe(false)
  })

  it('sets data-variant attribute based on context value', () => {
    render(() => renderIn({ variant: 'test-variant' }))
    expect(tab().getAttribute('data-variant')).toBe('test-variant')
  })

  it('sets data-orientation attribute based on context value', () => {
    render(() => renderIn({ orientation: 'vertical' }))
    expect(tab().getAttribute('data-orientation')).toBe('vertical')
  })

  it('sets data-placement attribute based on context value', () => {
    render(() => renderIn({ placement: 'right', orientation: 'vertical' }))
    expect(tab().getAttribute('data-placement')).toBe('right')
  })

  it('does not set data-placement attribute if orientation is horizontal', () => {
    render(() => renderIn({ placement: 'right', orientation: 'horizontal' }))
    expect(tab().hasAttribute('data-placement')).toBe(false)
  })
})
