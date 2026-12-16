import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import {
  createContextContainer,
  getByRole,
  queryAllByRole,
  render,
  tests,
} from '@mantine-vue-tests/core'
import { Tabs } from '../Tabs'
import { TabsPanel } from './TabsPanel'

const TestContainer = createContextContainer(TabsPanel, Tabs)

const defaultProps = { value: 'test' }
const defaultSlots = { default: () => 'test-panel' }

const renderIn = (tabsProps: Record<string, any>) =>
  h(createContextContainer(TabsPanel, Tabs, tabsProps), defaultProps, defaultSlots)

describe('@mantine-vue/core/TabsPanel', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    slots: defaultSlots,
    displayName: 'TabsPanel',
    children: true,
    selector: '[role="tabpanel"]',
    stylesApiName: 'Tabs',
    stylesApiSelectors: ['panel'],
    providerStylesApi: false,
    compound: true,
  })

  tests.itThrowsContextError({
    component: TabsPanel,
    props: defaultProps,
    error: 'Tabs component was not found in the tree',
  })

  it('sets data-orientation attribute based on context value', async () => {
    const { rerender } = render(() => renderIn({ orientation: 'vertical', defaultValue: 'test' }))
    expect(getByRole('tabpanel').getAttribute('data-orientation')).toBe('vertical')

    await rerender(() => renderIn({ orientation: 'horizontal', defaultValue: 'test' }))
    expect(getByRole('tabpanel').getAttribute('data-orientation')).toBe('horizontal')
  })

  it('sets data-hidden attribute based on context value if tab is not active', async () => {
    const { rerender } = render(() => renderIn({ modelValue: 'test2' }))
    expect(queryAllByRole('tabpanel')).toHaveLength(0)

    await rerender(() => renderIn({ modelValue: 'test' }))
    expect(getByRole('tabpanel')).toBeTruthy()
  })
})
