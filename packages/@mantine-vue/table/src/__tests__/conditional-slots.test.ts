import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { MantineVueTable } from '../index'

describe('@mantine-vue/table conditional slots', () => {
  tests.itSupportsConditionalSlots(
    {
      component: MantineVueTable,
      props: {
        columns: [{ accessorKey: 'name', header: 'Name' }],
        data: [{ name: 'Zoe' }],
        enableRowActions: true,
        initialState: { expanded: true },
      },
      slots: ['rowActions', 'detailPanel'],
    },
    'MantineVueTable',
  )
})
