import { describe, expect, it, vi } from 'vitest'
import {
  renderPhone,
  renderReactive,
  renderControlled,
  textbox,
  countryButton,
  change,
  typeText,
  openCountries,
  pickCountry,
} from './__tests__/phone-input-helpers'

describe('@mantine-vue/core/PhoneInput', () => {
  it('normalizes pasted national numbers with trunk prefixes', async () => {
    const onChange = vi.fn()
    const { setProps } = await renderReactive({ defaultCountry: 'ru', onChange })

    await change(textbox(), '8 (999) 123-45-67')
    expect(onChange).toHaveBeenLastCalledWith(
      '+79991234567',
      expect.objectContaining({ formattedValue: '+7 (999) 123-45-67' }),
    )

    await setProps({ defaultCountry: 'gb', onChange, key: 'gb' })
    await change(textbox(), '020 7946 0958')
    expect(onChange).toHaveBeenLastCalledWith(
      '+442079460958',
      expect.objectContaining({ formattedValue: '+44 2079 460958' }),
    )
  })

  it('normalizes a zero-prefix number while typing', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'gb', onChange })
    await typeText(textbox(), '02079460958')
    expect(onChange).toHaveBeenLastCalledWith('+442079460958', expect.anything())
  })

  it('preserves leading national digits on subsequent edits in national mode', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      international: false,
      defaultValue: '+78001234567',
      onChange,
    })
    await change(textbox(), '(800) 123-45-68')
    expect(onChange).toHaveBeenLastCalledWith('+78001234568', expect.anything())
  })

  it('preserves an international Russian number with a leading 8 on subsequent edits', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', onChange })
    const input = textbox()

    await change(input, '+78121234567')
    expect(onChange).toHaveBeenLastCalledWith('+78121234567', expect.anything())

    await change(input, '+7 (812) 123-45-68')
    expect(onChange).toHaveBeenLastCalledWith('+78121234568', expect.anything())
  })

  it('preserves a legitimate leading 8 while typing an international number', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', onChange })
    await typeText(textbox(), '8121234567')
    expect(onChange).toHaveBeenLastCalledWith('+78121234567', expect.anything())
  })

  it('does not remove a valid leading 8 when another digit is added to a complete number', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', defaultValue: '+78121234567', onChange })
    await change(textbox(), '+7 (812) 123-45-678')
    expect(onChange).toHaveBeenLastCalledWith('+78121234567', expect.anything())
  })

  it('preserves a valid leading 8 when a digit is inserted into a complete number', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', defaultValue: '+78121234567', onChange })
    await change(textbox(), '+7 (812) 9123-45-67')
    expect(onChange).toHaveBeenLastCalledWith('+78129123456', expect.anything())
  })

  it('preserves a valid leading 8 when multiple digits are inserted into a complete number', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', defaultValue: '+78121234567', onChange })
    await change(textbox(), '+7 (812) 99123-45-67')
    expect(onChange).toHaveBeenLastCalledWith('+78129912345', expect.anything())
  })

  it('preserves a typed Russian area code starting with 8 when the mask is full', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', defaultValue: '', onChange })
    const input = textbox()
    await typeText(input, '+78431234567')
    await typeText(input, '8')
    expect(onChange).toHaveBeenLastCalledWith('+78431234567', expect.anything())
  })

  it('does not strip a legitimate Russian 879 area code when the mask is full', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', defaultValue: '', onChange })
    const input = textbox()
    await typeText(input, '+78793123456')
    await typeText(input, '7')
    expect(onChange).toHaveBeenLastCalledWith('+78793123456', expect.anything())
  })

  it('normalizes a national number pasted after the displayed dial code', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', onChange })
    await change(textbox(), '+7 89991234567')
    expect(onChange).toHaveBeenLastCalledWith('+79991234567', expect.anything())
  })

  it.each([true, false])(
    'normalizes a national number pasted over an existing value (international=%s)',
    async (international) => {
      const onChange = vi.fn()
      await renderPhone({
        defaultCountry: 'ru',
        defaultValue: '+79991234567',
        international,
        onChange,
      })
      await change(textbox(), '89991234567')
      expect(onChange).toHaveBeenLastCalledWith('+79991234567', expect.anything())
    },
  )

  it('detects an explicit foreign dial code when its first digit matches the national prefix', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', withCountryAutoDetect: true, onChange })
    await change(textbox(), '+8613812345678')
    expect(onChange).toHaveBeenLastCalledWith(
      '+8613812345678',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'cn' }) }),
    )
    expect(countryButton(/China/)).toBeTruthy()
  })

  it('still normalizes a Russian trunk prefix with country auto-detection enabled', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', withCountryAutoDetect: true, onChange })
    await change(textbox(), '89991234567')
    expect(onChange).toHaveBeenLastCalledWith(
      '+79991234567',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'ru' }) }),
    )
  })

  it('uses the default country detection when resolveCountry returns undefined', async () => {
    await renderPhone({
      defaultValue: '+79991234567',
      resolveCountry: () => undefined,
      onlyCountries: ['ru', 'kz'],
    })
    expect(countryButton(/Russia/)).toBeTruthy()
  })

  it('uses resolveCountry to choose among countries sharing a dial code', async () => {
    const resolveCountry = vi.fn(() => 'kz')
    await renderPhone({ defaultValue: '+79991234567', resolveCountry, onlyCountries: ['ru', 'kz'] })
    expect(countryButton(/Kazakhstan/)).toBeTruthy()
    expect(resolveCountry).toHaveBeenCalledWith(
      '+79991234567',
      expect.arrayContaining([
        expect.objectContaining({ iso2: 'ru' }),
        expect.objectContaining({ iso2: 'kz' }),
      ]),
    )
  })

  it('ignores a resolved country that is not among the detected dial-code candidates', async () => {
    await renderPhone({
      defaultValue: '+79991234567',
      resolveCountry: () => 'gb',
      onlyCountries: ['ru', 'kz', 'gb'],
    })
    expect(countryButton(/Russia/)).toBeTruthy()
  })

  it('re-resolves a controlled value when its shared-dial-code preference changes', async () => {
    const onCountryChange = vi.fn()
    const { setProps } = await renderReactive({
      modelValue: '+77011234567',
      onChange: vi.fn(),
      resolveCountry: () => 'ru',
      onCountryChange,
    })
    await setProps({
      modelValue: '+77011234567',
      onChange: vi.fn(),
      resolveCountry: () => 'kz',
      onCountryChange,
    })
    expect(countryButton(/Kazakhstan/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'kz' }))
  })

  it('restores default country detection when a resolver stops overriding', async () => {
    const onCountryChange = vi.fn()
    const { setProps } = await renderReactive({
      modelValue: '+79991234567',
      onChange: vi.fn(),
      resolveCountry: () => 'kz',
      onCountryChange,
    })
    expect(countryButton(/Kazakhstan/)).toBeTruthy()

    await setProps({
      modelValue: '+79991234567',
      onChange: vi.fn(),
      resolveCountry: () => undefined,
      onCountryChange,
    })
    expect(countryButton(/Russia/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'ru' }))
  })

  it('restores default detection after a resolver keeps the current country', async () => {
    const onCountryChange = vi.fn()
    const { setProps } = await renderReactive({
      modelValue: '+77172123456',
      onChange: vi.fn(),
      onCountryChange,
    })
    expect(countryButton(/Kazakhstan/)).toBeTruthy()

    await setProps({
      modelValue: '+79991234567',
      onChange: vi.fn(),
      resolveCountry: () => 'kz',
      onCountryChange,
    })
    expect(countryButton(/Kazakhstan/)).toBeTruthy()

    await setProps({
      modelValue: '+79991234567',
      onChange: vi.fn(),
      resolveCountry: () => undefined,
      onCountryChange,
    })
    expect(countryButton(/Russia/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'ru' }))
  })

  it('re-resolves an echoed controlled value when the country resolver changes', async () => {
    const onCountryChange = vi.fn()
    const resolveRussia = () => 'ru'
    const resolveKazakhstan = () => 'kz'

    const { setProps } = await renderControlled('+7', {
      resolveCountry: resolveRussia,
      onCountryChange,
    })
    await change(textbox(), '+77011234567')
    expect(countryButton(/Russia/)).toBeTruthy()

    await setProps({ resolveCountry: resolveKazakhstan })
    expect(countryButton(/Kazakhstan/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'kz' }))
  })

  it('keeps a manually selected country with a controlled inline resolver', async () => {
    await renderControlled('+79991234567', {
      resolveCountry: () => 'ru',
      onlyCountries: ['ru', 'kz'],
    })
    await openCountries(/Russia/)
    await pickCountry(/Kazakhstan/)
    await typeText(textbox(), '8')
    expect(countryButton(/Kazakhstan/)).toBeTruthy()
  })

  it('does not re-detect a shared area code from an inline resolver echo', async () => {
    await renderControlled('+1', { defaultCountry: 'us', resolveCountry: () => undefined })
    await change(textbox(), '+12045551234')
    expect(countryButton(/United States/)).toBeTruthy()
  })

  it('switches to a resolved country sharing the selected dial code during auto-detection', async () => {
    const onChange = vi.fn()
    const onCountryChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      withCountryAutoDetect: true,
      resolveCountry: (rawValue: string) => (rawValue.startsWith('+77') ? 'kz' : undefined),
      onChange,
      onCountryChange,
    })
    await change(textbox(), '+77011234567')
    expect(countryButton(/Kazakhstan/)).toBeTruthy()
    expect(onCountryChange).toHaveBeenCalledWith(expect.objectContaining({ iso2: 'kz' }))
    expect(onChange).toHaveBeenLastCalledWith(
      '+77011234567',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'kz' }) }),
    )
  })
})
