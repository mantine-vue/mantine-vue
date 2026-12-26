import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import ContextMenuItem from '../components/ContextMenuItem/ContextMenuItem.vue'

describe('@mantine-vue/contextmenu conditional slots', () => {
  tests.itSupportsConditionalSlots(
    {
      component: ContextMenuItem,
      props: { onClick: () => {}, submenuProps: {} },
      slots: ['icon', 'title', 'iconRight'],
    },
    'ContextMenuItem',
  )
})
