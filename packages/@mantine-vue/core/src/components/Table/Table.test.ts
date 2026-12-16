import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, onUpdated, ref } from 'vue'
import { getByRole, render, tests, userEvent } from '@mantine-vue-tests/core'
import { Table } from './Table'
import {
  TableCaption,
  TableTbody,
  TableTd,
  TableTfoot,
  TableTh,
  TableThead,
  TableTr,
} from './Table.components'

const children = () => [
  h(Table.Thead, null, () =>
    h(Table.Tr, null, () => [
      h(Table.Th, null, () => 'test-th-1'),
      h(Table.Th, null, () => 'test-th-2'),
    ]),
  ),
  h(Table.Tbody, null, () =>
    h(Table.Tr, null, () => [
      h(Table.Td, null, () => 'test-td-1'),
      h(Table.Td, null, () => 'test-td-2'),
    ]),
  ),
  h(Table.Tfoot, null, () =>
    h(Table.Tr, null, () => [
      h(Table.Td, null, () => 'test-td-1'),
      h(Table.Td, null, () => 'test-td-2'),
    ]),
  ),
  h(Table.Caption, null, () => 'test-caption'),
]

/** A row component that rerenders only on its own changes. */
function createRow(onRender?: () => void) {
  return defineComponent({
    setup() {
      onUpdated(() => onRender?.())
      return () => h(Table.Tr, null, () => h(Table.Td, null, () => 'cell'))
    },
  })
}

describe('@mantine-vue/core/Table', () => {
  tests.itSupportsSystemProps({
    component: Table,
    props: {},
    slots: { default: children },
    varsResolver: true,
    displayName: 'Table',
    stylesApiSelectors: ['table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'],
  })

  it('renders children', () => {
    render(() => h(Table, null, () => h('tbody', { 'data-test': 'tbody' })))
    expect(document.querySelector('[data-test="tbody"]')).not.toBe(null)
  })

  it('renders table rows based on data prop', () => {
    const { container } = render(() =>
      h(Table, {
        data: {
          head: ['test-thead'],
          body: [['test-td']],
          foot: ['test-tfoot'],
          caption: 'test-caption',
        },
      }),
    )

    expect(container.querySelectorAll('tr')).toHaveLength(3)
    expect(container.querySelector('td')!.textContent).toContain('test-td')
    expect(container.querySelector('thead th')!.textContent).toContain('test-thead')
    expect(container.querySelector('tfoot th')!.textContent).toContain('test-tfoot')
    expect(container.querySelector('caption')!.textContent).toContain('test-caption')
  })

  it('sets data-with-table-border attribute when withTableBorder prop is set', () => {
    render(() => h(Table, { withTableBorder: true }))
    expect(getByRole('table').hasAttribute('data-with-table-border')).toBe(true)
  })

  it('sets data-tabular-nums attribute when tabularNums prop is set', async () => {
    const { rerender } = render(() => h(Table, { tabularNums: true }))
    expect(getByRole('table').hasAttribute('data-tabular-nums')).toBe(true)

    await rerender(() => h(Table, { tabularNums: false }))
    expect(getByRole('table').hasAttribute('data-tabular-nums')).toBe(false)
  })

  it('does not rerender memoized rows when parent rerenders with the same table props', async () => {
    let rowRenders = 0
    const Row = createRow(() => {
      rowRenders += 1
    })
    const counter = ref(0)

    render(() => [
      h(
        'button',
        { type: 'button', onClick: () => (counter.value += 1) },
        `rerender ${counter.value}`,
      ),
      h(Table, { striped: true }, () => h(Table.Tbody, null, () => [h(Row), h(Row)])),
    ])

    rowRenders = 0
    await userEvent.click(getByRole('button'))
    await nextTick()
    expect(rowRenders).toBe(0)
  })

  it('updates memoized rows when table props change', async () => {
    const Row = createRow()
    const striped = ref(false)

    render(() => [
      h('button', { type: 'button', onClick: () => (striped.value = true) }, 'stripe'),
      h(Table, { striped: striped.value }, () => h(Table.Tbody, null, () => h(Row))),
    ])

    expect(getByRole('row').hasAttribute('data-striped')).toBe(false)
    await userEvent.click(getByRole('button'))
    expect(getByRole('row').getAttribute('data-striped')).toBe('odd')
  })

  it('updates memoized cells when classNames function depends on table props', async () => {
    const Row = createRow()
    const layout = ref<'auto' | 'fixed'>('auto')
    const classNames = (_theme: any, props: any) => ({
      td: props.layout === 'fixed' ? 'fixed-td' : 'auto-td',
    })

    render(() => [
      h('button', { type: 'button', onClick: () => (layout.value = 'fixed') }, 'layout'),
      h(Table, { layout: layout.value, classNames }, () => h(Table.Tbody, null, () => h(Row))),
    ])

    expect(getByRole('cell').classList.contains('auto-td')).toBe(true)
    await userEvent.click(getByRole('button'))
    expect(getByRole('cell').classList.contains('fixed-td')).toBe(true)
  })

  it('exposes Table.Caption, Table.Tbody, Table.Td, Table.Tfoot, Table.Th, Table.Tr, Table.Thead components', () => {
    expect(Table.Caption).toBe(TableCaption)
    expect(Table.Tbody).toBe(TableTbody)
    expect(Table.Td).toBe(TableTd)
    expect(Table.Tfoot).toBe(TableTfoot)
    expect(Table.Th).toBe(TableTh)
    expect(Table.Tr).toBe(TableTr)
    expect(Table.Thead).toBe(TableThead)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => component()).wrapper
    }

    it('renders table data and variables', () => {
      const wrapper = withProvider(() =>
        h(Table, {
          withTableBorder: true,
          horizontalSpacing: 'md',
          verticalSpacing: 'sm',
          data: {
            head: ['Name'],
            body: [['Ada']],
            foot: ['Total'],
            caption: 'People',
          },
        }),
      )

      const table = wrapper.find('table')
      expect(table.attributes('data-with-table-border')).toBe('true')
      expect(table.attributes('style')).toContain(
        '--table-horizontal-spacing: var(--mantine-spacing-md)',
      )
      expect(table.attributes('style')).toContain(
        '--table-vertical-spacing: var(--mantine-spacing-sm)',
      )
      expect(wrapper.find('caption').text()).toBe('People')
      expect(wrapper.find('thead th').text()).toBe('Name')
      expect(wrapper.find('tbody td').text()).toBe('Ada')
      expect(wrapper.find('tfoot th').text()).toBe('Total')
    })
    it('provides compound element attributes from table context', () => {
      const wrapper = withProvider(() =>
        h(
          Table,
          {
            withColumnBorders: true,
            striped: 'even',
            highlightOnHover: true,
            stickyHeader: true,
            captionSide: 'top',
          },
          () => [
            h(TableCaption, null, () => 'Caption'),
            h(TableThead, null, () => h(TableTr, null, () => h(TableTh, null, () => 'Head'))),
            h(TableTbody, null, () => h(TableTr, null, () => h(TableTd, null, () => 'Cell'))),
          ],
        ),
      )

      expect(wrapper.find('caption').attributes('data-side')).toBe('top')
      expect(wrapper.find('thead').attributes('data-sticky')).toBe('true')
      expect(wrapper.find('tbody tr').attributes('data-striped')).toBe('even')
      expect(wrapper.find('tbody tr').attributes('data-hover')).toBe('true')
      expect(wrapper.find('td').attributes('data-with-column-border')).toBe('true')
    })
    it('updates striped and highlightOnHover row attributes when props change', async () => {
      const striped = ref<boolean | 'odd' | 'even'>(false)
      const highlightOnHover = ref(false)
      const wrapper = withProvider(() =>
        h(
          Table,
          {
            striped: striped.value,
            highlightOnHover: highlightOnHover.value,
          },
          () => h(TableTbody, null, () => h(TableTr, null, () => h(TableTd, null, () => 'Cell'))),
        ),
      )

      expect(wrapper.find('tbody tr').attributes('data-striped')).toBeUndefined()
      expect(wrapper.find('tbody tr').attributes('data-hover')).toBeUndefined()

      striped.value = true
      highlightOnHover.value = true
      await nextTick()

      expect(wrapper.find('tbody tr').attributes('data-striped')).toBe('odd')
      expect(wrapper.find('tbody tr').attributes('data-hover')).toBe('true')

      striped.value = 'even'
      await nextTick()

      expect(wrapper.find('tbody tr').attributes('data-striped')).toBe('even')
    })
  })
})
