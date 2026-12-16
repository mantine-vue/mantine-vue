import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByLabelText, render } from '@mantine-vue-tests/core'
import { TextareaAutosize } from './Autosize'

describe('@mantine-vue/core/Textarea/Autosize', () => {
  it('sets rows attribute to minRows to avoid SSR height flash', () => {
    render(() => h(TextareaAutosize, { minRows: 4, 'aria-label': 'test-autosize' }))
    expect(getByLabelText('test-autosize').getAttribute('rows')).toBe('4')
  })

  it('respects an explicit rows prop over minRows', () => {
    render(() => h(TextareaAutosize, { minRows: 4, rows: 2, 'aria-label': 'test-autosize' }))
    expect(getByLabelText('test-autosize').getAttribute('rows')).toBe('2')
  })
})
