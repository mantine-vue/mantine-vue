import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  externalInputFill,
  fireEvent,
  getByRole,
  getByText,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  queryAllByText,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { Select } from './Select'

const defaultProps = {
  ...inputDefaultProps,
  data: ['test-1', 'test-2'],
}

const combobox = (name?: string) =>
  (name ? getByRole('combobox', { name }) : getByRole('combobox')) as HTMLInputElement
const option = (name: string) => getByRole('option', { name })
const queryOption = (name: string) => queryAllByRole('option', { name })[0] ?? null
const listbox = () => queryAllByRole('listbox')[0] ?? null
const clearButton = () => document.querySelector('.mantine-InputClearButton-root')

/** Resolves the accessible name of an element labelled with `aria-labelledby` or `aria-label`. */
function accessibleName(element: Element) {
  const labelledBy = element.getAttribute('aria-labelledby')
  if (labelledBy) {
    return labelledBy
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
  }
  return element.getAttribute('aria-label')
}

describe('@mantine-vue/core/Select', () => {
  tests.itSupportsSystemProps({
    component: Select,
    props: defaultProps,
    displayName: 'Select',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: Select,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: Select,
    props: defaultProps,
    componentName: 'Select',
  })

  it('supports uncontrolled state', async () => {
    render(() => h(Select, defaultProps))
    await userEvent.click(combobox())
    await userEvent.click(option('test-1'))
    expect(combobox().value).toBe('test-1')
  })

  it('allows deselecting option', async () => {
    render(() => h(Select, { ...defaultProps, defaultValue: 'test-1' }))
    await userEvent.click(combobox())
    await userEvent.click(option('test-1'))
    expect(combobox().value).toBe('')
  })

  it('does not allow to deselect option if allowDeselect is false', async () => {
    render(() => h(Select, { ...defaultProps, defaultValue: 'test-1', allowDeselect: false }))
    await userEvent.click(combobox())
    await userEvent.click(option('test-1'))
    expect(combobox().value).toBe('test-1')
  })

  it('supports controlled state', async () => {
    const spy = vi.fn()
    render(() => h(Select, { ...defaultProps, modelValue: 'test-1', onChange: spy }))
    expect(combobox().value).toBe('test-1')
    await userEvent.click(combobox())
    await userEvent.click(option('test-2'))
    expect(combobox().value).toBe('test-1')
    expect(spy).toHaveBeenCalledWith('test-2', { label: 'test-2', value: 'test-2' })
  })

  it('calls onChange with null value and option when selected option is deselected', async () => {
    const spy = vi.fn()
    render(() => h(Select, { ...defaultProps, defaultValue: 'test-1', onChange: spy }))
    await userEvent.click(combobox())
    await userEvent.click(option('test-1'))
    expect(spy).toHaveBeenCalledWith(null, null)
  })

  it('calls onChange with null value and option when clear button is clicked', async () => {
    const spy = vi.fn()
    render(() =>
      h(Select, { ...defaultProps, defaultValue: 'test-1', clearable: true, onChange: spy }),
    )
    await userEvent.click(clearButton()!)
    expect(spy).toHaveBeenCalledWith(null, null)
  })

  it('opens/closes dropdown on input click', async () => {
    render(() => h(Select, defaultProps))
    expect(listbox()).toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).toBe(null)
  })

  it('closes dropdown when focus leaves non-searchable select', async () => {
    render(() => [h(Select, defaultProps), h('button', { type: 'button' }, 'next')])
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)
    await userEvent.tab()
    expect(document.activeElement).toBe(getByRole('button', { name: 'next' }))
    expect(listbox()).toBe(null)
    expect(combobox().getAttribute('aria-expanded')).toBe('false')
  })

  it('does not announce the previously highlighted option when reopened by click', async () => {
    render(() => h(Select, defaultProps))
    const input = combobox()
    await userEvent.click(input)
    await userEvent.keyboard(input, 'ArrowDown')
    expect(input.getAttribute('aria-activedescendant')).toBe(option('test-1').id)
    await userEvent.keyboard(input, 'Escape')
    await userEvent.click(input)
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
  })

  it('commits the highlighted replacement option on Enter', async () => {
    render(() =>
      h(Select, { searchable: true, selectFirstOptionOnChange: true, data: ['Apple', 'Banana'] }),
    )
    const input = combobox()
    await userEvent.click(input)
    await userEvent.type(input, 'a')
    await userEvent.keyboard(input, 'Enter')
    expect(input.value).toBe('Apple')

    input.value = ''
    await userEvent.type(input, 'b')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(option('Banana').hasAttribute('data-combobox-selected')).toBe(true)

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    input.dispatchEvent(enter)
    await nextTick()
    expect(enter.defaultPrevented).toBe(true)
    expect(input.value).toBe('Banana')
  })

  it('keeps dropdown open when option is clicked with mouse in non-searchable select', async () => {
    const spy = vi.fn()
    render(() => h(Select, { ...defaultProps, onChange: spy }))
    await userEvent.click(combobox())
    await userEvent.click(option('test-2'))
    expect(spy).toHaveBeenCalledWith('test-2', expect.objectContaining({ value: 'test-2' }))
    expect(document.activeElement).toBe(combobox())
  })

  it('allows controlling dropdown state with dropdownOpened prop', async () => {
    const { rerender } = render(() => h(Select, { ...defaultProps, dropdownOpened: true }))
    expect(listbox()).not.toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)

    await rerender(() => h(Select, { ...defaultProps, dropdownOpened: false }))
    expect(listbox()).toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).toBe(null)
  })

  it('sets aria-disabled on disabled options', () => {
    render(() =>
      h(Select, {
        ...defaultProps,
        dropdownOpened: true,
        data: [
          { value: 'test-1', label: 'test-1' },
          { value: 'test-2', label: 'test-2', disabled: true },
        ],
      }),
    )
    expect(option('test-1').hasAttribute('aria-disabled')).toBe(false)
    expect(option('test-2').getAttribute('aria-disabled')).toBe('true')
  })

  it('allows searching options with searchable prop', async () => {
    render(() => h(Select, { ...defaultProps, searchable: true }))
    await userEvent.click(combobox())
    await userEvent.type(combobox(), 'test-1')
    expect(option('test-1')).toBeTruthy()
    expect(queryOption('test-2')).toBe(null)
  })

  it('displays nothing found message if no options matched search query', async () => {
    render(() =>
      h(Select, { ...defaultProps, searchable: true, nothingFoundMessage: 'Nothing found' }),
    )
    await userEvent.click(combobox())
    await userEvent.type(combobox(), 'test-3')
    expect(getByText('Nothing found')).toBeTruthy()
  })

  it('does not render group labels whose items were filtered out by search', async () => {
    render(() =>
      h(Select, {
        ...defaultProps,
        searchable: true,
        data: [
          { group: 'Europe', items: ['Germany', 'Georgia'] },
          { group: 'Asia', items: ['Japan', 'China'] },
        ],
      }),
    )
    await userEvent.click(combobox())
    await userEvent.type(combobox(), 'Jap')
    expect(option('Japan')).toBeTruthy()
    expect(queryAllByText('Europe')).toHaveLength(0)
    expect(getByText('Asia')).toBeTruthy()
  })

  it('displays the nothing found message if there is no data', async () => {
    render(() => h(Select, { ...defaultProps, data: [], nothingFoundMessage: 'No data' }))
    await userEvent.click(combobox())
    expect(getByText('No data')).toBeTruthy()
  })

  it('allows controlling search value with searchValue prop', async () => {
    render(() => h(Select, { ...defaultProps, searchable: true, searchValue: 'test-1' }))
    await userEvent.click(combobox())
    expect(option('test-1')).toBeTruthy()
    expect(queryOption('test-2')).toBe(null)
  })

  it('calls onSearchChange when search value changes', async () => {
    const spy = vi.fn()
    render(() => h(Select, { ...defaultProps, searchable: true, onSearchChange: spy }))
    await userEvent.click(combobox())
    await userEvent.type(combobox(), 'test-1')
    expect(spy).toHaveBeenCalledWith('test-1')
  })

  it('sets input value on the hidden input', async () => {
    render(() => h(Select, { ...defaultProps, name: 'test-select' }))
    const hidden = () => document.querySelector<HTMLInputElement>('input[name="test-select"]')!
    expect(hidden().value).toBe('')
    await userEvent.click(combobox())
    await userEvent.click(option('test-1'))
    expect(combobox().value).toBe('test-1')
    expect(hidden().value).toBe('test-1')
  })

  it('allows selecting multiple Selects', async () => {
    render(() => [
      h(Select, { label: 'First', data: ['first-1', 'first-2'] }),
      h(Select, { label: 'Second', data: ['second-1', 'second-2'] }),
    ])

    await userEvent.click(combobox('First'))
    expect(option('first-1')).toBeTruthy()

    await userEvent.click(combobox('Second'))
    expect(option('second-1')).toBeTruthy()
  })

  it('supports dynamically changing data', async () => {
    const data = ref([{ value: '1', label: 'initial-label' }])
    render(() => [
      h(Select, { label: 'First', data: data.value, modelValue: '1' }),
      h(
        'button',
        { type: 'button', onClick: () => (data.value = [{ value: '1', label: 'new-label' }]) },
        'Set Data',
      ),
    ])

    expect(combobox().value).toBe('initial-label')
    await userEvent.click(getByRole('button', { name: 'Set Data' }))
    expect(combobox().value).toBe('new-label')
  })

  it('opens dropdown on focus when openOnFocus is true and searchable', async () => {
    render(() => h(Select, { ...defaultProps, searchable: true, openOnFocus: true }))
    expect(listbox()).toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)
  })

  it('does not open dropdown on focus when openOnFocus is false', async () => {
    render(() => h(Select, { ...defaultProps, searchable: true, openOnFocus: false }))
    await userEvent.tab()
    expect(document.activeElement).toBe(combobox())
    expect(listbox()).toBe(null)
  })

  it('does not open dropdown on focus when openOnFocus is true but not searchable', async () => {
    render(() => h(Select, { ...defaultProps, openOnFocus: true }))
    await userEvent.tab()
    expect(document.activeElement).toBe(combobox())
    expect(listbox()).toBe(null)
  })

  it('does not open the dropdown when readOnly is set', async () => {
    const onDropdownOpen = vi.fn()
    render(() => h(Select, { ...defaultProps, searchable: true, readOnly: true, onDropdownOpen }))
    await userEvent.click(combobox())
    expect(listbox()).toBe(null)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('selects highlighted option on blur when autoSelectOnBlur is true', async () => {
    render(() => h(Select, { ...defaultProps, searchable: true, autoSelectOnBlur: true }))
    await userEvent.click(combobox())
    await userEvent.keyboard(combobox(), 'ArrowDown')
    await userEvent.tab()
    expect(combobox().value).toBe('test-1')
  })

  it('renders loading indicator when loading prop is set', () => {
    const { container } = render(() => h(Select, { ...defaultProps, loading: true }))
    expect(container.querySelector('.mantine-Loader-root')).not.toBe(null)
  })

  it('supports uncontrolled state with numeric values', async () => {
    render(() =>
      h(Select, {
        data: [
          { value: 1, label: 'One' },
          { value: 2, label: 'Two' },
        ],
      }),
    )
    await userEvent.click(combobox())
    await userEvent.click(option('One'))
    expect(combobox().value).toBe('One')
  })

  it('supports controlled state with numeric values', async () => {
    const spy = vi.fn()
    render(() =>
      h(Select, {
        modelValue: 1,
        onChange: spy,
        data: [
          { value: 1, label: 'One' },
          { value: 2, label: 'Two' },
        ],
      }),
    )
    expect(combobox().value).toBe('One')
    await userEvent.click(combobox())
    await userEvent.click(option('Two'))
    expect(spy).toHaveBeenCalledWith(2, { label: 'Two', value: 2 })
  })

  it('allows deselecting option with numeric values', async () => {
    render(() =>
      h(Select, {
        defaultValue: 1,
        data: [
          { value: 1, label: 'One' },
          { value: 2, label: 'Two' },
        ],
      }),
    )
    expect(combobox().value).toBe('One')
    await userEvent.click(combobox())
    await userEvent.click(option('One'))
    expect(combobox().value).toBe('')
  })

  it('inherits classNames and styles from Input defaultProps in theme', () => {
    const theme = {
      components: {
        Input: {
          defaultProps: {
            classNames: { input: 'theme-input-class', wrapper: 'theme-wrapper-class' },
            styles: { input: { color: 'rgb(255, 0, 0)' } },
          },
        },
      },
    }

    render(() => h(Select, defaultProps), theme)
    expect(combobox().classList.contains('theme-input-class')).toBe(true)
    expect(combobox().style.color).toBe('rgb(255, 0, 0)')
  })

  it('displays clear button when clearable is true and value is set', () => {
    render(() => h(Select, { data: ['test-1', 'test-2'], modelValue: 'test-1', clearable: true }))
    expect(clearButton()).not.toBe(null)
  })

  it('does not display clear button when clearable is true and value is null', () => {
    render(() => h(Select, { data: ['test-1', 'test-2'], modelValue: null, clearable: true }))
    expect(clearButton()).toBe(null)
  })

  it('displays clear button when clearable is true and value is false', () => {
    render(() =>
      h(Select, {
        data: [{ value: false, label: 'False option' }],
        modelValue: false,
        clearable: true,
      }),
    )
    expect(clearButton()).not.toBe(null)
  })

  it('displays clear button when clearable is true and value is 0', () => {
    render(() =>
      h(Select, { data: [{ value: 0, label: 'Zero option' }], modelValue: 0, clearable: true }),
    )
    expect(clearButton()).not.toBe(null)
  })

  it('displays clear button when clearable is true and value is an empty string', () => {
    render(() =>
      h(Select, {
        data: [
          { value: '', label: 'Empty' },
          { value: 'test-1', label: 'Test 1' },
        ],
        modelValue: '',
        clearable: true,
      }),
    )
    expect(clearButton()).not.toBe(null)
  })

  it('allows to change controlled search value when value is controlled and selected', async () => {
    const value = ref<string | null>('Angular')
    const searchValue = ref('')

    render(() =>
      h(Select, {
        ...defaultProps,
        modelValue: value.value,
        onChange: (next: string | null) => (value.value = next),
        searchable: true,
        searchValue: searchValue.value,
        onSearchChange: (next: string) => (searchValue.value = next),
        data: ['React', 'Angular', 'Svelte'],
      }),
    )

    await userEvent.click(combobox())
    await fireEvent.input(combobox(), combobox().value.slice(0, -1))
    expect(combobox().value).toBe('Angula')
  })

  describe('external input changes (autofill)', () => {
    const autofillProps = {
      ...defaultProps,
      searchable: true,
      name: 'test-select',
      data: ['Germany', 'Armenia'],
    }

    const hiddenInput = () => document.querySelector<HTMLInputElement>('input[name="test-select"]')!

    it('selects the option with a matching label', async () => {
      render(() => h(Select, autofillProps))
      await externalInputFill(combobox(), 'Germany')
      expect(combobox().value).toBe('Germany')
      expect(hiddenInput().value).toBe('Germany')
    })

    it('ignores label casing and surrounding whitespace when matching', async () => {
      render(() => h(Select, autofillProps))
      await externalInputFill(combobox(), '  gERMANY ')
      expect(combobox().value).toBe('Germany')
      expect(hiddenInput().value).toBe('Germany')
    })

    it('matches options nested in groups', async () => {
      render(() =>
        h(Select, {
          ...autofillProps,
          data: [{ group: 'Europe', items: ['Germany', 'Georgia'] }],
        }),
      )
      await externalInputFill(combobox(), 'Georgia')
      expect(combobox().value).toBe('Georgia')
      expect(hiddenInput().value).toBe('Georgia')
    })

    it('does not display a value that was not selected when the label does not match', async () => {
      render(() => h(Select, autofillProps))
      await externalInputFill(combobox(), 'Georgia')
      expect(combobox().value).toBe('')
      expect(hiddenInput().value).toBe('')
    })

    it('restores the label of the selected option when the label does not match', async () => {
      render(() => h(Select, { ...autofillProps, defaultValue: 'Armenia' }))
      await externalInputFill(combobox(), 'Georgia')
      expect(combobox().value).toBe('Armenia')
      expect(hiddenInput().value).toBe('Armenia')
    })

    it('does not deselect the option when its own label is filled in', async () => {
      render(() => h(Select, { ...autofillProps, defaultValue: 'Armenia', allowDeselect: true }))
      await externalInputFill(combobox(), 'Armenia')
      expect(combobox().value).toBe('Armenia')
      expect(hiddenInput().value).toBe('Armenia')
    })

    it('does not select anything when several options share the filled in label', async () => {
      render(() =>
        h(Select, {
          ...autofillProps,
          data: [
            { value: '1', label: 'John Smith' },
            { value: '2', label: 'John Smith' },
          ],
        }),
      )

      await externalInputFill(combobox(), 'John Smith')
      expect(combobox().value).toBe('')
      expect(hiddenInput().value).toBe('')
    })

    it('does not select disabled options', async () => {
      render(() =>
        h(Select, {
          ...autofillProps,
          data: [{ value: 'Germany', label: 'Germany', disabled: true }],
        }),
      )
      await externalInputFill(combobox(), 'Germany')
      expect(combobox().value).toBe('')
      expect(hiddenInput().value).toBe('')
    })

    it('calls onChange with the matched option', async () => {
      const spy = vi.fn()
      render(() => h(Select, { ...autofillProps, onChange: spy }))
      await externalInputFill(combobox(), 'Germany')
      expect(spy).toHaveBeenCalledWith('Germany', { value: 'Germany', label: 'Germany' })
    })

    it('does not call onChange when the label does not match', async () => {
      const spy = vi.fn()
      render(() => h(Select, { ...autofillProps, onChange: spy }))
      await externalInputFill(combobox(), 'Georgia')
      expect(spy).not.toHaveBeenCalled()
    })

    it('does not call onSearchChange with the filled in value when the label does not match', async () => {
      const spy = vi.fn()
      render(() => h(Select, { ...autofillProps, onSearchChange: spy }))
      await externalInputFill(combobox(), 'Georgia')
      expect(spy).not.toHaveBeenCalledWith('Georgia')
    })

    it('does not open the dropdown', async () => {
      render(() => h(Select, autofillProps))
      await externalInputFill(combobox(), 'Georgia')
      expect(queryAllByRole('option')).toHaveLength(0)
    })

    it('does not display phantom text in a non-searchable Select', async () => {
      render(() => h(Select, { ...autofillProps, searchable: false }))
      await externalInputFill(combobox(), 'Georgia')
      expect(combobox().value).toBe('')
      expect(hiddenInput().value).toBe('')
    })

    it('does not change the value of a readOnly Select', async () => {
      render(() => h(Select, { ...autofillProps, readOnly: true, defaultValue: 'Armenia' }))
      await externalInputFill(combobox(), 'Germany')
      expect(combobox().value).toBe('Armenia')
      expect(hiddenInput().value).toBe('Armenia')
    })

    it('does not interfere with typing', async () => {
      render(() => h(Select, autofillProps))
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'Germ')
      expect(combobox().value).toBe('Germ')
      expect(option('Germany')).toBeTruthy()
      expect(queryOption('Armenia')).toBe(null)
      expect(hiddenInput().value).toBe('')
    })
  })

  it('links listbox to the rendered label with aria-labelledby', async () => {
    const { rerender } = render(() =>
      h(Select, { label: 'Test label', data: ['test-1', 'test-2'], dropdownOpened: true }),
    )
    expect(accessibleName(listbox()!)).toBe('Test label')

    await rerender(() =>
      h(Select, {
        label: 'Test label',
        labelProps: { id: 'custom-label-id' },
        data: ['test-1', 'test-2'],
        dropdownOpened: true,
      }),
    )
    expect(listbox()!.getAttribute('aria-labelledby')).toBe('custom-label-id')
    expect(accessibleName(listbox()!)).toBe('Test label')
  })

  it('does not reference label in aria-labelledby when label is excluded from inputWrapperOrder', () => {
    render(() =>
      h(Select, {
        label: 'Test label',
        'aria-label': 'Test aria-label',
        inputWrapperOrder: ['input'],
        data: ['test-1', 'test-2'],
        dropdownOpened: true,
      }),
    )
    expect(listbox()!.hasAttribute('aria-labelledby')).toBe(false)
    expect(accessibleName(listbox()!)).toBe('Test aria-label')
  })

  describe('Vue-specific behavior', () => {
    const input = (container: Element) =>
      container.querySelector('input:not([type="hidden"])') as HTMLInputElement
    const hidden = (container: Element) =>
      container.querySelector('input[type="hidden"]') as HTMLInputElement

    it('renders Mantine Combobox chevron as default right section', () => {
      const { container } = render(() => h(Select, { data: ['React'] }))
      const chevron = container.querySelector('.mantine-ComboboxChevron-chevron') as HTMLElement

      expect(chevron).not.toBe(null)
      expect(chevron.getAttribute('style')).toContain('--combobox-chevron-size')
    })

    it('filters searchable options and restores selected label on blur', async () => {
      const { container } = render(() =>
        h(Select, {
          data: ['Apple', 'Banana', 'Apricot'],
          defaultValue: 'Banana',
          searchable: true,
        }),
      )
      input(container).focus()
      await fireEvent.input(input(container), 'ap')
      expect(queryAllByRole('option')).toHaveLength(2)
      expect(option('Apple')).toBeTruthy()
      expect(option('Apricot')).toBeTruthy()

      await fireEvent.blur(input(container))
      expect(input(container).value).toBe('Banana')
    })

    it('supports v-model and the clear button', async () => {
      const value = ref<string | null>('Vue')
      const { container } = render(() =>
        h(Select, {
          data: ['Vue', 'React'],
          modelValue: value.value,
          'onUpdate:modelValue': (next: string | null) => (value.value = next),
          clearable: true,
        }),
      )

      await userEvent.click(clearButton()!)
      expect(value.value).toBeNull()
      expect(hidden(container).value).toBe('')
    })

    it('empties the input and drops the clear button on the same tick', async () => {
      const { container } = render(() =>
        h(Select, { data: ['Vue', 'React'], defaultValue: 'Vue', clearable: true }),
      )

      await fireEvent.dispatch(input(container), new FocusEvent('focus'))
      await fireEvent.blur(input(container))
      await fireEvent.click(clearButton()!)

      expect(input(container).value).toBe('')
      expect(hidden(container).value).toBe('')
      expect(clearButton()).toBe(null)
    })

    it('hides the dropdown of a disabled input', async () => {
      const { container } = render(() => h(Select, { data: ['One'], disabled: true }))
      await fireEvent.click(input(container))
      await nextTick()
      expect(listbox()).toBe(null)
    })
  })
})
