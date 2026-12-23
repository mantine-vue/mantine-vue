import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  getAllByRole,
  getByPlaceholderText,
  getByRole,
  getByText,
  queryAllByRole,
  userEvent,
} from '@mantine-vue-tests/core'
import {
  testProps,
  flush,
  renderPhone,
  renderReactive,
  renderControlled,
  textbox,
  countryButton,
  change,
  pressKey,
  typeText,
  clear,
  openCountries,
  pickCountry,
} from './__tests__/phone-input-helpers'

describe('@mantine-vue/core/PhoneInput', () => {
  it('matches localized labels from getCountryLabel in search', async () => {
    const labels: Record<string, string> = { us: 'Estados Unidos', gb: 'Reino Unido' }
    await renderPhone({
      ...testProps,
      onlyCountries: ['us', 'gb', 'de'],
      getCountryLabel: (country: any) => labels[country.iso2] ?? country.name,
    })

    await openCountries(/^Estados Unidos$/)
    await userEvent.type(getByPlaceholderText('Search countries'), 'reino')
    await flush()

    const options = getAllByRole('option')
    expect(options).toHaveLength(1)
    expect(options[0].getAttribute('value')).toBe('gb')
  })

  it('renders searchPlaceholder and selectCountryLabel', async () => {
    await renderPhone({
      label: 'Phone',
      searchPlaceholder: 'Buscar países',
      selectCountryLabel: 'Seleccionar país',
    })
    await openCountries(/^Seleccionar país$/)
    expect(getByPlaceholderText('Buscar países')).toBeTruthy()
  })

  it('renders renderFlag output in the country button and in options', async () => {
    await renderPhone({
      ...testProps,
      onlyCountries: ['us', 'gb'],
      renderFlag: (country: any) => h('span', { 'data-testid': `flag-${country?.iso2 ?? 'none'}` }),
    })

    const button = countryButton(/United States/)
    expect(button.querySelector('[data-testid="flag-us"]')).not.toBe(null)
    expect(button.textContent).not.toContain('US')

    await userEvent.click(button)
    await flush()
    const options = getAllByRole('option')
    expect(options[0].querySelector('[data-testid="flag-us"]')).not.toBe(null)
    expect(options[1].querySelector('[data-testid="flag-gb"]')).not.toBe(null)
  })

  it('renders no flag when renderFlag returns null', async () => {
    const { container } = await renderPhone({ ...testProps, renderFlag: () => null })
    const button = countryButton(/United States/)
    expect(button.textContent).not.toContain('US')
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })

  it('auto-detects country from typed dial code when international is false', async () => {
    const onChange = vi.fn()
    const onCountryChange = vi.fn()
    await renderPhone({
      ...testProps,
      international: false,
      withCountryAutoDetect: true,
      onChange,
      onCountryChange,
    })

    const input = textbox()
    await change(input, '+44')

    expect(countryButton(/United Kingdom/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'gb' }))
    expect(onChange).toHaveBeenLastCalledWith('+44', expect.anything())
    expect(input.value).toBe('')
  })

  it('does not display dial code prefix when international is false', async () => {
    const onChange = vi.fn()
    await renderPhone({ ...testProps, international: false, onChange })

    const input = textbox()
    await typeText(input, '2025551234')

    expect(input.value).not.toContain('+1')
    expect(onChange).toHaveBeenLastCalledWith(
      '+12025551234',
      expect.objectContaining({ formattedValue: expect.any(String) }),
    )
  })

  it('keeps cursor after inserted digit when international is false', async () => {
    await renderPhone({ ...testProps, international: false, defaultValue: '+12025551234' })
    const input = textbox()
    expect(input.value).toBe('(202) 555-1234')

    await change(input, '(2092) 555-1234', 4)
    await flush()

    expect(input.value).toBe('(209) 255-5123')
    expect(input.selectionStart).toBe(4)
  })

  it('keeps cursor after digit inserted at the start of a short national value', async () => {
    await renderPhone({ ...testProps, international: false, defaultValue: '+12' })
    const input = textbox()
    expect(input.value).toBe('(2')

    await change(input, '9(2', 1)
    await flush()

    expect(input.value).toBe('(92')
    expect(input.selectionStart).toBe(2)
  })

  it('sets aria-expanded and aria-controls on country button', async () => {
    await renderPhone({ ...testProps, onlyCountries: ['us', 'gb'] })
    const button = countryButton(/United States/)
    expect(button.getAttribute('aria-haspopup')).toBe('listbox')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.hasAttribute('aria-controls')).toBe(false)

    await userEvent.click(button)
    await flush()
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.getAttribute('aria-controls')).toBe(getByRole('listbox').id)
  })

  it('places cursor at the start of national digits after country change when international is false', async () => {
    await renderPhone({
      ...testProps,
      international: false,
      onlyCountries: ['us', 'gb'],
      defaultValue: '+12025551234',
    })
    await openCountries()
    await pickCountry(/United Kingdom/)
    await flush()

    const input = textbox()
    expect(input.value).not.toContain('+44')
    expect(input.selectionStart).toBe(0)
  })

  it('forwards autoComplete to the input', async () => {
    await renderPhone({ ...testProps, autoComplete: 'tel' })
    expect(textbox().getAttribute('autocomplete')).toBe('tel')
  })

  it('moves focus to the input when non-searchable dropdown is opened from country button', async () => {
    await renderPhone({ ...testProps, searchable: false, onlyCountries: ['us', 'gb'] })
    await openCountries()
    expect(document.activeElement).toBe(textbox())

    await pressKey('ArrowDown')
    await pressKey('ArrowDown')
    await pressKey('Enter')
    expect(countryButton(/United Kingdom/)).toBeTruthy()
    expect(queryAllByRole('listbox')).toHaveLength(0)
  })

  it('does not open the country list on ArrowDown or ArrowUp in the phone input', async () => {
    const onDropdownOpen = vi.fn()
    await renderPhone({ ...testProps, onDropdownOpen })
    const input = textbox()
    await userEvent.click(input)

    await pressKey('ArrowDown')
    expect(queryAllByRole('listbox')).toHaveLength(0)
    expect(queryAllByRole('option')).toHaveLength(0)
    expect(input.hasAttribute('aria-haspopup')).toBe(false)
    expect(input.hasAttribute('aria-controls')).toBe(false)
    expect(countryButton(/United States/).getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(input)

    await pressKey('ArrowUp')
    expect(queryAllByRole('listbox')).toHaveLength(0)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('supports keyboard navigation in non-searchable list opened from country button', async () => {
    await renderPhone({ ...testProps, searchable: false, onlyCountries: ['us', 'gb', 'ca'] })
    const input = textbox()
    await openCountries()

    await pressKey('ArrowDown')
    await pressKey('ArrowDown')
    await pressKey('ArrowUp')
    const selected = getByRole('option', { name: /United States/ })
    expect(selected.hasAttribute('data-combobox-selected')).toBe(true)
    expect(input.getAttribute('aria-activedescendant')).toBe(selected.id)
    expect(input.getAttribute('aria-controls')).toBe(getByRole('listbox').id)
    expect(input.hasAttribute('aria-haspopup')).toBe(false)

    await pressKey('Escape')
    expect(queryAllByRole('listbox')).toHaveLength(0)
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    expect(input.hasAttribute('aria-controls')).toBe(false)
    expect(countryButton(/United States/)).toBeTruthy()
  })

  it('selects option with ArrowDown and Enter in search after opening from country button', async () => {
    await renderPhone({ ...testProps, onlyCountries: ['us', 'gb'] })
    await openCountries()
    expect(document.activeElement).toBe(getByPlaceholderText('Search countries'))

    await pressKey('ArrowDown')
    await pressKey('ArrowDown')
    await pressKey('Enter')
    expect(countryButton(/United Kingdom/)).toBeTruthy()
  })

  it('updates button when controlled value changes via rerender', async () => {
    const { setProps } = await renderReactive({
      ...testProps,
      modelValue: '+12025551234',
      onChange: vi.fn(),
    })
    expect(countryButton(/United States/)).toBeTruthy()

    await setProps({ ...testProps, modelValue: '+442071234567', onChange: vi.fn() })
    expect(countryButton(/United Kingdom/)).toBeTruthy()
  })

  it('infers country from defaultValue instead of defaultCountry', async () => {
    await renderPhone({ ...testProps, defaultValue: '+442071234567', defaultCountry: 'us' })
    expect(countryButton(/United Kingdom/)).toBeTruthy()
  })

  it('emits an empty value when input is cleared without withCountryAutoDetect', async () => {
    const onChange = vi.fn()
    await renderPhone({ ...testProps, onChange })

    const input = textbox()
    await typeText(input, '2025551234')
    await clear(input)

    expect(onChange).toHaveBeenLastCalledWith('', {
      formattedValue: '',
      country: expect.objectContaining({ iso2: 'us' }),
    })
    expect(input.value).toBe('')
  })

  it('keeps a controlled input empty after clearing its national digits', async () => {
    await renderControlled('+79991234567', { defaultCountry: 'ru' })
    const input = textbox()
    await clear(input)

    expect(input.value).toBe('')
    expect(countryButton(/Russia/)).toBeTruthy()
  })

  it('calls onChange with empty string when input is cleared with withCountryAutoDetect', async () => {
    const onChange = vi.fn()
    await renderPhone({ ...testProps, withCountryAutoDetect: true, onChange })

    const input = textbox()
    await typeText(input, '2025551234')
    await clear(input)

    expect(onChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'us' }) }),
    )
  })

  it('clamps raw value to mask length when too many digits are typed', async () => {
    const onChange = vi.fn()
    await renderPhone({ ...testProps, onChange })

    await typeText(textbox(), '20255512349999')

    const rawValue: string = onChange.mock.calls.at(-1)![0]
    const digits = rawValue.replace(/\D/g, '')
    expect(digits.length).toBeLessThanOrEqual(11)
  })

  it('renders listbox immediately when dropdownOpened is set', async () => {
    await renderPhone({ ...testProps, dropdownOpened: true })
    expect(getByRole('listbox')).toBeTruthy()
  })

  it('calls onDropdownOpen and onDropdownClose', async () => {
    const onDropdownOpen = vi.fn()
    const onDropdownClose = vi.fn()
    await renderPhone({
      ...testProps,
      onlyCountries: ['us', 'gb'],
      onDropdownOpen,
      onDropdownClose,
    })

    await openCountries()
    expect(onDropdownOpen).toHaveBeenCalled()

    await pickCountry(/United Kingdom/)
    expect(onDropdownClose).toHaveBeenCalled()
  })

  it('renders custom content with renderCountryOption', async () => {
    await renderPhone({
      ...testProps,
      onlyCountries: ['us', 'gb'],
      renderCountryOption: (country: any) =>
        h('span', { 'data-testid': 'custom-option' }, `Custom-${country.iso2}`),
    })

    await openCountries()

    expect(getByText('Custom-us')).toBeTruthy()
    expect(getByText('Custom-gb')).toBeTruthy()
  })

  it('renders combobox chevron when withChevron is true', async () => {
    const { container, setProps } = await renderReactive(testProps)
    expect(container.querySelector('[data-combobox-chevron]')).toBe(null)

    await setProps({ ...testProps, withChevron: true })
    expect(container.querySelector('[data-combobox-chevron]')).not.toBe(null)
  })

  describe('Vue-specific behavior', () => {
    /** Renders `PhoneInput` with `defaultCountry="us"` and the given props. */
    const render = (props: Record<string, any> = {}) =>
      renderPhone({ defaultCountry: 'us', ...props })
    const input = () => document.querySelector<HTMLInputElement>('input[type="tel"]')!
    const countryButton = () => document.querySelector<HTMLButtonElement>('button[aria-haspopup]')!

    it('renders nothing found message', async () => {
      await render({ nothingFoundMessage: 'Nothing found' })
      countryButton().click()
      await flush()
      const search = document.querySelector<HTMLInputElement>(
        'input[placeholder="Search countries"]',
      )!
      search.value = 'zzzz'
      search.dispatchEvent(new Event('input', { bubbles: true }))
      await flush()
      expect(document.body.textContent).toContain('Nothing found')
    })
    it('moves the selection over formatting characters on Backspace', async () => {
      await render({ defaultCountry: 'by', defaultValue: '+3755' })
      const element = input()
      element.focus()
      expect(element.value).toBe('+375 (5')
      element.setSelectionRange(6, 6)
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
      expect(element.selectionStart).toBe(3)
      expect(element.selectionEnd).toBe(6)
    })
  })
})
