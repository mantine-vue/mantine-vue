import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import {
  externalInputFill,
  fireEvent,
  getAllByRole,
  getByLabelText,
  getByRole,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  render,
  render as renderUi,
  tests,
  userEvent,
  renderToHtml,
} from '@mantine-vue-tests/core'
import { MultiSelect } from './MultiSelect'

const defaultProps = {
  ...inputDefaultProps,
  data: ['test-1', 'test-2'],
}

const combobox = () => getByRole('combobox') as HTMLInputElement
const option = (name: string) => getByRole('option', { name })
const queryOption = (name: string) => queryAllByRole('option', { name })[0] ?? null
const listbox = () => queryAllByRole('listbox')[0] ?? null
const hiddenInput = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

/** Labels of the rendered pills. */
const pillLabels = () =>
  Array.from(document.querySelectorAll('.mantine-Pill-label')).map((pill) => pill.textContent)

/** Presses a key on the focused element. */
const press = (key: string, init: KeyboardEventInit = {}) =>
  userEvent.keyboard(document.activeElement ?? document.body, key, init)

describe('@mantine-vue/core/MultiSelect', () => {
  tests.itSupportsSystemProps({
    component: MultiSelect,
    props: defaultProps,
    displayName: 'MultiSelect',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: MultiSelect,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: MultiSelect,
    props: defaultProps,
    componentName: 'MultiSelect',
  })

  it('supports uncontrolled state', async () => {
    render(() => h(MultiSelect, { ...defaultProps, name: 'test-multi-select' }))
    await userEvent.click(combobox())
    await userEvent.click(option('test-1'))
    expect(hiddenInput('test-multi-select').value).toBe('test-1')

    await userEvent.click(option('test-2'))
    expect(hiddenInput('test-multi-select').value).toBe('test-1,test-2')
  })

  it('supports controlled state', async () => {
    const spy = vi.fn()
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        modelValue: ['test-1'],
        onChange: spy,
        name: 'test-multi-select',
      }),
    )
    await userEvent.click(combobox())
    await userEvent.click(option('test-2'))
    expect(hiddenInput('test-multi-select').value).toBe('test-1')
    expect(spy).toHaveBeenLastCalledWith(['test-1', 'test-2'])
  })

  it('supports defaultValue', () => {
    render(() =>
      h(MultiSelect, { ...defaultProps, defaultValue: ['test-1'], name: 'test-multi-select' }),
    )
    expect(hiddenInput('test-multi-select').value).toBe('test-1')
  })

  it('allows controlling dropdown state with dropdownOpened prop', async () => {
    const { rerender } = render(() => h(MultiSelect, { ...defaultProps, dropdownOpened: true }))
    expect(listbox()).not.toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)

    await rerender(() => h(MultiSelect, { ...defaultProps, dropdownOpened: false }))
    expect(listbox()).toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).toBe(null)
  })

  it('displays the nothing found message if no options matched the search query', async () => {
    render(() =>
      h(MultiSelect, { ...defaultProps, searchable: true, nothingFoundMessage: 'Nothing found' }),
    )
    await userEvent.click(combobox())
    await userEvent.type(combobox(), 'test-3')
    expect(document.body.textContent).toContain('Nothing found')
  })

  it('displays the nothing found message if there is no data', async () => {
    render(() => h(MultiSelect, { ...defaultProps, data: [], nothingFoundMessage: 'No data' }))
    await userEvent.click(combobox())
    expect(document.body.textContent).toContain('No data')
  })

  it('retains labels of selected values when data changes', async () => {
    const data = ref([
      { value: '1', label: 'React' },
      { value: '2', label: 'Angular' },
      { value: '3', label: 'Svelte' },
    ])

    render(() =>
      h('div', [
        h(
          'button',
          {
            type: 'button',
            onClick: () => {
              data.value = [
                { value: '4', label: 'Vue' },
                { value: '5', label: 'Ember' },
                { value: '6', label: 'Backbone' },
              ]
            },
          },
          'Update data',
        ),
        h(MultiSelect, { data: data.value, defaultValue: ['1', '2'], searchable: true }),
      ]),
    )
    expect(pillLabels()).toEqual(['React', 'Angular'])

    await userEvent.click(getByRole('button', { name: 'Update data' }))

    expect(pillLabels()).toEqual(['React', 'Angular'])
  })

  it('calls onRemove when pill remove button is clicked', async () => {
    const spy = vi.fn()
    render(() => h(MultiSelect, { ...defaultProps, defaultValue: ['test-1'], onRemove: spy }))
    await userEvent.click(document.querySelector('.mantine-Pill-remove')!)
    expect(spy).toHaveBeenCalledWith('test-1')
  })

  it('calls onClear when clear button is clicked', async () => {
    const spy = vi.fn()
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        defaultValue: ['test-1'],
        clearable: true,
        onClear: spy,
        clearButtonProps: { 'aria-label': 'Clear value' },
      }),
    )
    await userEvent.click(getByLabelText('Clear value'))
    expect(spy).toHaveBeenCalled()
  })

  it('removes last value when backspace is pressed with empty search', async () => {
    render(() =>
      h(MultiSelect, { ...defaultProps, defaultValue: ['test-1', 'test-2'], searchable: true }),
    )
    await userEvent.click(combobox())
    await press('Backspace')
    expect(pillLabels()).toEqual(['test-1'])
  })

  it('does not remove last value when backspace is pressed and readOnly is set', async () => {
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        defaultValue: ['test-1', 'test-2'],
        searchable: true,
        readOnly: true,
      }),
    )
    await userEvent.click(combobox())
    await press('Backspace')
    expect(pillLabels()).toEqual(['test-1', 'test-2'])
  })

  it('does not remove last value when backspace is pressed during IME composition', async () => {
    render(() =>
      h(MultiSelect, { ...defaultProps, defaultValue: ['test-1', 'test-2'], searchable: true }),
    )
    await fireEvent.keyDown(combobox(), { key: 'Backspace', isComposing: true })
    expect(pillLabels()).toEqual(['test-1', 'test-2'])
  })

  it('toggles dropdown when space is pressed and searchable is false', async () => {
    render(() => h(MultiSelect, { ...defaultProps, searchable: false }))
    // Use focus instead of click to avoid triggering onClick handler
    combobox().focus()
    await press(' ')
    expect(listbox()).not.toBe(null)
    await press(' ')
    expect(listbox()).toBe(null)
  })

  it('maxValues prevents additional selections', async () => {
    const onMaxValues = vi.fn()
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        maxValues: 1,
        data: ['test-1', 'test-2'],
        onMaxValues,
        defaultValue: ['test-1'],
      }),
    )
    await userEvent.click(combobox())

    await userEvent.click(option('test-2'))
    expect(pillLabels()).not.toContain('test-2')
    expect(onMaxValues).toHaveBeenCalled()
  })

  it('clears search on change when clearSearchOnChange is true', async () => {
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        searchable: true,
        clearSearchOnChange: true,
        data: ['test-1'],
      }),
    )
    await userEvent.click(combobox())
    await userEvent.type(combobox(), 'test')
    expect(combobox().value).toBe('test')
    await userEvent.click(option('test-1'))
    expect(combobox().value).toBe('')
  })

  it('does not clear search on change when clearSearchOnChange is false', async () => {
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        searchable: true,
        clearSearchOnChange: false,
        data: ['test-1'],
      }),
    )
    await userEvent.click(combobox())
    await userEvent.type(combobox(), 'test')
    expect(combobox().value).toBe('test')
    await userEvent.click(option('test-1'))
    expect(combobox().value).toBe('test')
  })

  it('opens dropdown on focus when openOnFocus is true', async () => {
    render(() => h(MultiSelect, { ...defaultProps, openOnFocus: true }))
    expect(listbox()).toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)
  })

  it('does not open dropdown on focus when openOnFocus is false', async () => {
    render(() => h(MultiSelect, { ...defaultProps, openOnFocus: false }))
    await fireEvent.focus(combobox())
    expect(listbox()).toBe(null)
  })

  it('does not open the dropdown when readOnly is set', async () => {
    const onDropdownOpen = vi.fn()
    render(() =>
      h(MultiSelect, { ...defaultProps, searchable: true, readOnly: true, onDropdownOpen }),
    )
    await userEvent.click(combobox())
    expect(listbox()).toBe(null)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('does not toggle the dropdown with Space when readOnly is set', async () => {
    const onDropdownOpen = vi.fn()
    render(() => h(MultiSelect, { ...defaultProps, readOnly: true, onDropdownOpen }))
    await fireEvent.keyDown(combobox(), { key: ' ' })
    expect(listbox()).toBe(null)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('does not open the dropdown when disabled', async () => {
    const onDropdownOpen = vi.fn()
    const { container } = render(() =>
      h(MultiSelect, { ...defaultProps, disabled: true, onDropdownOpen }),
    )
    await userEvent.click(container.querySelector('.mantine-MultiSelect-input')!)
    expect(listbox()).toBe(null)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('hides picked options when hidePickedOptions is true', async () => {
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        hidePickedOptions: true,
        data: ['test-1', 'test-2'],
        defaultValue: ['test-1'],
      }),
    )
    await userEvent.click(combobox())
    expect(queryOption('test-1')).toBe(null)
    expect(option('test-2')).toBeTruthy()
  })

  it('does not allow removing disabled option', () => {
    const onRemove = vi.fn()
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        data: [{ value: 'test-1', label: 'test-1', disabled: true }, 'test-2'],
        defaultValue: ['test-1', 'test-2'],
        onRemove,
      }),
    )

    const pill1 = Array.from(document.querySelectorAll('.mantine-Pill-label'))
      .find((label) => label.textContent === 'test-1')!
      .closest('.mantine-Pill-root')
    expect(pill1?.querySelector('button')).toBe(null)
  })

  it('does not remove a disabled option with backspace', async () => {
    const onRemove = vi.fn()
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        data: ['test-1', { value: 'test-2', label: 'test-2', disabled: true }],
        defaultValue: ['test-1', 'test-2'],
        onRemove,
        searchable: true,
      }),
    )

    await userEvent.click(combobox())
    await press('Backspace')

    expect(pillLabels()).toEqual(['test-1', 'test-2'])
    expect(onRemove).not.toHaveBeenCalled()
  })

  it('supports custom hidden input divider', () => {
    render(() =>
      h(MultiSelect, {
        ...defaultProps,
        defaultValue: ['test-1', 'test-2'],
        hiddenInputValuesDivider: '|',
        name: 'test',
      }),
    )
    expect(hiddenInput('test').value).toBe('test-1|test-2')
  })

  it('does not change aria-selected of options when the highlighted option changes', async () => {
    render(() => h(MultiSelect, { data: ['ID', 'Tax', 'Total'], defaultValue: ['ID', 'Total'] }))
    await userEvent.click(combobox())

    const getAriaSelected = () =>
      getAllByRole('option').map((element) => element.getAttribute('aria-selected'))

    expect(getAriaSelected()).toStrictEqual(['true', 'false', 'true'])

    await press('ArrowDown')
    expect(getAriaSelected()).toStrictEqual(['true', 'false', 'true'])

    await press('ArrowDown')
    expect(getAriaSelected()).toStrictEqual(['true', 'false', 'true'])

    await press('ArrowDown')
    expect(getAriaSelected()).toStrictEqual(['true', 'false', 'true'])
  })

  describe('external input changes (autofill)', () => {
    const autofillProps = {
      ...defaultProps,
      searchable: true,
      name: 'test-multi-select',
      data: ['Germany', 'Armenia'],
    }

    const getHiddenInput = () => hiddenInput('test-multi-select')

    it('selects the option with a matching label', async () => {
      render(() => h(MultiSelect, autofillProps))
      await externalInputFill(combobox(), 'Germany')
      expect(getHiddenInput().value).toBe('Germany')
    })

    it('ignores label casing and surrounding whitespace when matching', async () => {
      render(() => h(MultiSelect, autofillProps))
      await externalInputFill(combobox(), '  gERMANY ')
      expect(getHiddenInput().value).toBe('Germany')
    })

    it('does not deselect an option that is already selected', async () => {
      render(() => h(MultiSelect, { ...autofillProps, defaultValue: ['Germany'] }))
      await externalInputFill(combobox(), 'Germany')
      expect(getHiddenInput().value).toBe('Germany')
    })

    it('does not select more options than maxValues allows', async () => {
      render(() => h(MultiSelect, { ...autofillProps, defaultValue: ['Armenia'], maxValues: 1 }))
      await externalInputFill(combobox(), 'Germany')
      expect(getHiddenInput().value).toBe('Armenia')
    })

    it('does not leave the search value in the input when the label does not match', async () => {
      render(() => h(MultiSelect, autofillProps))
      await externalInputFill(combobox(), 'Georgia')
      expect(combobox().value).toBe('')
      expect(getHiddenInput().value).toBe('')
    })

    it('does not change the value of a readOnly MultiSelect', async () => {
      render(() => h(MultiSelect, { ...autofillProps, readOnly: true }))
      await externalInputFill(combobox(), 'Germany')
      expect(getHiddenInput().value).toBe('')
    })

    it('does not open the dropdown', async () => {
      render(() => h(MultiSelect, autofillProps))
      await externalInputFill(combobox(), 'Georgia')
      expect(queryAllByRole('option')).toHaveLength(0)
    })

    it('does not interfere with typing', async () => {
      render(() => h(MultiSelect, autofillProps))
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'Germ')
      expect(combobox().value).toBe('Germ')
      expect(option('Germany')).toBeTruthy()
      expect(queryOption('Armenia')).toBe(null)
      expect(getHiddenInput().value).toBe('')
    })
  })

  it('links listbox to the rendered label with aria-labelledby', async () => {
    const { rerender } = render(() =>
      h(MultiSelect, { label: 'Test label', data: ['test-1', 'test-2'], dropdownOpened: true }),
    )
    const labelledBy = () => getByRole('listbox').getAttribute('aria-labelledby')
    expect(document.getElementById(labelledBy()!)!.textContent).toBe('Test label')

    await rerender(() =>
      h(MultiSelect, {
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
      h(MultiSelect, {
        label: 'Test label',
        'aria-label': 'Test aria-label',
        inputWrapperOrder: ['input'],
        data: ['test-1', 'test-2'],
        dropdownOpened: true,
      }),
    )
    expect(getByRole('listbox').hasAttribute('aria-labelledby')).toBe(false)
    expect(getByRole('listbox').getAttribute('aria-label')).toBe('Test aria-label')
  })

  it('passes loaderProps to the Loader component', () => {
    const { container } = render(() =>
      h(MultiSelect, { data: ['test-1'], loading: true, loaderProps: { class: 'test-loader' } }),
    )
    expect(container.querySelector('.test-loader')).not.toBe(null)
  })

  it('keeps non-searchable dropdown open after click focus', async () => {
    render(() => h(MultiSelect, { data: ['Vue', 'React'] }))

    await fireEvent.focus(combobox())
    await fireEvent.click(combobox())

    expect(
      document.querySelector('.mantine-MultiSelect-dropdown')!.hasAttribute('data-hidden'),
    ).toBe(false)
    expect(document.querySelectorAll('[data-combobox-option]')).toHaveLength(2)
  })

  describe('Vue-specific behavior', () => {
    function render(component: any, props: Record<string, any>, slots: Record<string, any> = {}) {
      return renderUi(() =>
        h(
          component,
          { ...props, comboboxProps: { withinPortal: false, ...props.comboboxProps } },
          slots,
        ),
      ).wrapper
    }

    it('supports scoped renderPill and exact-name nothingFoundMessage slots', async () => {
      const wrapper = render(
        MultiSelect,
        {
          data: [{ value: 'vue', label: 'Vue' }],
          defaultValue: ['vue'],
          searchable: true,
        },
        {
          renderPill: ({ option }: any) =>
            h('span', { class: 'pill-slot' }, `Slot: ${option.label}`),
          nothingFoundMessage: () => h('span', { class: 'empty-slot' }, 'No matches'),
        },
      )

      expect(wrapper.get('.pill-slot').text()).toBe('Slot: Vue')
      const input = wrapper.find('input:not([type="hidden"])')
      ;(input.element as HTMLInputElement).focus()
      await input.setValue('missing')

      expect(wrapper.get('.empty-slot').text()).toBe('No matches')
    })
  })

  describe('Vue-specific behavior (SSR)', () => {
    it('renders its default value during SSR', async () => {
      const html = await renderToHtml(() =>
        h(MultiSelect, {
          data: ['Vue'],
          defaultValue: ['Vue'],
          comboboxProps: { withinPortal: false },
        }),
      )
      expect(html).toContain('Vue')
    })
  })
})
