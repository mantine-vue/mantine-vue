import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByRole, render, tests } from '@mantine-vue-tests/core'
import { Tabs } from '../Tabs'
import { TabsList } from './TabsList'

const TestContainer = createContextContainer(TabsList, Tabs)

const defaultSlots = { default: () => 'test-list' }

const tablist = () => getByRole('tablist')

const renderIn = (tabsProps: Record<string, any>, props: Record<string, any> = {}) =>
  render(() => h(createContextContainer(TabsList, Tabs, tabsProps), props, defaultSlots))

describe('@mantine-vue/core/TabsList', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: {},
    slots: defaultSlots,
    displayName: 'TabsList',
    children: true,
    selector: '[role="tablist"]',
    stylesApiName: 'Tabs',
    stylesApiSelectors: ['list'],
    providerStylesApi: false,
    compound: true,
  })

  tests.itThrowsContextError({
    component: TabsList,
    props: {},
    error: 'Tabs component was not found in the tree',
  })

  it('sets aria-orientation attribute based on context value', async () => {
    const { rerender } = renderIn({ orientation: 'vertical' })
    expect(tablist().getAttribute('aria-orientation')).toBe('vertical')

    await rerender(() =>
      h(createContextContainer(TabsList, Tabs, { orientation: 'horizontal' }), null, defaultSlots),
    )
    expect(tablist().getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('sets data-orientation attribute based on context value', async () => {
    const { rerender } = renderIn({ orientation: 'vertical' })
    expect(tablist().getAttribute('data-orientation')).toBe('vertical')

    await rerender(() =>
      h(createContextContainer(TabsList, Tabs, { orientation: 'horizontal' }), null, defaultSlots),
    )
    expect(tablist().getAttribute('data-orientation')).toBe('horizontal')
  })

  it('sets data-placement attribute based on context value', () => {
    renderIn({ placement: 'right', orientation: 'vertical' })
    expect(tablist().getAttribute('data-placement')).toBe('right')
  })

  it('does not set data-placement attribute if orientation is horizontal', () => {
    renderIn({ placement: 'right', orientation: 'horizontal' })
    expect(tablist().hasAttribute('data-placement')).toBe(false)
  })

  it('sets data-variant based on context value', () => {
    renderIn({ variant: 'outline' })
    expect(tablist().getAttribute('data-variant')).toBe('outline')
  })

  it('sets data-inverted based on context value', async () => {
    const { rerender } = renderIn({ inverted: true })
    expect(tablist().hasAttribute('data-inverted')).toBe(true)

    await rerender(() =>
      h(createContextContainer(TabsList, Tabs, { inverted: false }), null, defaultSlots),
    )
    expect(tablist().hasAttribute('data-inverted')).toBe(false)
  })

  it('sets data-grow based on prop value', async () => {
    const { rerender } = render(() => h(TestContainer, { grow: true }, defaultSlots))
    expect(tablist().hasAttribute('data-grow')).toBe(true)

    await rerender(() => h(TestContainer, { grow: false }, defaultSlots))
    expect(tablist().hasAttribute('data-grow')).toBe(false)
  })
})
