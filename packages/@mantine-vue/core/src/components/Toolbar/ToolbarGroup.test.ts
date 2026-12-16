import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { getByRole, render } from '@mantine-vue-tests/core'
import { Toolbar } from './Toolbar'

describe('@mantine-vue/core/ToolbarGroup', () => {
  it('renders children', () => {
    render(() =>
      h(Toolbar, null, () =>
        h(Toolbar.Group, null, () => [
          h(Toolbar.Toggle, null, () => 'Bold'),
          h(Toolbar.Toggle, null, () => 'Italic'),
        ]),
      ),
    )
    expect(getByRole('button', { name: 'Bold' })).toBeTruthy()
    expect(getByRole('button', { name: 'Italic' })).toBeTruthy()
  })

  it('has group role', () => {
    render(() =>
      h(Toolbar, null, () => h(Toolbar.Group, null, () => h(Toolbar.Toggle, null, () => 'Bold'))),
    )
    expect(getByRole('group')).toBeTruthy()
  })

  it('passes orientation data attribute from context', () => {
    render(() =>
      h(Toolbar, { orientation: 'vertical' }, () =>
        h(Toolbar.Group, null, () => h(Toolbar.Toggle, null, () => 'Bold')),
      ),
    )
    expect(getByRole('group').getAttribute('data-orientation')).toBe('vertical')
  })
})
