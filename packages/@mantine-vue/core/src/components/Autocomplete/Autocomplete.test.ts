import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import {
  getByRole,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { Autocomplete } from './index'

const defaultProps = {
  ...inputDefaultProps,
  data: ['test-1', 'test-2'],
}

function renderAutocomplete(props: Record<string, any>) {
  return render(() => h(Autocomplete, { withinPortal: false, ...props })).wrapper
}

describe('@mantine-vue/core/Autocomplete', () => {
  tests.itSupportsSystemProps({
    component: Autocomplete,
    props: defaultProps,
    displayName: 'Autocomplete',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: Autocomplete,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: Autocomplete,
    props: defaultProps,
    componentName: 'Autocomplete',
  })

  it('links listbox to the rendered label with aria-labelledby', async () => {
    const { rerender } = render(() =>
      h(Autocomplete, { label: 'Test label', data: ['test-1', 'test-2'], dropdownOpened: true }),
    )
    const labelledBy = () => getByRole('listbox', { hidden: true }).getAttribute('aria-labelledby')
    expect(document.getElementById(labelledBy()!)!.textContent).toBe('Test label')

    await rerender(() =>
      h(Autocomplete, {
        label: 'Test label',
        labelProps: { id: 'custom-label-id' },
        data: ['test-1', 'test-2'],
        dropdownOpened: true,
      }),
    )
    expect(labelledBy()).toBe('custom-label-id')
    expect(document.getElementById('custom-label-id')!.textContent).toBe('Test label')
  })

  it('does not reference label in aria-labelledby when label is excluded from inputWrapperOrder', () => {
    render(() =>
      h(Autocomplete, {
        label: 'Test label',
        'aria-label': 'Test aria-label',
        inputWrapperOrder: ['input'],
        data: ['test-1', 'test-2'],
        dropdownOpened: true,
      }),
    )
    const listbox = getByRole('listbox', { hidden: true })
    expect(listbox.hasAttribute('aria-labelledby')).toBe(false)
    expect(listbox.getAttribute('aria-label')).toBe('Test aria-label')
  })

  it('does not open the dropdown when readOnly is set', async () => {
    const onDropdownOpen = vi.fn()
    render(() => h(Autocomplete, { ...defaultProps, readOnly: true, onDropdownOpen }))
    await userEvent.click(getByRole('combobox'))
    expect(queryAllByRole('listbox')).toHaveLength(0)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('supports free text and emits value changes', async () => {
    const onChange = vi.fn()
    const wrapper = renderAutocomplete({ data: ['Apple', 'Banana'], onChange })
    const input = wrapper.find('input')
    await input.setValue('Custom')
    expect(onChange).toHaveBeenLastCalledWith('Custom')
    expect((input.element as HTMLInputElement).value).toBe('Custom')
  })

  it('filters and selects option labels', async () => {
    const onOptionSubmit = vi.fn()
    const wrapper = renderAutocomplete({
      data: [{ value: 'apple-id' }, { value: 'banana-id' }],
      onOptionSubmit,
    })
    const input = wrapper.find('input')
    await input.setValue('ban')
    expect(wrapper.findAll('[data-combobox-option]')).toHaveLength(1)
    await wrapper.find('[data-combobox-option]').trigger('click')
    expect(onOptionSubmit).toHaveBeenCalledWith('banana-id')
    expect((input.element as HTMLInputElement).value).toBe('banana-id')
  })

  it('opens on focus and supports clearable controlled state', async () => {
    const value = ref('Apple')
    const wrapper = render(() =>
      h(Autocomplete, {
        data: ['Apple'],
        modelValue: value.value,
        'onUpdate:modelValue': (next: string) => (value.value = next),
        clearable: true,
        withinPortal: false,
      }),
    ).wrapper
    const input = wrapper.find('input')
    await input.trigger('focus')
    expect(input.attributes('aria-expanded')).toBe('true')
    await wrapper.find('button').trigger('click')
    expect(value.value).toBe('')
  })
})
