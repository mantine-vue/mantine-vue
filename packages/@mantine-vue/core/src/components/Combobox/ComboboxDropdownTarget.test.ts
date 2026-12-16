import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createContextContainer, render, tests } from '@mantine-vue-tests/core'
import { Combobox, ComboboxDropdownTarget } from './Combobox'

const defaultSlots = { default: () => h('div', 'test') }

const TestContainer = createContextContainer(ComboboxDropdownTarget, Combobox, {})

const error = new Error(
  'Combobox.DropdownTarget component children should be an element or a component that accepts ref. Fragments, strings, numbers and other primitive values are not supported',
)

describe('@mantine-vue/core/ComboboxDropdownTarget', () => {
  tests.itHasExtend({ component: ComboboxDropdownTarget })
  tests.itThrowsContextError({
    component: ComboboxDropdownTarget,
    props: {},
    slots: defaultSlots,
    error: 'Combobox component was not found in tree',
  })

  it('throws error if children cannot be processed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => render(() => h(TestContainer, null, () => 'Hello'))).toThrow(error)
    expect(() => render(() => h(TestContainer, null, () => 2))).toThrow(error)
    expect(() =>
      render(() => h(TestContainer, null, () => [h('div', 'node 1'), h('div', 'node 2')])),
    ).toThrow(error)
    warn.mockRestore()
  })

  it('has correct component name', () => {
    expect(ComboboxDropdownTarget.name).toBe('ComboboxDropdownTarget')
  })
})
