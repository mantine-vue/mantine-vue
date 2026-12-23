import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { getByRole, render, userEvent } from '@mantine-vue-tests/core'
import { PhoneInput } from './PhoneInput'
import {
  testProps,
  flush,
  renderPhone,
  renderReactive,
  renderControlled,
  textbox,
  change,
  pressKey,
  typeText,
  clear,
  paste,
  openCountries,
  pickCountry,
} from './__tests__/phone-input-helpers'

describe('@mantine-vue/core/PhoneInput', () => {
  it.each([true, false])(
    'strips a typed Russian trunk prefix when opted in (international=%s)',
    async (international) => {
      const onChange = vi.fn()
      await renderPhone({
        defaultCountry: 'ru',
        international,
        nationalPrefixBehavior: 'strip',
        onChange,
      })
      await typeText(textbox(), '89991234567')
      expect(onChange).toHaveBeenLastCalledWith('+79991234567', expect.anything())
    },
  )

  it('preserves the first national digit after an opted-in trunk prefix', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', nationalPrefixBehavior: 'strip', onChange })
    await typeText(textbox(), '88001234567')
    expect(onChange).toHaveBeenLastCalledWith('+78001234567', expect.anything())
  })

  it('strips a national prefix when typing over an existing number', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      defaultValue: '+78121234567',
      nationalPrefixBehavior: 'strip',
      onChange,
    })
    const input = textbox()
    await change(input, '8')
    await typeText(input, '9991234567')
    expect(onChange).toHaveBeenLastCalledWith('+79991234567', expect.anything())
  })

  it('keeps a valid leading digit when editing a national number in strip mode', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      international: false,
      defaultValue: '+78001234567',
      nationalPrefixBehavior: 'strip',
      onChange,
    })
    await change(textbox(), '(800) 123-45-68')
    expect(onChange).toHaveBeenLastCalledWith('+78001234568', expect.anything())
  })

  it.each([false, true])(
    'keeps Kazakhstan national digits after clearing the input (autoDetect=%s)',
    async (withCountryAutoDetect) => {
      const onChange = vi.fn()
      await renderPhone({ defaultCountry: 'kz', withCountryAutoDetect, onChange })
      const input = textbox()
      await clear(input)
      await typeText(input, '7011234567')
      expect(onChange).toHaveBeenLastCalledWith(
        '+77011234567',
        expect.objectContaining({ country: expect.objectContaining({ iso2: 'kz' }) }),
      )
    },
  )

  it('detects an unprefixed complete international number without duplicating its dial code', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'us', withCountryAutoDetect: true, onChange })
    await change(textbox(), '12025551234')
    expect(onChange).toHaveBeenLastCalledWith('+12025551234', expect.anything())
  })

  it('keeps a short unprefixed international number with its selected dial code', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'de', onChange })
    await change(textbox(), '4930123456')
    expect(onChange).toHaveBeenLastCalledWith('+4930123456', expect.anything())
  })

  it('prefers a selected country trunk prefix over an unprefixed foreign dial code when opted in', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      withCountryAutoDetect: true,
      nationalPrefixBehavior: 'strip',
      onChange,
    })
    await change(textbox(), '84951234567')
    expect(onChange).toHaveBeenLastCalledWith(
      '+74951234567',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'ru' }) }),
    )
  })

  it('keeps national digits with auto-detection enabled in strip mode', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      withCountryAutoDetect: true,
      nationalPrefixBehavior: 'strip',
      onChange,
    })
    await change(textbox(), '9121234567')
    expect(onChange).toHaveBeenLastCalledWith(
      '+79121234567',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'ru' }) }),
    )
  })

  it('still detects explicitly international numbers in strip mode', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      withCountryAutoDetect: true,
      nationalPrefixBehavior: 'strip',
      onChange,
    })
    await change(textbox(), '+919876543210')
    expect(onChange).toHaveBeenLastCalledWith(
      '+919876543210',
      expect.objectContaining({ country: expect.objectContaining({ iso2: 'in' }) }),
    )
  })

  it('keeps an explicitly entered international number when strip is enabled', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', nationalPrefixBehavior: 'strip', onChange })
    await change(textbox(), '+78121234567')
    expect(onChange).toHaveBeenLastCalledWith('+78121234567', expect.anything())
  })

  describe('valueFormat="national"', () => {
    it('reads and emits national digits in controlled mode independently of display format', async () => {
      const onChange = vi.fn()
      const base = { ...testProps, valueFormat: 'national', withExtension: true, onChange }
      const { setProps } = await renderReactive({ ...base, modelValue: '4435551212x12' })
      expect(textbox().value).toBe('+1 (443) 555-1212 x12')
      await setProps({ ...base, international: false, modelValue: '303555121' })
      const input = textbox()
      expect(input.value).toBe('(303) 555-121')
      await typeText(input, '2')
      expect(onChange).toHaveBeenLastCalledWith(
        '3035551212',
        expect.objectContaining({ country: expect.objectContaining({ iso2: 'us' }) }),
      )
      expect(input.value).toBe('(303) 555-121')
      await clear(input)
      expect(onChange).toHaveBeenLastCalledWith('', expect.anything())
    })

    it('keeps national digits and extensions when changing country', async () => {
      const onChange = vi.fn()
      await renderPhone({
        ...testProps,
        international: false,
        valueFormat: 'national',
        defaultValue: '3035551212x4',
        withExtension: true,
        onlyCountries: ['us', 'gb'],
        onChange,
      })
      expect(textbox().value).toBe('(303) 555-1212 x4')
      await openCountries(/United States/)
      await pickCountry(/United Kingdom/)
      expect(onChange).toHaveBeenLastCalledWith(
        '3035551212x4',
        expect.objectContaining({
          country: expect.objectContaining({ iso2: 'gb' }),
          extension: '4',
        }),
      )
    })

    it('accepts national digits before a country is selected', async () => {
      const onChange = vi.fn()
      await renderPhone({ valueFormat: 'national', onlyCountries: ['us', 'gb'], onChange })
      const input = textbox()
      await typeText(input, '443')
      expect(input.value).toBe('443')
      expect(onChange).toHaveBeenLastCalledWith('443', expect.objectContaining({ country: null }))
      await openCountries(/Select country/)
      await pickCountry(/United States/)
      expect(input.value).toBe('+1 (443')
    })

    it('displays the dial code while the national value is empty', async () => {
      const onChange = vi.fn()
      await renderPhone({ ...testProps, valueFormat: 'national', onChange })
      const input = textbox()
      expect(input.value).toBe('+1 ')
      await clear(input)
      await typeText(input, '+44')
      expect(input.value).toBe('+44 ')
      expect(onChange).toHaveBeenLastCalledWith(
        '',
        expect.objectContaining({ country: expect.objectContaining({ iso2: 'gb' }) }),
      )
    })
  })

  it.each(['+1 (303) 555-1212', '1 (303) 555-1212'])(
    'accepts a pasted number with its dial code in national display mode: %s',
    async (number) => {
      const onChange = vi.fn()
      await renderPhone({ defaultCountry: 'us', international: false, onChange })
      const input = textbox()
      await userEvent.click(input)
      await paste(number, input)
      expect(input.value).toBe('(303) 555-1212')
      expect(onChange).toHaveBeenLastCalledWith('+13035551212', expect.anything())
    },
  )

  it('distinguishes partial and whole-number pastes when the input event omits clipboard text', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'kz',
      defaultValue: '+77019945678',
      international: false,
      onChange,
    })
    const input = textbox()
    expect(input.value).toBe('701 994-56-78')

    const pasteWithoutData = async (selection: [number, number], nextValue: string) => {
      input.setSelectionRange(...selection)
      input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }))
      input.value = nextValue
      input.dispatchEvent(
        new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: null }),
      )
      await flush()
    }

    await pasteWithoutData([4, 6], '701 2294-56-78')
    expect(onChange).toHaveBeenLastCalledWith('+77012294567', expect.anything())

    await pasteWithoutData([0, input.value.length], '77019945678')
    expect(onChange).toHaveBeenLastCalledWith('+77019945678', expect.anything())
  })

  it('preserves pasted national prefixes when opted out', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'ru', nationalPrefixBehavior: 'preserve', onChange })
    await change(textbox(), '8999')
    expect(onChange).toHaveBeenLastCalledWith('+78999', expect.anything())
  })

  describe.each(['auto', 'strip'] as const)(
    'empty controlled input with %s prefix handling',
    (nationalPrefixBehavior) => {
      const controlledProps = {
        defaultCountry: 'ru',
        withCountryAutoDetect: true,
        nationalPrefixBehavior,
      }

      it.each([
        ['9161234567', '+79161234567', '+7 (916) 123-45-67'],
        ['9961234567', '+79961234567', '+7 (996) 123-45-67'],
        ['+78121234567', '+78121234567', '+7 (812) 123-45-67'],
        ['+78001002247', '+78001002247', '+7 (800) 100-22-47'],
        ['88121234567', '+78121234567', '+7 (812) 123-45-67'],
        ['89991234567', '+79991234567', '+7 (999) 123-45-67'],
        ['79991234567', '+79991234567', '+7 (999) 123-45-67'],
      ])('normalizes typed %s', async (typedValue, expectedValue, expectedDisplay) => {
        const onChange = vi.fn()
        await renderControlled('', controlledProps, onChange)
        const input = textbox()
        await typeText(input, typedValue)

        expect(input.value).toBe(expectedDisplay)
        expect(onChange).toHaveBeenLastCalledWith(
          expectedValue,
          expect.objectContaining({ country: expect.objectContaining({ iso2: 'ru' }) }),
        )
      })

      it('normalizes a pasted national number', async () => {
        const onChange = vi.fn()
        await renderControlled('', controlledProps, onChange)
        const input = textbox()
        await userEvent.click(input)
        await paste('8 800 100 22 47')

        expect(input.value).toBe('+7 (800) 100-22-47')
        expect(onChange).toHaveBeenLastCalledWith(
          '+78001002247',
          expect.objectContaining({ country: expect.objectContaining({ iso2: 'ru' }) }),
        )
      })
    },
  )

  it.each([false, true])(
    'preserves explicit dial codes after clearing an uncontrolled input (autoDetect=%s)',
    async (withCountryAutoDetect) => {
      const onChange = vi.fn()
      await renderPhone({
        defaultCountry: 'ru',
        nationalPrefixBehavior: 'strip',
        withCountryAutoDetect,
        onChange,
      })
      const input = textbox()

      await clear(input)
      await typeText(input, '+78121234567')
      expect(input.value).toBe('+7 (812) 123-45-67')
      expect(onChange).toHaveBeenLastCalledWith('+78121234567', expect.anything())

      await clear(input)
      await typeText(input, '78001002247')
      expect(input.value).toBe('+7 (800) 100-22-47')
      expect(onChange).toHaveBeenLastCalledWith('+78001002247', expect.anything())
    },
  )

  it.each([false, true])(
    'strips a trunk prefix after a prop-prefilled dial code (controlled=%s)',
    async (controlled) => {
      const props = { defaultCountry: 'ru', nationalPrefixBehavior: 'strip' }
      if (controlled) {
        await renderControlled('+7', props)
      } else {
        await renderPhone({ ...props, defaultValue: '+7' })
      }
      const input = textbox()
      await typeText(input, '88121234567')
      expect(input.value).toBe('+7 (812) 123-45-67')
    },
  )

  describe.each([false, true])('saved number with auto-detection=%s', (withCountryAutoDetect) => {
    it.each([
      ['89991234567', '+79991234567', '+7 (999) 123-45-67'],
      ['8121234567', '+78121234567', '+7 (812) 123-45-67'],
    ])(
      'normalizes %s after deleting national digits',
      async (digits, expectedValue, expectedDisplay) => {
        const onChange = vi.fn()
        await renderControlled(
          '+79022134012',
          { defaultCountry: 'ru', withCountryAutoDetect },
          onChange,
        )
        const input = textbox()
        await userEvent.click(input)
        input.setSelectionRange(3, input.value.length)
        await pressKey('Backspace')
        await typeText(input, digits)

        expect(input.value).toBe(expectedDisplay)
        expect(onChange).toHaveBeenLastCalledWith(
          expectedValue,
          expect.objectContaining({ formattedValue: expectedDisplay }),
        )
      },
    )

    it.each(['auto', 'strip', 'preserve'] as const)(
      'does not emit hidden digits with %s prefix handling',
      async (nationalPrefixBehavior) => {
        const onChange = vi.fn()
        await renderPhone({
          defaultValue: '+79161234567',
          defaultCountry: 'ru',
          withCountryAutoDetect,
          nationalPrefixBehavior,
          onChange,
        })

        await typeText(textbox(), '89')
        expect(textbox().value).toBe('+7 (916) 123-45-67')
        expect(onChange).toHaveBeenLastCalledWith(
          '+79161234567',
          expect.objectContaining({ formattedValue: '+7 (916) 123-45-67' }),
        )
      },
    )
  })

  it.each(['', '+7'])(
    'resets prefix handling when a controlled value is set to "%s" externally',
    async (resetValue) => {
      const value = ref('')
      render(() =>
        h('div', [
          h(PhoneInput, {
            modelValue: value.value,
            onChange: (rawValue: string) => (value.value = rawValue),
            defaultCountry: 'ru',
            nationalPrefixBehavior: 'strip',
          }),
          h('button', { type: 'button', onClick: () => (value.value = resetValue) }, 'Reset'),
        ]),
      )
      await flush()
      const input = textbox()
      await typeText(input, '+78121234567')
      expect(input.value).toBe('+7 (812) 123-45-67')

      await userEvent.click(getByRole('button', { name: 'Reset' }))
      await flush()
      await typeText(input, '88121234567')
      expect(input.value).toBe('+7 (812) 123-45-67')
    },
  )

  it('resets prefix handling when the country selector prefills a dial code', async () => {
    await renderPhone({
      defaultCountry: 'ru',
      defaultValue: '',
      onlyCountries: ['ru', 'kz'],
      nationalPrefixBehavior: 'strip',
    })
    const input = textbox()
    await typeText(input, '+7')
    await openCountries(/Russia/)
    await pickCountry(/Russia/)
    await typeText(input, '88121234567')
    expect(input.value).toBe('+7 (812) 123-45-67')
  })

  it('preserves a national prefix typed into an empty input when opted out', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'ru',
      defaultValue: '',
      nationalPrefixBehavior: 'preserve',
      onChange,
    })
    await typeText(textbox(), '8800')
    expect(onChange).toHaveBeenLastCalledWith('+78800', expect.anything())
  })

  it('supports controlled value', async () => {
    await renderPhone({ ...testProps, modelValue: '+12025551234', onChange: vi.fn() })
    expect(textbox().value).toBe('+1 (202) 555-1234')
  })
})
