import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createContextContainer, getByRole, render, tests } from '@mantine-vue-tests/core'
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

function itSupportsTableElement(component: any, name: string, selector: string) {
  tests.itSupportsSystemProps({
    component: createContextContainer(component, Table),
    props: {},
    children: true,
    displayName: name,
    selector,
    stylesApiName: 'Table',
    stylesApiSelectors: [selector],
    providerStylesApi: false,
    compound: true,
  })
}

/** Renders `component` inside a `Table` with `tableProps`, then inside one with `nextTableProps`. */
async function renderWithTableProps(
  component: any,
  tableProps: Record<string, any>,
  nextTableProps: Record<string, any>,
  check: (first: boolean) => void,
) {
  const { rerender } = render(() => h(createContextContainer(component, Table, tableProps)))
  check(true)
  await rerender(() => h(createContextContainer(component, Table, nextTableProps)))
  check(false)
}

describe('@mantine-vue/core/Table', () => {
  describe('TableTh', () => {
    itSupportsTableElement(TableTh, 'TableTh', 'th')

    it('sets data-with-column-border attribute when withColumnBorders prop is set on Table component', async () => {
      await renderWithTableProps(
        TableTh,
        { withColumnBorders: true },
        { withColumnBorders: false },
        (first) =>
          expect(getByRole('columnheader').hasAttribute('data-with-column-border')).toBe(first),
      )
    })
  })

  describe('TableTd', () => {
    itSupportsTableElement(TableTd, 'TableTd', 'td')

    it('sets data-with-column-border attribute when withColumnBorders prop is set on Table component', async () => {
      await renderWithTableProps(
        TableTd,
        { withColumnBorders: true },
        { withColumnBorders: false },
        (first) => expect(getByRole('cell').hasAttribute('data-with-column-border')).toBe(first),
      )
    })
  })

  describe('TableTr', () => {
    itSupportsTableElement(TableTr, 'TableTr', 'tr')

    it('sets data-with-row-border attribute when withRowBorders prop is set on Table component', async () => {
      await renderWithTableProps(
        TableTr,
        { withRowBorders: true },
        { withRowBorders: false },
        (first) => expect(getByRole('row').hasAttribute('data-with-row-border')).toBe(first),
      )
    })

    it('sets data-striped attribute when striped prop is set on Table component', async () => {
      await renderWithTableProps(TableTr, { striped: 'even' }, { striped: false }, (first) =>
        expect(getByRole('row').getAttribute('data-striped')).toBe(first ? 'even' : null),
      )
    })

    it('sets data-hover attribute when highlightOnHover prop is set on Table component', async () => {
      await renderWithTableProps(
        TableTr,
        { highlightOnHover: true },
        { highlightOnHover: false },
        (first) => expect(getByRole('row').hasAttribute('data-hover')).toBe(first),
      )
    })
  })

  describe('TableThead', () => {
    itSupportsTableElement(TableThead, 'TableThead', 'thead')

    it('sets data-sticky attribute when stickyHeader prop is set on Table component', async () => {
      await renderWithTableProps(
        TableThead,
        { stickyHeader: true },
        { stickyHeader: false },
        (first) => expect(getByRole('rowgroup').hasAttribute('data-sticky')).toBe(first),
      )
    })
  })

  describe('TableTbody', () => {
    itSupportsTableElement(TableTbody, 'TableTbody', 'tbody')
  })

  describe('TableTfoot', () => {
    itSupportsTableElement(TableTfoot, 'TableTfoot', 'tfoot')
  })

  describe('TableCaption', () => {
    itSupportsTableElement(TableCaption, 'TableCaption', 'caption')

    it('sets data-side attribute based on value set on Table component', () => {
      const Container = createContextContainer(TableCaption, Table, { captionSide: 'top' })
      const { container } = render(() => h(Container))
      expect(container.querySelector('caption')!.getAttribute('data-side')).toBe('top')
    })
  })
})
