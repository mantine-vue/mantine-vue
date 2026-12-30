import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { FileManager } from '../components/FileManager'
import { createAdapter } from './test-utils'

describe('@mantine-vue/file-manager conditional slots', () => {
  tests.itSupportsConditionalSlots(
    {
      component: FileManager,
      props: { adapter: createAdapter() },
      slots: ['toolbarStart', 'toolbarEnd', 'sidebarFooter'],
    },
    'FileManager',
  )
})
