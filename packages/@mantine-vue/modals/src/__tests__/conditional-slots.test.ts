import { describe } from 'vitest'
import { h } from 'vue'
import { tests } from '@mantine-vue-tests/core'
import { ConfirmModal, ModalsProvider } from '../index'

describe('@mantine-vue/modals conditional slots', () => {
  tests.itSupportsConditionalSlots(
    {
      component: ConfirmModal,
      props: { id: 'confirm' },
      slots: ['default'],
      wrap: (node) => h(ModalsProvider, null, node),
    },
    'ConfirmModal',
  )
})
