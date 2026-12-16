import {
  flush,
  getAllByRole,
  getByRole,
  getByText,
  queryAllByText,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { DirectionProvider } from '../../core'
import { Tabs } from './Tabs'
import { TabsList } from './TabsList/TabsList'
import { TabsPanel } from './TabsPanel/TabsPanel'
import { TabsTab } from './TabsTab/TabsTab'

const children = () => [
  h(Tabs.List, { 'aria-label': 'test-tabs' }, () => [
    h(Tabs.Tab, { value: 'tab-1' }, () => 'tab-1'),
    h(Tabs.Tab, { value: 'tab-2' }, () => 'tab-2'),
    h(Tabs.Tab, { value: 'tab-3' }, () => 'tab-3'),
  ]),
  h(Tabs.Panel, { value: 'tab-1' }, () => 'tab-1 panel'),
  h(Tabs.Panel, { value: 'tab-2' }, () => 'tab-2 panel'),
  h(Tabs.Panel, { value: 'tab-3' }, () => 'tab-3 panel'),
]

const TAB_VALUES = ['tab-1', 'tab-2', 'tab-3'] as const
type TabValue = (typeof TAB_VALUES)[number]

const renderTabs = (props: Record<string, any> = {}) => render(() => h(Tabs, props, children))

const panelHidden = (text: string) =>
  (queryAllByText(text)[0] as HTMLElement).style.display === 'none'

const expectActiveTab = (value: TabValue | null) => {
  TAB_VALUES.filter((panel) => panel !== value).forEach((panel) => {
    expect(panelHidden(`${panel} panel`)).toBe(true)
  })

  if (value) {
    expect(panelHidden(`${value} panel`)).toBe(false)
  }
}

const getTab = (value: TabValue) => getAllByRole('tab')[TAB_VALUES.indexOf(value)]

const clickTab = (value: TabValue) => userEvent.click(getTab(value))

/** Clicks the element, then presses each key on the focused element. */
async function typeKeys(element: Element, ...keys: string[]) {
  await userEvent.click(element)
  for (const key of keys) {
    await userEvent.keyboard(document.activeElement ?? element, key)
  }
}

describe('@mantine-vue/core/Tabs', () => {
  tests.itSupportsSystemProps({
    component: Tabs,
    props: {},
    slots: { default: children },
    varsResolver: true,
    displayName: 'Tabs',
    children: true,
    stylesApiSelectors: ['root', 'tab', 'list', 'panel'],
  })

  it('supports controlled state', async () => {
    const spy = vi.fn()
    renderTabs({ modelValue: 'tab-1', onChange: spy })
    expectActiveTab('tab-1')

    await clickTab('tab-2')
    expectActiveTab('tab-1')

    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('tab-2')
  })

  it('supports uncontrolled state', async () => {
    const spy = vi.fn()
    renderTabs({ defaultValue: 'tab-1', onChange: spy })
    expectActiveTab('tab-1')

    await clickTab('tab-2')
    expectActiveTab('tab-2')

    expect(spy).toHaveBeenCalledWith('tab-2')
  })

  it('handles arrow events correctly (default)', async () => {
    renderTabs({ defaultValue: 'tab-1' })

    await typeKeys(getTab('tab-1'), 'ArrowRight')
    expectActiveTab('tab-2')

    await typeKeys(getTab('tab-2'), 'ArrowRight')
    expectActiveTab('tab-3')

    await typeKeys(getTab('tab-3'), 'ArrowRight')
    expectActiveTab('tab-1')

    await typeKeys(getTab('tab-1'), 'ArrowLeft')
    expectActiveTab('tab-3')

    await typeKeys(getTab('tab-2'), 'ArrowLeft')
    expectActiveTab('tab-1')
  })

  it('handles arrows events correctly (loop = false)', async () => {
    renderTabs({ defaultValue: 'tab-3', loop: false })

    await typeKeys(getTab('tab-3'), 'ArrowRight')
    expectActiveTab('tab-3')

    await clickTab('tab-1')
    await typeKeys(getTab('tab-1'), 'ArrowLeft')
    expectActiveTab('tab-1')
  })

  it('handles arrow events correctly (RTL direction)', async () => {
    render(() =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        h(Tabs, { defaultValue: 'tab-2', loop: false }, children),
      ),
    )

    await typeKeys(getTab('tab-2'), 'ArrowRight')
    expectActiveTab('tab-1')

    await typeKeys(getTab('tab-1'), 'ArrowLeft')
    expectActiveTab('tab-2')
  })

  it('handles arrow events correctly (vertical orientation, loop = true)', async () => {
    renderTabs({ defaultValue: 'tab-2', orientation: 'vertical' })

    await typeKeys(getTab('tab-2'), 'ArrowUp')
    expectActiveTab('tab-1')

    await typeKeys(getTab('tab-1'), 'ArrowUp')
    expectActiveTab('tab-3')

    await typeKeys(getTab('tab-3'), 'ArrowDown')
    expectActiveTab('tab-1')

    await typeKeys(getTab('tab-1'), 'ArrowDown')
    expectActiveTab('tab-2')
  })

  it('handles arrow events correctly (vertical orientation, loop = false)', async () => {
    renderTabs({ defaultValue: 'tab-2', orientation: 'vertical', loop: false })

    await typeKeys(getTab('tab-1'), 'ArrowUp')
    expectActiveTab('tab-1')

    await typeKeys(getTab('tab-1'), 'ArrowDown')
    expectActiveTab('tab-2')

    await typeKeys(getTab('tab-3'), 'ArrowDown')
    expectActiveTab('tab-3')

    await typeKeys(getTab('tab-3'), 'ArrowUp')
    expectActiveTab('tab-2')
  })

  it('handles arrow events correctly (activateTabWithKeyboard = false)', async () => {
    renderTabs({ defaultValue: 'tab-2', activateTabWithKeyboard: false })

    await typeKeys(getTab('tab-2'), 'ArrowRight')
    expectActiveTab('tab-2')

    await typeKeys(getTab('tab-2'), 'ArrowLeft')
    expectActiveTab('tab-2')
  })

  it('handles arrow events correctly (disabled tab)', async () => {
    render(() =>
      h(Tabs, { defaultValue: 'tab-1' }, () => [
        h(Tabs.List, { 'aria-label': 'test-tabs' }, () => [
          h(Tabs.Tab, { value: 'tab-1' }, () => 'tab-1'),
          h(Tabs.Tab, { value: 'tab-2', disabled: true }, () => 'tab-2'),
          h(Tabs.Tab, { value: 'tab-3' }, () => 'tab-3'),
        ]),
        h(Tabs.Panel, { value: 'tab-1' }, () => 'tab-1 panel'),
        h(Tabs.Panel, { value: 'tab-2' }, () => 'tab-2 panel'),
        h(Tabs.Panel, { value: 'tab-3' }, () => 'tab-3 panel'),
      ]),
    )

    await typeKeys(getTab('tab-1'), 'ArrowRight')
    expectActiveTab('tab-3')

    await typeKeys(getTab('tab-3'), 'ArrowLeft')
    expectActiveTab('tab-1')
  })

  it('handles Home and End keys correctly', async () => {
    renderTabs({ defaultValue: 'tab-1' })

    await typeKeys(getTab('tab-1'), 'End')
    expect(document.activeElement).toBe(getTab('tab-3'))
    expectActiveTab('tab-3')

    await typeKeys(getTab('tab-3'), 'Home')
    expect(document.activeElement).toBe(getTab('tab-1'))
    expectActiveTab('tab-1')
  })

  it('does not deactivate a selected tab with repeated Home or End keys', async () => {
    renderTabs({ defaultValue: 'tab-1', allowTabDeactivation: true })

    await typeKeys(getTab('tab-1'), 'Home')
    expectActiveTab('tab-1')

    await typeKeys(getTab('tab-1'), 'End', 'End')
    expectActiveTab('tab-3')

    await typeKeys(getTab('tab-3'), 'Home', 'Home')
    expectActiveTab('tab-1')
  })

  it('does not display any tab if value in null', () => {
    renderTabs({ modelValue: null })
    expectActiveTab(null)
  })

  it('does not display any tab if defaultValue in null', async () => {
    renderTabs({ defaultValue: null })
    expectActiveTab(null)

    await clickTab('tab-1')
    expectActiveTab('tab-1')
  })

  it('allows to deactivate tab when allowTabDeactivation is true', async () => {
    renderTabs({ defaultValue: 'tab-1', allowTabDeactivation: true })
    expectActiveTab('tab-1')
    await clickTab('tab-1')
    expectActiveTab(null)
  })

  it('allows to set root element id', () => {
    const view = renderTabs({ defaultValue: 'tab-1', id: 'test-id' })
    expect(view.container.querySelector('#test-id')).not.toBe(null)
  })

  it('handles tab key correctly (with selected tab)', async () => {
    renderTabs({ defaultValue: 'tab-2' })
    expect(document.activeElement).toBe(document.body)

    await userEvent.tab()
    expect(document.activeElement).toBe(getTab('tab-2'))

    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('handles tab key correctly (without selected tab)', async () => {
    renderTabs()
    expect(document.activeElement).toBe(document.body)

    await userEvent.tab()
    expect(document.activeElement).toBe(getTab('tab-1'))

    await userEvent.tab()
    expect(document.activeElement).toBe(getTab('tab-2'))

    await userEvent.tab()
    expect(document.activeElement).toBe(getTab('tab-3'))

    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('unmounts Tab.Panel content if keepMounted is set to false', () => {
    const { container } = renderTabs({ keepMounted: false, defaultValue: 'tab-1' })
    expect(container.querySelectorAll('.mantine-Tabs-panel')[1].textContent).toBe('')
  })

  it('exposes TabsList, TabsTab and TabsPanel component with as static properties', () => {
    expect(Tabs.Tab).toBe(TabsTab)
    expect(Tabs.List).toBe(TabsList)
    expect(Tabs.Panel).toBe(TabsPanel)
  })

  it('sets aria-controls to the matching panel id on the initial render', async () => {
    renderTabs({ defaultValue: 'tab-1' })
    await flush()

    const panel = getByText('tab-1 panel')

    expect(panel.id).toBeTruthy()
    expect(getTab('tab-1').getAttribute('aria-controls')).toBe(panel.id)
  })

  it('keeps aria-controls in sync for every tab with a panel', async () => {
    renderTabs({ defaultValue: 'tab-1' })
    await flush()

    TAB_VALUES.forEach((value) => {
      expect(getTab(value).getAttribute('aria-controls')).toBe(
        (queryAllByText(`${value} panel`)[0] as HTMLElement).id,
      )
    })
  })

  it('updates aria-controls when a panel mounts after the tab (panel registration triggers a re-render)', async () => {
    const mounted = ref(false)
    render(() =>
      h(Tabs, { defaultValue: 'a' }, () => [
        h(Tabs.List, null, () => h(Tabs.Tab, { value: 'a' }, () => 'a')),
        mounted.value ? h(Tabs.Panel, { value: 'a' }, () => 'a panel') : null,
        h('button', { type: 'button', onClick: () => (mounted.value = true) }, 'add panel'),
      ]),
    )

    const tab = getByRole('tab', { name: 'a' })
    expect(tab.hasAttribute('aria-controls')).toBe(false)

    await userEvent.click(getByText('add panel'))

    expect(tab.getAttribute('aria-controls')).toBe(getByText('a panel').id)
  })

  it('does not set aria-controls when a tab has no associated panel', () => {
    render(() =>
      h(Tabs, { defaultValue: 'a' }, () =>
        h(Tabs.List, null, () => [
          h(Tabs.Tab, { value: 'a' }, () => 'a'),
          h(Tabs.Tab, { value: 'b' }, () => 'b'),
        ]),
      ),
    )

    expect(getByRole('tab', { name: 'a' }).hasAttribute('aria-controls')).toBe(false)
    expect(getByRole('tab', { name: 'b' }).hasAttribute('aria-controls')).toBe(false)
  })
})
