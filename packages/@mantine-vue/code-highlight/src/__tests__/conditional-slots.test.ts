import { describe } from 'vitest'
import { tests } from '@mantine-vue-tests/core'
import { CodeHighlight, CodeHighlightTabs } from '../index'

describe('@mantine-vue/code-highlight conditional slots', () => {
  tests.itSupportsConditionalSlots(
    { component: CodeHighlight, props: { code: 'const a = 1' }, slots: ['controls'] },
    'CodeHighlight',
  )
  tests.itSupportsConditionalSlots(
    {
      component: CodeHighlightTabs,
      props: {
        code: [
          { fileName: 'a.ts', code: 'const a = 1' },
          { fileName: 'b.ts', code: '' },
        ],
      },
      slots: ['controls', 'getFileIcon'],
    },
    'CodeHighlightTabs',
  )
})
