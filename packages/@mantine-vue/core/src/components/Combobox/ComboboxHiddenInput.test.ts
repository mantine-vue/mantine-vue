import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { render } from '@mantine-vue-tests/core'
import { ComboboxHiddenInput } from './Combobox'

const hiddenInputs = () => document.querySelectorAll<HTMLInputElement>('input[type="hidden"]')

describe('@mantine-vue/core/ComboboxHiddenInput', () => {
  it('has correct component name', () => {
    expect(ComboboxHiddenInput.name).toBe('ComboboxHiddenInput')
  })

  it('assigns correct string value to the input', () => {
    render(() => h(ComboboxHiddenInput, { value: 'test' }))
    expect(hiddenInputs()[0].value).toBe('test')
  })

  it('correctly handles null value', () => {
    render(() => h(ComboboxHiddenInput, { value: null }))
    expect(hiddenInputs()[0].value).toBe('')
  })

  it('correctly handles falsy values', () => {
    render(() => [
      h(ComboboxHiddenInput, { value: 0 as any }),
      h(ComboboxHiddenInput, { value: false as any }),
      h(ComboboxHiddenInput, { value: '' }),
    ])
    const inputs = hiddenInputs()
    expect(inputs[0].value).toBe('0')
    expect(inputs[1].value).toBe('false')
    expect(inputs[2].value).toBe('')
  })

  it('assigns correct array value to the input', () => {
    render(() => h(ComboboxHiddenInput, { value: ['test', 'test2'] }))
    expect(hiddenInputs()[0].value).toBe('test,test2')
  })

  it('supports custom valuesDivider', () => {
    render(() => h(ComboboxHiddenInput, { value: ['test', 'test2'], valuesDivider: '|' }))
    expect(hiddenInputs()[0].value).toBe('test|test2')
  })

  it('passes other props to input', () => {
    const { container } = render(() => h(ComboboxHiddenInput, { value: 'test', id: 'test-id' }))
    expect(container.querySelector('input[type="hidden"]')!.getAttribute('id')).toBe('test-id')
  })
})
