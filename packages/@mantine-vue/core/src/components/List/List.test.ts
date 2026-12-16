import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render, tests } from '@mantine-vue-tests/core'
import { List, ListItem } from './index'

const defaultSlots = {
  default: () => [
    h(List.Item, { key: '1', icon: '$' }, () => '1'),
    h(List.Item, { key: '2', icon: '$' }, () => '2'),
    h(List.Item, { key: '3', icon: '$' }, () => '3'),
  ],
}

function withProvider(props: Record<string, any> = {}, children?: any) {
  return render(() => h(List, props, children)).wrapper
}

const testIds = (id: string) => document.querySelectorAll(`[data-testid="${id}"]`)

describe('@mantine-vue/core/List', () => {
  tests.itSupportsSystemProps({
    component: List,
    props: {},
    slots: defaultSlots,
    varsResolver: true,
    children: true,
    displayName: 'List',
    stylesApiSelectors: ['root', 'item', 'itemIcon', 'itemLabel', 'itemWrapper'],
  })

  it('changes root element based on type prop', async () => {
    const { container, rerender } = render(() => h(List, { type: 'ordered' }, defaultSlots))
    expect(container.querySelector('ul')).toBe(null)
    expect(container.querySelector('ol')).not.toBe(null)

    await rerender(() => h(List, { type: 'unordered' }, defaultSlots))
    expect(container.querySelector('ul')).not.toBe(null)
    expect(container.querySelector('ol')).toBe(null)
  })

  it('exposes ListItem as List.Item', () => {
    expect(List.Item).toBe(ListItem)
  })

  it('renders icon for all items when icon prop is set', () => {
    render(() =>
      h(List, { icon: h('span', { 'data-testid': 'list-icon' }, '→') }, () => [
        h(List.Item, null, () => 'Item 1'),
        h(List.Item, null, () => 'Item 2'),
      ]),
    )
    expect(testIds('list-icon')).toHaveLength(2)
  })

  it('allows ListItem to override List icon', () => {
    render(() =>
      h(List, { icon: () => h('span', { 'data-testid': 'list-icon' }, '→') }, () => [
        h(List.Item, null, () => 'Uses list icon'),
        h(
          List.Item,
          { icon: () => h('span', { 'data-testid': 'item-icon' }, '•') },
          () => 'Uses item icon',
        ),
      ]),
    )
    expect(testIds('list-icon')).toHaveLength(1)
    expect(testIds('item-icon')).toHaveLength(1)
  })

  it('centers items when center prop is true', () => {
    const { container } = render(() =>
      h(List, { center: true }, () => h(List.Item, null, () => 'Item')),
    )
    expect(container.querySelector('.mantine-List-item')!.hasAttribute('data-centered')).toBe(true)
  })

  it('adds padding when withPadding is true', () => {
    const { container } = render(() =>
      h(List, { withPadding: true }, () => h(List.Item, null, () => 'Item')),
    )
    expect(container.querySelector('.mantine-List-root')!.hasAttribute('data-with-padding')).toBe(
      true,
    )
  })

  it('passes start attribute to ordered list', () => {
    const { container } = render(() =>
      h(List, { type: 'ordered', start: 5 }, () => h(List.Item, null, () => 'Item')),
    )
    expect(container.querySelector('ol')!.getAttribute('start')).toBe('5')
  })

  it('passes reversed attribute to ordered list', () => {
    const { container } = render(() =>
      h(List, { type: 'ordered', reversed: true }, () => h(List.Item, null, () => 'Item')),
    )
    expect(container.querySelector('ol')!.hasAttribute('reversed')).toBe(true)
  })

  it('passes value attribute to list item', () => {
    const { container } = render(() =>
      h(List, { type: 'ordered' }, () => h(List.Item, { value: 5 }, () => 'Item')),
    )
    expect(container.querySelector('li')!.getAttribute('value')).toBe('5')
  })

  it('sets root variables and item mods', () => {
    const wrapper = withProvider(
      { size: 'sm', spacing: 'lg', center: true, withPadding: true },
      () => h(ListItem, null, () => 'Item'),
    )
    const root = wrapper.find('.mantine-List-root')
    const item = wrapper.find('.mantine-List-item')

    expect(root.attributes('data-with-padding')).toBe('true')
    expect(root.attributes('style')).toContain('--list-fz: var(--mantine-font-size-sm)')
    expect(root.attributes('style')).toContain('--list-lh: var(--mantine-line-height-sm)')
    expect(root.attributes('style')).toContain('--list-spacing: var(--mantine-spacing-lg)')
    expect(item.attributes('data-centered')).toBe('true')
  })
})
