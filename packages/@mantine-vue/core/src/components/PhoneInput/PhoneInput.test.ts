import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  fireEvent,
  getAllByRole,
  getByPlaceholderText,
  getByRole,
  getByText,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { PhoneInput } from './PhoneInput'

const defaultProps = {
  ...inputDefaultProps,
  label: 'Phone',
  defaultCountry: 'us',
}

const testProps = {
  label: 'Phone',
  defaultCountry: 'us',
}

/** Lets Vue render and the caret updates scheduled with `requestAnimationFrame` run. */
async function flush() {
  await nextTick()
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

async function renderPhone(props: Record<string, any> = {}) {
  const result = render(() => h(PhoneInput, props))
  await flush()
  return result
}

/** Renders `PhoneInput` with reactive props that the test can update. */
async function renderReactive(initial: Record<string, any>) {
  const props = ref(initial)
  const result = render(() => h(PhoneInput, props.value))
  await flush()
  return {
    ...result,
    async setProps(next: Record<string, any>) {
      props.value = next
      await flush()
    },
  }
}

/** Controlled `PhoneInput` that stores every change in local state. */
async function renderControlled(
  initial: string,
  props: Record<string, any> = {},
  onChange?: (...args: any[]) => void,
) {
  const value = ref(initial)
  const extra = ref<Record<string, any>>({})
  const result = render(() =>
    h(PhoneInput, {
      ...props,
      ...extra.value,
      modelValue: value.value,
      onChange: (rawValue: string, details: any) => {
        value.value = rawValue
        onChange?.(rawValue, details)
      },
    }),
  )
  await flush()
  return {
    ...result,
    value,
    async setProps(next: Record<string, any>) {
      extra.value = next
      await flush()
    },
  }
}

const textbox = () => getByRole('textbox') as HTMLInputElement
const countryButton = (name: RegExp) => getByRole('button', { name })

/** Sets the value and fires `input`. */
async function change(input: HTMLInputElement, value: string, caret?: number) {
  input.value = value
  if (caret !== undefined) {
    input.setSelectionRange(caret, caret)
  }
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

/**
 * Presses a key on the focused element: `keydown`, then,
 * unless prevented, the default text edit at the selection with an `input` event, then `keyup`.
 */
async function pressKey(key: string, element = document.activeElement as HTMLInputElement) {
  const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  element.dispatchEvent(keydown)

  if (!keydown.defaultPrevented && 'value' in element) {
    const value = element.value
    const start = element.selectionStart ?? value.length
    const end = element.selectionEnd ?? start
    let next: { value: string; caret: number; inputType: string } | null = null

    if (key === 'Backspace' && (start !== end || start > 0)) {
      const from = start === end ? start - 1 : start
      next = {
        value: value.slice(0, from) + value.slice(end),
        caret: from,
        inputType: 'deleteContentBackward',
      }
    } else if (key === 'Delete' && (start !== end || start < value.length)) {
      const to = start === end ? end + 1 : end
      next = {
        value: value.slice(0, start) + value.slice(to),
        caret: start,
        inputType: 'deleteContentForward',
      }
    } else if (key.length === 1) {
      next = {
        value: value.slice(0, start) + key + value.slice(end),
        caret: start + 1,
        inputType: 'insertText',
      }
    }

    if (next) {
      element.value = next.value
      element.setSelectionRange(next.caret, next.caret)
      element.dispatchEvent(
        new InputEvent('input', {
          bubbles: true,
          inputType: next.inputType,
          data: key.length === 1 ? key : null,
        }),
      )
    }
  }

  element.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
  await flush()
}

/** Clicks the input (caret at the end of the value) and types `text` at the caret. */
async function typeText(element: HTMLInputElement, text: string) {
  await userEvent.click(element)
  element.setSelectionRange(element.value.length, element.value.length)
  await flush()
  for (const char of text) {
    await pressKey(char, element)
  }
}

/** Selects the whole value and deletes it. */
async function clear(element: HTMLInputElement) {
  element.focus()
  element.setSelectionRange(0, element.value.length)
  await pressKey('Delete', element)
}

/** Pastes `text` at the selection of the focused input. */
async function paste(text: string, element = document.activeElement as HTMLInputElement) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { getData: (type: string) => (type === 'text/plain' || type === 'text' ? text : '') },
  })
  element.dispatchEvent(event)
  if (!event.defaultPrevented) {
    const start = element.selectionStart ?? element.value.length
    const end = element.selectionEnd ?? start
    element.value = element.value.slice(0, start) + text + element.value.slice(end)
    element.setSelectionRange(start + text.length, start + text.length)
    element.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: text }),
    )
  }
  await flush()
}

/** Opens the country dropdown from the button matching `name`. */
async function openCountries(name: RegExp = /United States/) {
  await userEvent.click(countryButton(name))
  await flush()
}

async function pickCountry(name: RegExp) {
  await userEvent.click(getByRole('option', { name }))
  await flush()
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Every PhoneInput mount renders all ~235 country options (the combobox keeps its dropdown
 * mounted), so a test with several mounts takes up to ~1.5s alone and over 5s
 * when the full suite loads the machine.
 */
vi.setConfig({ testTimeout: 15_000 })

describe('@mantine-vue/core/PhoneInput', () => {
  it('clears a formatted dial code with consecutive Backspace presses', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'by', defaultValue: '+3755', onChange })
    const input = textbox()
    await userEvent.click(input)
    input.setSelectionRange(input.value.length, input.value.length)

    for (let index = 0; index < 5; index++) {
      await pressKey('Backspace')
      await wait(30)
    }

    expect(input.value).toBe('')
    expect(onChange).toHaveBeenLastCalledWith('', expect.anything())
  })

  it.each([0, 4, 5])('deletes the next digit at caret position %s', async (position) => {
    await renderPhone({ defaultCountry: 'by', defaultValue: '+3755' })
    const input = textbox()
    await userEvent.click(input)
    input.setSelectionRange(position, position)

    await pressKey('Delete')
    await wait(30)

    expect(input.value).toBe(position === 0 ? '+7 (55' : '+375 ')
    expect(input.selectionStart).toBe(position === 0 ? 1 : 4)
  })

  it('keeps the caret after + when deleting consecutive dial code digits', async () => {
    await renderPhone({ defaultCountry: 'by', defaultValue: '+375' })
    const input = textbox()
    await userEvent.click(input)
    input.setSelectionRange(1, 1)

    for (const expected of ['+7 (5', '+5']) {
      await pressKey('Delete')
      await wait(30)
      expect(input.value).toBe(expected)
      expect(input.selectionStart).toBe(1)
    }
  })

  it('respects deletion prevented by onKeyDown', async () => {
    const onChange = vi.fn()
    await renderPhone({
      defaultCountry: 'by',
      defaultValue: '+3755',
      onChange,
      onKeydown: (event: KeyboardEvent) => event.preventDefault(),
    })
    const input = textbox()
    await userEvent.click(input)
    input.setSelectionRange(4, 4)
    await pressKey('Delete')
    expect(input.value).toBe('+375 (5')
    expect(input.selectionStart).toBe(4)
    expect(input.selectionEnd).toBe(4)
    expect(onChange).not.toHaveBeenCalled()
  })

  tests.itSupportsSystemProps({
    component: PhoneInput,
    props: defaultProps,
    displayName: 'PhoneInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: PhoneInput,
    props: defaultProps,
    selector: 'input',
  })

  it('renders input with type="tel"', async () => {
    await renderPhone(testProps)
    expect(textbox().getAttribute('type')).toBe('tel')
  })

  it('renders with default country in button', async () => {
    await renderPhone({ ...testProps, defaultCountry: 'us' })
    expect(countryButton(/United States/).textContent).toContain('US')
  })

  it('renders with specified default country in button', async () => {
    await renderPhone({ ...testProps, defaultCountry: 'gb' })
    expect(countryButton(/United Kingdom/).textContent).toContain('GB')
  })

  it('works as uncontrolled with defaultValue', async () => {
    await renderPhone({ ...testProps, defaultValue: '+12025551234' })
    const input = textbox()
    expect(input.value).toContain('202')
    expect(input.value).toContain('555')
  })

  it('calls onChange with raw and formatted values', async () => {
    const onChange = vi.fn()
    await renderPhone({ ...testProps, onChange })
    await typeText(textbox(), '2025551234')
    expect(onChange).toHaveBeenLastCalledWith('+12025551234', {
      formattedValue: '+1 (202) 555-1234',
      country: expect.objectContaining({ iso2: 'us', dialCode: '1' }),
    })
  })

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
    await wait(30)

    expect(input.value).toBe('(209) 255-5123')
    expect(input.selectionStart).toBe(4)
  })

  it('keeps cursor after digit inserted at the start of a short national value', async () => {
    await renderPhone({ ...testProps, international: false, defaultValue: '+12' })
    const input = textbox()
    expect(input.value).toBe('(2')

    await change(input, '9(2', 1)
    await wait(30)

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
    await wait(30)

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
      render({ nothingFoundMessage: 'Nothing found' })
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
      render({ defaultCountry: 'by', defaultValue: '+3755' })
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
