import { render, tests } from '@mantine-vue-tests/core'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { Table } from './Table'
import { TableScrollContainer } from './TableScrollContainer'

const defaultProps = {
  minWidth: 300,
}

describe('@mantine-vue/core/TableScrollContainer', () => {
  tests.itSupportsSystemProps({
    component: TableScrollContainer,
    props: defaultProps,
    varsResolver: true,
    children: true,
    displayName: 'TableScrollContainer',
    stylesApiSelectors: ['scrollContainer', 'scrollContainerInner'],
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => component()).wrapper
    }

    it('renders scroll container with ScrollArea by default and native mode on request', () => {
      const wrapper = withProvider(() =>
        h(TableScrollContainer, { minWidth: 500 }, () => h(Table, { data: { body: [['A']] } })),
      )

      expect(wrapper.find('.mantine-ScrollArea-root').exists()).toBe(true)
      expect(
        wrapper.find('.mantine-TableScrollContainer-scrollContainer').attributes('style'),
      ).toContain('--table-min-width: calc(31.25rem * var(--mantine-scale))')

      const native = withProvider(() =>
        h(TableScrollContainer, { minWidth: 320, type: 'native' }, () =>
          h(Table, { data: { body: [['B']] } }),
        ),
      )

      expect(native.find('.mantine-ScrollArea-root').exists()).toBe(false)
      expect(
        native.find('.mantine-TableScrollContainer-scrollContainer').attributes('style'),
      ).toContain('--table-overflow: auto')
    })
    it('forwards native attributes and events to the scroll container root', async () => {
      let clicks = 0
      const wrapper = withProvider(() =>
        h(
          TableScrollContainer,
          {
            minWidth: 320,
            type: 'native',
            id: 'orders-scroll-container',
            'aria-label': 'Scrollable orders',
            onClick: () => {
              clicks += 1
            },
          },
          () => h(Table, { data: { body: [['Order']] } }),
        ),
      )

      const root = wrapper.find('.mantine-TableScrollContainer-scrollContainer')
      expect(root.attributes('id')).toBe('orders-scroll-container')
      expect(root.attributes('aria-label')).toBe('Scrollable orders')
      await root.trigger('click')
      expect(clicks).toBe(1)
    })
  })
})
