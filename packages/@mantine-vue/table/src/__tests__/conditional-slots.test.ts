import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { render, tests } from '@mantine-vue-tests/core'
import { createServerGroupingProvider, MantineVueTable, useMantineVueTable } from '../index'
import type { MVT_TableInstance, MVT_TableSlotName, MVT_TableSlots } from '../index'
import bottomToolbarClasses from '../components/toolbar/MVT_BottomToolbar.module.css'
import topToolbarClasses from '../components/toolbar/MVT_TopToolbar.module.css'

interface Person {
  name: string
}

type SlotScope<Name extends MVT_TableSlotName> = Parameters<NonNullable<MVT_TableSlots[Name]>>[0]
type RenderOption = (arg: any) => any

interface SlotCase<Name extends MVT_TableSlotName> {
  /** Table options that show the section, customized with the equivalent `renderX` option. */
  options: (renderOption: RenderOption) => Record<string, any>
  /** Reveals the section when it is not visible after mount. */
  open?: (table: MVT_TableInstance<Person>) => void
  /** Every documented key of the scoped argument. */
  scope: Array<keyof SlotScope<Name>>
}

const clickButton = (label: string) =>
  document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click()

const loadedGroups = [{ id: 'BH', label: 'Bahrain', count: 4 }]

const serverGrouping = (
  options: Record<string, any>,
  loadGroups: () => Promise<object[]> = () => Promise.resolve(loadedGroups),
) => ({
  columns: [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'amount', header: 'Amount', serverGrouping: options.column },
  ],
  serverGrouping: {
    grouping: ['country'],
    groupBy: { columns: ['country'], enabled: true, ...options.groupBy },
    provider: createServerGroupingProvider<any, any, any, any>({
      groupCount: (group) => group.count,
      groupId: (group) => group.id,
      groupLabel: (group) => group.label,
      groupRowCount: (groups) => groups.length,
      groups: (groups) => groups,
      loadGroups,
      loadRecords: () => Promise.resolve([]),
      recordRowCount: (records) => records.length,
      records: (records) => records,
    }),
    ...options.root,
  },
})

const groupScope = [
  'depth',
  'field',
  'group',
  'isExpanded',
  'parentGroups',
  'pathId',
  'table',
] as const

/** Keyed by slot name, so a slot cannot be declared without being covered here. */
const cases: { [Name in MVT_TableSlotName]-?: SlotCase<Name> } = {
  bottomToolbar: {
    options: (renderBottomToolbar) => ({ renderBottomToolbar }),
    scope: ['table'],
  },
  bottomToolbarCustomActions: {
    options: (renderBottomToolbarCustomActions) => ({ renderBottomToolbarCustomActions }),
    scope: ['table'],
  },
  columnActionsMenuItems: {
    options: (renderColumnActionsMenuItems) => ({ renderColumnActionsMenuItems }),
    open: () => clickButton('Column Actions'),
    scope: ['column', 'internalColumnMenuItems', 'table'],
  },
  columnFilterModeMenuItems: {
    options: (renderColumnFilterModeMenuItems) => ({
      enableColumnFilterModes: true,
      initialState: { showColumnFilters: true },
      renderColumnFilterModeMenuItems,
    }),
    open: () => clickButton('Change filter mode'),
    scope: ['column', 'internalFilterOptions', 'onSelectFilterMode', 'table'],
  },
  createRowModalContent: {
    options: (renderCreateRowModalContent) => ({ renderCreateRowModalContent }),
    open: (table) => table.setCreatingRow(true),
    scope: ['internalEditComponents', 'row', 'table'],
  },
  detailPanel: {
    options: (renderDetailPanel) => ({ initialState: { expanded: true }, renderDetailPanel }),
    scope: ['internalEditComponents', 'row', 'table'],
  },
  editRowModalContent: {
    options: (renderEditRowModalContent) => ({ enableEditing: true, renderEditRowModalContent }),
    open: (table) => table.setEditingRow(table.getRowModel().rows[0]),
    scope: ['internalEditComponents', 'row', 'table'],
  },
  emptyRowsFallback: {
    options: (renderEmptyRowsFallback) => ({ data: [], renderEmptyRowsFallback }),
    scope: ['table'],
  },
  globalFilterModeMenuItems: {
    options: (renderGlobalFilterModeMenuItems) => ({
      enableGlobalFilterModes: true,
      initialState: { showGlobalFilter: true },
      renderGlobalFilterModeMenuItems,
    }),
    open: () => clickButton('Change search mode'),
    scope: ['internalFilterOptions', 'onSelectFilterMode', 'table'],
  },
  rowActionMenuItems: {
    options: (renderRowActionMenuItems) => ({ enableRowActions: true, renderRowActionMenuItems }),
    open: () => clickButton('Row Actions'),
    scope: ['renderedRowIndex', 'row', 'table'],
  },
  rowActions: {
    options: (renderRowActions) => ({ enableRowActions: true, renderRowActions }),
    scope: ['cell', 'renderedRowIndex', 'row', 'table'],
  },
  serverGroupByControl: {
    options: (renderControl) => serverGrouping({ groupBy: { renderControl } }),
    scope: [
      'addGroup',
      'clearGrouping',
      'groupableColumns',
      'grouping',
      'moveGroup',
      'removeGroup',
      'table',
    ],
  },
  serverGroupCell: {
    options: (Cell) => serverGrouping({ column: { Cell, getValue: () => 100 } }),
    scope: [...groupScope, 'column', 'value'],
  },
  serverGroupCount: {
    options: (renderGroupCount) => serverGrouping({ root: { renderGroupCount } }),
    scope: [...groupScope],
  },
  serverGroupEmpty: {
    options: (renderGroupEmpty) =>
      serverGrouping({ root: { renderGroupEmpty } }, () => Promise.resolve([])),
    scope: ['field', 'parentGroup', 'pathId', 'table'],
  },
  serverGroupError: {
    options: (renderGroupError) =>
      serverGrouping({ root: { renderGroupError } }, () => Promise.reject(new Error('failed'))),
    scope: ['error', 'pathId', 'retry', 'table'],
  },
  serverGroupLabel: {
    options: (renderGroupLabel) => serverGrouping({ root: { renderGroupLabel } }),
    scope: [...groupScope],
  },
  serverGroupLoading: {
    options: (renderGroupLoading) =>
      serverGrouping({ root: { renderGroupLoading } }, () => new Promise(() => {})),
    scope: ['depth', 'pathId', 'table'],
  },
  toolbarAlertBannerContent: {
    options: (renderToolbarAlertBannerContent) => ({
      initialState: { showAlertBanner: true },
      renderToolbarAlertBannerContent,
    }),
    scope: ['groupedAlert', 'selectedAlert', 'table'],
  },
  toolbarInternalActions: {
    options: (renderToolbarInternalActions) => ({ renderToolbarInternalActions }),
    scope: ['table'],
  },
  topToolbar: {
    options: (renderTopToolbar) => ({ renderTopToolbar }),
    scope: ['table'],
  },
  topToolbarCustomActions: {
    options: (renderTopToolbarCustomActions) => ({ renderTopToolbarCustomActions }),
    scope: ['table'],
  },
}

const flush = async () => {
  await flushPromises()
  await nextTick()
  await flushPromises()
}

/** Mounts a table whose named slots are toggled by the parent, as `v-if` on a slot does. */
const renderTable = async (
  options: Record<string, any>,
  initialSlots: Record<string, RenderOption> = {},
) => {
  const slots = shallowRef(initialSlots)
  let table!: MVT_TableInstance<Person>

  const Demo = defineComponent({
    setup() {
      table = useMantineVueTable<Person>({
        columns: [{ accessorKey: 'name', header: 'Name' }],
        data: [{ name: 'Zoe' }],
        ...options,
      } as any)
      return () => h(MantineVueTable, { table }, { ...slots.value } as any)
    },
  })

  render(() => h(Demo))
  await flush()

  return {
    table,
    setSlots: async (value: Record<string, RenderOption>) => {
      slots.value = value
      await flush()
    },
  }
}

const text = (attribute: string) => document.querySelector(`[${attribute}]`)?.textContent

describe('@mantine-vue/table conditional slots', () => {
  tests.itSupportsConditionalSlots(
    {
      component: MantineVueTable,
      props: {
        columns: [{ accessorKey: 'name', header: 'Name' }],
        data: [{ name: 'Zoe' }],
        enableRowActions: true,
        initialState: { expanded: true, showAlertBanner: true },
      },
      slots: [
        'rowActions',
        'detailPanel',
        'topToolbar',
        'topToolbarCustomActions',
        'toolbarInternalActions',
        'toolbarAlertBannerContent',
        'bottomToolbar',
        'bottomToolbarCustomActions',
      ],
    },
    'MantineVueTable',
  )
})

describe('@mantine-vue/table named slots', () => {
  it.each(Object.entries(cases) as Array<[MVT_TableSlotName, SlotCase<any>]>)(
    '%s takes precedence over its option and follows the parent',
    async (name, { open, options, scope }) => {
      const renderOption = () => h('i', { 'data-option': '' }, 'option')
      const { setSlots, table } = await renderTable(options(renderOption))
      open?.(table)
      await flush()

      expect(text('data-option')).toBe('option')
      expect(text('data-slot')).toBeUndefined()

      let received: Record<string, any> = {}
      const slot = (content: string) => (arg: Record<string, any>) => {
        received = arg
        return h('i', { 'data-slot': '' }, content)
      }

      await setSlots({ [name]: slot('first') })
      expect(text('data-slot')).toBe('first')
      expect(text('data-option')).toBeUndefined()
      expect(Object.keys(received)).toEqual(expect.arrayContaining(scope as string[]))
      expect(received.table).toBe(table)

      await setSlots({ [name]: slot('second') })
      expect(text('data-slot')).toBe('second')

      await setSlots({})
      expect(text('data-slot')).toBeUndefined()
      expect(text('data-option')).toBe('option')
    },
  )

  // The menu is opened for the first row only.
  it.each([
    ['rowActions', [0, 1]],
    ['rowActionMenuItems', [0]],
  ] as const)('passes the rendered row index to %s', async (name, expected) => {
    const indexes: unknown[] = []
    const { table } = await renderTable(
      { data: [{ name: 'Zoe' }, { name: 'Ada' }], enableRowActions: true },
      {
        [name]: ({ renderedRowIndex, row }) => {
          indexes[row.index] = renderedRowIndex
          return h('i', 'action')
        },
      },
    )
    cases[name].open?.(table)
    await flush()
    expect(indexes).toEqual(expected)
  })

  it.each([
    ['topToolbarCustomActions', topToolbarClasses['actions-container-stack-alert']],
    ['bottomToolbarCustomActions', bottomToolbarClasses['paginator-container-alert-banner']],
  ])('stacks the alert banner next to %s', async (name, className) => {
    const { setSlots } = await renderTable({})
    const isStacked = () => document.getElementsByClassName(className).length > 0

    expect(isStacked()).toBe(false)
    await setSlots({ [name]: () => h('i', 'actions') })
    expect(isStacked()).toBe(true)
    await setSlots({})
    expect(isStacked()).toBe(false)
  })
})

/** The slot must have the same effects on the table layout as `renderDetailPanel`. */
describe('@mantine-vue/table detailPanel slot layout', () => {
  const panel = () => h('i', { 'data-panel': '' }, 'panel')

  const variants: Array<[string, Record<string, any>, Record<string, RenderOption>]> = [
    ['option', { renderDetailPanel: panel }, {}],
    ['slot', {}, { detailPanel: panel }],
  ]

  it.each(variants)(
    'gives the expand column the same size with the %s',
    async (_, options, slots) => {
      const { table } = await renderTable(options, slots)
      expect(table.getColumn('mvt-row-expand').getSize()).toBe(60)
    },
  )

  it.each(variants)('indexes rows and panels in turn with the %s', async (_, options, slots) => {
    await renderTable({ ...options, data: [{ name: 'Zoe' }, { name: 'Ada' }] }, slots)
    const indexes = Array.from(document.querySelectorAll('tbody tr')).map((row) =>
      row.getAttribute('data-index'),
    )
    expect(indexes).toEqual(['0', '1', '2', '3'])
  })

  it.each(variants)(
    'renders the expand cell of the empty row with the %s',
    async (_, options, slots) => {
      await renderTable({ ...options, data: [] }, slots)
      expect(document.querySelectorAll('tbody .mvt-expand-button')).toHaveLength(1)
    },
  )
  it('reserves virtual rows for the panels when the slot is toggled', async () => {
    const rowVirtualizerInstanceRef = shallowRef<any>()
    const { setSlots } = await renderTable({
      enableRowVirtualization: true,
      rowVirtualizerInstanceRef,
    })
    const count = () => rowVirtualizerInstanceRef.value.options.count

    expect(count()).toBe(1)
    await setSlots({ detailPanel: panel })
    expect(count()).toBe(2)
    await setSlots({})
    expect(count()).toBe(1)
  })
})
