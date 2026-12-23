import { describe, expect, it, vi } from 'vitest'
import {
  inputDefaultProps,
  inputStylesApiSelectors,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { PhoneInput } from './PhoneInput'
import {
  testProps,
  flush,
  renderPhone,
  textbox,
  countryButton,
  pressKey,
  typeText,
} from './__tests__/phone-input-helpers'

const defaultProps = {
  ...inputDefaultProps,
  label: 'Phone',
  defaultCountry: 'us',
}

describe('@mantine-vue/core/PhoneInput', () => {
  it('clears a formatted dial code with consecutive Backspace presses', async () => {
    const onChange = vi.fn()
    await renderPhone({ defaultCountry: 'by', defaultValue: '+3755', onChange })
    const input = textbox()
    await userEvent.click(input)
    input.setSelectionRange(input.value.length, input.value.length)

    for (let index = 0; index < 5; index++) {
      await pressKey('Backspace')
      await flush()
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
    await flush()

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
      await flush()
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
})
