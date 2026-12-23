import { describe, expect, it, vi } from 'vitest'
import {
  fireEvent,
  getAllByRole,
  getByPlaceholderText,
  getByRole,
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
  it('opens dropdown on country button click', async () => {
    await renderPhone(testProps)
    expect(queryAllByRole('listbox')).toHaveLength(0)
    await openCountries()
    expect(getByRole('listbox')).toBeTruthy()
  })

  it.each([
    { searchable: true, withinPortal: true },
    { searchable: true, withinPortal: false },
    { searchable: false, withinPortal: true },
    { searchable: false, withinPortal: false },
  ])(
    'toggles the country dropdown once per click (searchable=$searchable, withinPortal=$withinPortal)',
    async ({ searchable, withinPortal }) => {
      const onDropdownOpen = vi.fn()
      const onDropdownClose = vi.fn()
      await renderPhone({
        ...testProps,
        searchable,
        comboboxProps: { withinPortal, clickOutsideCapture: true },
        onDropdownOpen,
        onDropdownClose,
      })
      const button = countryButton(/United States/)

      await userEvent.click(button)
      await flush()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(onDropdownOpen).toHaveBeenCalledTimes(1)

      await fireEvent.mouseDown(button)
      await flush()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(onDropdownClose).not.toHaveBeenCalled()

      await fireEvent.mouseUp(button)
      await fireEvent.click(button)
      await flush()
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(queryAllByRole('listbox')).toHaveLength(0)
      expect(onDropdownClose).toHaveBeenCalledTimes(1)
      expect(onDropdownOpen).toHaveBeenCalledTimes(1)

      await userEvent.click(button)
      await flush()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(onDropdownOpen).toHaveBeenCalledTimes(2)

      await userEvent.click(document.body)
      await flush()
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(onDropdownClose).toHaveBeenCalledTimes(2)
    },
  )

  it('does not dismiss the dropdown on touchstart inside the country button', async () => {
    const onDropdownClose = vi.fn()
    await renderPhone({ ...testProps, onDropdownClose })
    const button = countryButton(/United States/)

    await userEvent.click(button)
    await flush()
    await fireEvent.dispatch(button, new Event('touchstart', { bubbles: true }))
    await flush()
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(onDropdownClose).not.toHaveBeenCalled()

    await fireEvent.dispatch(button, new Event('touchend', { bubbles: true }))
    await fireEvent.click(button)
    await flush()
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(onDropdownClose).toHaveBeenCalledTimes(1)
  })

  it('selects country from dropdown', async () => {
    await renderPhone({ ...testProps, onlyCountries: ['us', 'gb'] })
    await openCountries()
    await pickCountry(/United Kingdom/)
    expect(countryButton(/United Kingdom/).textContent).toContain('GB')
  })

  it('calls onCountryChange when country is selected', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({ ...testProps, onlyCountries: ['us', 'gb'], onCountryChange })
    await openCountries()
    await pickCountry(/United Kingdom/)
    expect(onCountryChange).toHaveBeenCalledWith(
      expect.objectContaining({ iso2: 'gb', dialCode: '44' }),
    )
  })

  it('filters dropdown with onlyCountries', async () => {
    await renderPhone({ ...testProps, onlyCountries: ['us', 'gb', 'de'] })
    await openCountries()
    expect(getAllByRole('option')).toHaveLength(3)
  })

  it('excludes countries with excludeCountries', async () => {
    await renderPhone({ ...testProps, onlyCountries: ['us', 'gb', 'de'], excludeCountries: ['de'] })
    await openCountries()
    expect(getAllByRole('option')).toHaveLength(2)
    expect(queryAllByRole('option', { name: /Germany/ })).toHaveLength(0)
  })

  it('shows preferred countries at the top with separator', async () => {
    await renderPhone({
      ...testProps,
      onlyCountries: ['us', 'gb', 'de', 'fr'],
      preferredCountries: ['gb', 'de'],
    })
    await openCountries()
    const options = getAllByRole('option')
    expect(options[0].getAttribute('value')).toBe('gb')
    expect(options[1].getAttribute('value')).toBe('de')
  })

  it('supports search in country dropdown', async () => {
    await renderPhone(testProps)
    await openCountries()
    await userEvent.type(getByPlaceholderText('Search countries'), 'Germany')
    await flush()
    const options = getAllByRole('option')
    expect(options.length).toBeGreaterThanOrEqual(1)
    expect(options[0].getAttribute('value')).toBe('de')
  })

  it('selects the first filtered option on Enter after typing in search', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({ ...testProps, onCountryChange })
    await openCountries()
    const search = getByPlaceholderText('Search countries') as HTMLInputElement
    await userEvent.type(search, 'germ')
    await flush()
    await pressKey('Enter', search)
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'de' }))
    expect(countryButton(/Germany/)).toBeTruthy()
    expect(queryAllByRole('listbox')).toHaveLength(0)
  })

  it('hides search when searchable is false', async () => {
    await renderPhone({ ...testProps, searchable: false })
    await openCountries()
    expect(document.querySelector('[placeholder="Search countries"]')).toBe(null)
  })

  it('applies classNames to component parts', async () => {
    await renderPhone({ ...testProps, classNames: { countryButton: 'custom-country-button' } })
    expect(countryButton(/United States/).classList.contains('custom-country-button')).toBe(true)
  })

  it('disables country button when disabled', async () => {
    await renderPhone({ ...testProps, disabled: true })
    expect((countryButton(/United States/) as HTMLButtonElement).disabled).toBe(true)
  })

  it('disables country button when readOnly', async () => {
    await renderPhone({ ...testProps, readOnly: true })
    expect((countryButton(/United States/) as HTMLButtonElement).disabled).toBe(true)
  })

  it('updates dial code in input when country changes', async () => {
    await renderPhone({ ...testProps, defaultCountry: 'us', onlyCountries: ['us', 'gb'] })
    await openCountries()
    await pickCountry(/United Kingdom/)
    expect(textbox().value).toContain('+44')
  })

  it('auto-detects country from typed dial code when withCountryAutoDetect is enabled', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({
      ...testProps,
      defaultCountry: 'us',
      withCountryAutoDetect: true,
      onCountryChange,
    })
    await change(textbox(), '+442071234567')
    expect(countryButton(/United Kingdom/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(
      expect.objectContaining({ iso2: 'gb', dialCode: '44' }),
    )
  })

  it('detects country from a pasted international number without withCountryAutoDetect', async () => {
    const onChange = vi.fn()
    const onCountryChange = vi.fn()
    await renderPhone({ ...testProps, defaultCountry: 'us', onChange, onCountryChange })
    await change(textbox(), '+442071234567')
    expect(countryButton(/United Kingdom/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'gb' }))
    expect(onChange).toHaveBeenLastCalledWith('+442071234567', {
      formattedValue: '+44 2071 234567',
      country: expect.objectContaining({ iso2: 'gb', dialCode: '44' }),
    })
  })

  it('detects country while typing an international number without withCountryAutoDetect', async () => {
    const onChange = vi.fn()
    await renderPhone({ ...testProps, defaultCountry: 'us', onChange })
    const input = textbox()
    await clear(input)
    await typeText(input, '+442071234567')
    expect(countryButton(/United Kingdom/)).toBeTruthy()
    expect(input.value).toBe('+44 2071 234567')
    expect(onChange).toHaveBeenLastCalledWith('+442071234567', {
      formattedValue: '+44 2071 234567',
      country: expect.objectContaining({ iso2: 'gb' }),
    })
  })

  it('keeps a lone plus and an unmatched dial code as typed without withCountryAutoDetect', async () => {
    const onChange = vi.fn()
    const onCountryChange = vi.fn()
    await renderPhone({ ...testProps, defaultCountry: 'us', onChange, onCountryChange })
    const input = textbox()

    await clear(input)
    expect(onChange).toHaveBeenLastCalledWith('', expect.anything())

    await typeText(input, '+')
    expect(input.value).toBe('+')
    expect(onChange).toHaveBeenLastCalledWith('+', expect.anything())

    await typeText(input, '4')
    expect(input.value).toBe('+4')
    expect(onChange).toHaveBeenLastCalledWith('+4', expect.anything())
    expect(countryButton(/United States/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })

  it('keeps selected country when national digits are typed without withCountryAutoDetect', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({ ...testProps, defaultCountry: 'us', onCountryChange })
    await typeText(textbox(), '2045551234')
    expect(countryButton(/United States/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })

  it('does not switch country on area code without withCountryAutoDetect', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({ ...testProps, defaultCountry: 'us', onCountryChange })
    await change(textbox(), '+12045551234')
    expect(countryButton(/United States/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })

  it('auto-detects a country sharing the dial code when its area code is typed', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({
      ...testProps,
      defaultCountry: 'us',
      withCountryAutoDetect: true,
      onCountryChange,
    })
    await change(textbox(), '+12045551234')
    expect(countryButton(/Canada/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'ca' }))
  })

  it('keeps selected country sharing the dial code when no area code matches', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({
      ...testProps,
      defaultCountry: 'ca',
      withCountryAutoDetect: true,
      onCountryChange,
    })
    await change(textbox(), '+15')
    expect(countryButton(/Canada/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })

  it('re-guesses country from controlled value when onlyCountries changes', async () => {
    const { setProps } = await renderReactive({
      ...testProps,
      modelValue: '+442071234567',
      onlyCountries: ['us'],
      onChange: vi.fn(),
    })
    expect(countryButton(/United States/)).toBeTruthy()

    await setProps({
      ...testProps,
      modelValue: '+442071234567',
      onlyCountries: ['us', 'gb'],
      onChange: vi.fn(),
    })
    expect(countryButton(/United Kingdom/)).toBeTruthy()
  })

  it('calls onCountryChange when controlled value switches to another dial code', async () => {
    const onCountryChange = vi.fn()
    const { setProps } = await renderReactive({
      ...testProps,
      modelValue: '+12025551234',
      onChange: vi.fn(),
      onCountryChange,
    })
    expect(onCountryChange).not.toHaveBeenCalled()

    await setProps({
      ...testProps,
      modelValue: '+442071234567',
      onChange: vi.fn(),
      onCountryChange,
    })
    expect(onCountryChange).toHaveBeenCalledTimes(1)
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'gb' }))
  })

  it('does not call onCountryChange when controlled value keeps the same dial code without area match', async () => {
    const onCountryChange = vi.fn()
    const { setProps } = await renderReactive({
      ...testProps,
      modelValue: '+1204',
      onChange: vi.fn(),
      onCountryChange,
    })
    expect(countryButton(/Canada/)).toBeTruthy()

    await setProps({
      ...testProps,
      modelValue: '+15551234567',
      onChange: vi.fn(),
      onCountryChange,
    })
    expect(countryButton(/Canada/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })

  it('does not re-detect country from the component own onChange echo in controlled mode', async () => {
    const onCountryChange = vi.fn()
    await renderControlled('+1', { ...testProps, defaultCountry: 'us', onCountryChange })
    await typeText(textbox(), '4165550199')
    expect(textbox().value).toBe('+1 (416) 555-0199')
    expect(countryButton(/United States/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })

  it('auto-detects a different dial code after a country was picked from the dropdown', async () => {
    const onChange = vi.fn()
    await renderPhone({
      ...testProps,
      withCountryAutoDetect: true,
      onlyCountries: ['us', 'gb', 'ca'],
      onChange,
    })

    await openCountries()
    await pickCountry(/United Kingdom/)
    expect(countryButton(/United Kingdom/)).toBeTruthy()

    await change(textbox(), '+12025551234')
    expect(countryButton(/United States/)).toBeTruthy()
    expect(onChange).toHaveBeenLastCalledWith('+12025551234', expect.anything())
  })

  it('keeps the lock when national digits are typed with international false', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({
      ...testProps,
      international: false,
      withCountryAutoDetect: true,
      onlyCountries: ['us', 'ca', 'eg'],
      onCountryChange,
    })

    await openCountries()
    await pickCountry(/United States/)
    onCountryChange.mockClear()

    await change(textbox(), '2045551234')
    expect(countryButton(/United States/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })

  it('keeps the selected country for national input with auto-detection enabled', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'us',
      international: false,
      withCountryAutoDetect: true,
      onChange,
    })
    await change(textbox(), '2025551234')
    expect(onChange).toHaveBeenLastCalledWith(
      '+12025551234',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'us' }) }),
    )
  })

  it('keeps the picked country on an area code match while locked', async () => {
    const onCountryChange = vi.fn()
    await renderPhone({
      ...testProps,
      withCountryAutoDetect: true,
      onlyCountries: ['us', 'gb', 'ca'],
      onCountryChange,
    })

    await openCountries()
    await pickCountry(/United States/)
    onCountryChange.mockClear()

    await change(textbox(), '+12045551234')
    expect(countryButton(/United States/)).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
  })
})
