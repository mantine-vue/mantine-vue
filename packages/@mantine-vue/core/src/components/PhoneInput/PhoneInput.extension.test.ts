import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { getByRole, render, userEvent } from '@mantine-vue-tests/core'
import { PhoneInput } from './PhoneInput'

/** Lets Vue render and the caret updates scheduled with `requestAnimationFrame` run. */
async function flush() {
  await nextTick()
  await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

async function flushCursor() {
  await new Promise((resolve) => setTimeout(resolve, 30))
  await nextTick()
}

/** Renders `PhoneInput` with reactive props that the test can update. */
async function renderPhone(initial: Record<string, any>) {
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

const textbox = () => getByRole('textbox') as HTMLInputElement

/** Sets the value (and caret) and fires `input`. */
async function change(input: HTMLInputElement, value: string, caret?: number) {
  input.value = value
  if (caret !== undefined) {
    input.setSelectionRange(caret, caret)
  }
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

/** Presses a key, editing the value unless `keydown` is prevented. */
async function pressKey(key: string, element: HTMLInputElement) {
  const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  element.dispatchEvent(keydown)

  if (!keydown.defaultPrevented) {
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
      next = {
        value: value.slice(0, start) + value.slice(start === end ? end + 1 : end),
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
      element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: next.inputType }))
    }
  }

  element.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
  await flush()
}

/** Clicks the input (caret at the end) and types each key. */
async function typeKeys(element: HTMLInputElement, keys: string[]) {
  await userEvent.click(element)
  element.setSelectionRange(element.value.length, element.value.length)
  for (const key of keys) {
    await pressKey(key, element)
  }
}

const typeText = (element: HTMLInputElement, text: string) => typeKeys(element, [...text])

/** Selects the whole value and deletes it. */
async function clear(element: HTMLInputElement) {
  element.focus()
  element.setSelectionRange(0, element.value.length)
  await pressKey('Delete', element)
}

/** Pastes `text` at the selection of the input. */
async function paste(element: HTMLInputElement, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  element.dispatchEvent(event)
  if (!event.defaultPrevented) {
    const start = element.selectionStart ?? element.value.length
    const end = element.selectionEnd ?? start
    element.value = element.value.slice(0, start) + text + element.value.slice(end)
    element.setSelectionRange(start + text.length, start + text.length)
    element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
  }
  await flush()
}

async function pickCountry(button: RegExp, option: RegExp) {
  await userEvent.click(getByRole('button', { name: button }))
  await flush()
  await userEvent.click(getByRole('option', { name: option }))
  await flush()
}

/**
 * Every PhoneInput mount renders all ~235 country options (the combobox keeps its dropdown
 * mounted), so a test with several mounts takes up to ~1.5s alone and over 5s
 * when the full suite loads the machine.
 */
vi.setConfig({ testTimeout: 15_000 })

describe('@mantine-vue/core/PhoneInput extensions', () => {
  it('requests a text keyboard for extensions and allows overriding inputMode', async () => {
    const { setProps } = await renderPhone({ withExtension: true })
    expect(textbox().getAttribute('type')).toBe('tel')
    expect(textbox().getAttribute('inputmode')).toBe('text')

    await setProps({ withExtension: true, inputmode: 'tel' })
    expect(textbox().getAttribute('inputmode')).toBe('tel')

    await setProps({})
    expect(textbox().hasAttribute('inputmode')).toBe(false)
  })

  it.each([true, false])(
    'supports typing an extension in controlled mode (international=%s)',
    async (international) => {
      const onChange = vi.fn()
      const value = ref('+12025551234')
      render(() =>
        h(PhoneInput, {
          withExtension: true,
          international,
          modelValue: value.value,
          onChange: (nextValue: string, details: any) => {
            value.value = nextValue
            onChange(nextValue, details)
          },
        }),
      )
      await flush()

      const input = textbox()
      await typeText(input, 'x')
      expect(onChange).toHaveBeenLastCalledWith(
        '+12025551234x',
        expect.objectContaining({ extension: '' }),
      )
      expect(input.value).toBe(`${international ? '+1 ' : ''}(202) 555-1234 x`)

      await typeText(input, '001234')
      expect(input.value).toBe(`${international ? '+1 ' : ''}(202) 555-1234 x001234`)
      expect(onChange).toHaveBeenLastCalledWith('+12025551234x001234', {
        formattedValue: '+1 (202) 555-1234 x001234',
        country: expect.objectContaining({ iso2: 'us' }),
        extension: '001234',
      })
    },
  )

  it('formats an uncontrolled default value with an extension', async () => {
    await renderPhone({ withExtension: true, defaultValue: '+12025551234x1234' })
    expect(textbox().value).toBe('+1 (202) 555-1234 x1234')
  })

  it('updates the extension from controlled props', async () => {
    const { setProps } = await renderPhone({ withExtension: true, modelValue: '+12025551234x1234' })
    await setProps({ withExtension: true, modelValue: '+12025551234x009' })
    expect(textbox().value).toBe('+1 (202) 555-1234 x009')
    await setProps({ withExtension: true, modelValue: '+12025551234' })
    expect(textbox().value).toBe('+1 (202) 555-1234')
  })

  it.each([true, false])(
    'pastes a foreign number with an uppercase extension marker (international=%s)',
    async (international) => {
      const onChange = vi.fn()
      await renderPhone({ withExtension: true, defaultCountry: 'us', international, onChange })
      const input = textbox()
      await userEvent.click(input)
      await clear(input)
      await paste(input, '+44 2079 460958 X 0012')

      expect(input.value).toBe(`${international ? '+44 ' : ''}2079 460958 x0012`)
      expect(onChange).toHaveBeenLastCalledWith(
        '+442079460958x0012',
        expect.objectContaining({
          extension: '0012',
          country: expect.objectContaining({ iso2: 'gb' }),
        }),
      )
    },
  )

  it('normalizes a pasted national prefix without merging extension digits', async () => {
    const onChange = vi.fn()
    await renderPhone({ withExtension: true, defaultCountry: 'ru', onChange })
    await change(textbox(), '8 (999) 123-45-67 x1234')
    expect(onChange).toHaveBeenLastCalledWith(
      '+79991234567x1234',
      expect.objectContaining({ formattedValue: '+7 (999) 123-45-67 x1234', extension: '1234' }),
    )
  })

  it('does not use extension length to strip an ambiguous national prefix', async () => {
    const onChange = vi.fn()
    await renderPhone({ withExtension: true, defaultCountry: 'ru', onChange })
    await change(textbox(), '+7 812 x123456789')
    expect(onChange).toHaveBeenLastCalledWith('+7812x123456789', expect.anything())
    expect(textbox().value).toBe('+7 (812 x123456789')
  })

  it('does not use extension digits for country or area-code detection', async () => {
    const resolveCountry = vi.fn(() => undefined)
    const onCountryChange = vi.fn()
    await renderPhone({
      withExtension: true,
      withCountryAutoDetect: true,
      defaultCountry: 'us',
      resolveCountry,
      onCountryChange,
    })
    await change(textbox(), '+1 x2045551234')
    expect(getByRole('button', { name: /United States/ })).toBeTruthy()
    expect(onCountryChange).not.toHaveBeenCalled()
    expect(resolveCountry).toHaveBeenLastCalledWith('+1', expect.any(Array))
  })

  it('ignores extension digits when detecting a country from controlled props', async () => {
    await renderPhone({ withExtension: true, modelValue: '+1x2045551234' })
    expect(getByRole('button', { name: /United States/ })).toBeTruthy()
    expect(textbox().value).toBe('+1 x2045551234')
  })

  it.each([true, false])(
    'preserves the extension when selecting another country (international=%s)',
    async (international) => {
      const onChange = vi.fn()
      await renderPhone({
        withExtension: true,
        international,
        defaultValue: '+12025551234x001234',
        onlyCountries: ['us', 'gb'],
        onChange,
      })
      await pickCountry(/United States/, /United Kingdom/)
      expect(textbox().value).toBe(`${international ? '+44 ' : ''}2025 551234 x001234`)
      expect(onChange).toHaveBeenLastCalledWith(
        '+442025551234x001234',
        expect.objectContaining({ extension: '001234' }),
      )
    },
  )

  it('preserves an extension when changing countries with a partially entered number', async () => {
    const onChange = vi.fn()
    await renderPhone({
      withExtension: true,
      defaultValue: '+1202x1234',
      onlyCountries: ['us', 'gb'],
      onChange,
    })
    await pickCountry(/United States/, /United Kingdom/)
    expect(onChange).toHaveBeenLastCalledWith('+44202x1234', expect.anything())
  })

  it.each([true, false])(
    'keeps the cursor in the extension after inserting a digit (international=%s)',
    async (international) => {
      await renderPhone({ withExtension: true, international, defaultValue: '+12025551234x1234' })
      const input = textbox()
      const nextDisplay = `${international ? '+1 ' : ''}(202) 555-1234 x12934`
      const cursor = nextDisplay.indexOf('x') + 4
      await change(input, nextDisplay, cursor)
      await flushCursor()
      expect(input.value).toBe(nextDisplay)
      expect(input.selectionStart).toBe(cursor)
    },
  )

  it.each([true, false])(
    'keeps the cursor in the number and preserves its extension (international=%s)',
    async (international) => {
      await renderPhone({ withExtension: true, international, defaultValue: '+12025551234x1234' })
      const input = textbox()
      const prefix = international ? '+1 ' : ''
      await change(input, `${prefix}(2092) 555-1234 x1234`, prefix.length + 4)
      await flushCursor()
      expect(input.value).toBe(`${prefix}(209) 255-5123 x1234`)
      expect(input.selectionStart).toBe(prefix.length + 4)
    },
  )

  it('keeps the cursor before the extension when appending to an incomplete number', async () => {
    await renderPhone({ withExtension: true, defaultValue: '+1202x1234' })
    const input = textbox()
    await change(input, '+1 (2025 x1234', 8)
    await flushCursor()
    expect(input.value).toBe('+1 (202) 5 x1234')
    expect(input.selectionStart).toBe(10)
  })

  it('supports deleting extension digits and then the separator', async () => {
    const onChange = vi.fn()
    await renderPhone({ withExtension: true, defaultValue: '+12025551234x12', onChange })
    const input = textbox()
    await typeKeys(input, ['Backspace', 'Backspace'])
    expect(input.value).toBe('+1 (202) 555-1234 x')
    expect(onChange).toHaveBeenLastCalledWith(
      '+12025551234x',
      expect.objectContaining({ extension: '' }),
    )
    await typeKeys(input, ['Backspace'])
    expect(input.value).toBe('+1 (202) 555-1234')
    expect(onChange).toHaveBeenLastCalledWith(
      '+12025551234',
      expect.objectContaining({ extension: '' }),
    )
  })

  it('removes the extension when its separator is deleted from a complete number', async () => {
    const onChange = vi.fn()
    await renderPhone({ withExtension: true, defaultValue: '+12025551234x1234', onChange })
    const input = textbox()
    await change(input, '+1 (202) 555-1234 1234', 17)
    await flushCursor()
    expect(input.value).toBe('+1 (202) 555-1234')
    expect(onChange).toHaveBeenLastCalledWith(
      '+12025551234',
      expect.objectContaining({ extension: '' }),
    )
    expect(input.selectionStart).toBe(17)
  })

  it('clears both the phone number and extension', async () => {
    const onChange = vi.fn()
    await renderPhone({ withExtension: true, defaultValue: '+12025551234x1234', onChange })
    await clear(textbox())
    expect(textbox().value).toBe('')
    expect(onChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ formattedValue: '', extension: '' }),
    )
  })

  it('supports an extension when the country is unknown', async () => {
    const onChange = vi.fn()
    await renderPhone({ withExtension: true, onChange })
    await change(textbox(), '+999x1234')
    expect(textbox().value).toBe('+999 x1234')
    expect(onChange).toHaveBeenLastCalledWith('+999x1234', {
      formattedValue: '+999 x1234',
      country: null,
      extension: '1234',
    })
  })

  it('does not enable extensions by default', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultValue: '+12025551234', onChange })
    await typeText(textbox(), 'x1234')
    expect(textbox().value).toBe('+1 (202) 555-1234')
    expect(onChange).toHaveBeenLastCalledWith('+12025551234', {
      formattedValue: '+1 (202) 555-1234',
      country: expect.objectContaining({ iso2: 'us' }),
    })
  })
})
