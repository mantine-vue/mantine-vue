import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  getAllByRole,
  getByRole,
  inputDefaultProps,
  inputStylesApiSelectors,
  render,
  tests,
  waitFor,
} from '@mantine-vue-tests/core'
import { NumberInput } from './NumberInput'

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(component: () => any) {
  return render(component).wrapper
}

async function waitForInputFormatting() {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
  await nextTick()
}

const getInput = () => getByRole('textbox') as HTMLInputElement

async function pressControl(container: HTMLElement, direction: 'up' | 'down') {
  const control = container.querySelector(
    `.mantine-NumberInput-control[data-direction="${direction}"]`,
  )!
  // jsdom has no `PointerEvent`; the controls only read the event type.
  control.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
  control.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, cancelable: true }))
  await waitForInputFormatting()
}
const clickIncrement = (container: HTMLElement) => pressControl(container, 'up')
const clickDecrement = (container: HTMLElement) => pressControl(container, 'down')

function keyDown(input: HTMLInputElement, key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  input.dispatchEvent(event)
  return !event.defaultPrevented
}

/**
 * Types into the input: text is inserted at the caret, and
 * `{backspace}`, `{arrowup}` and `{arrowdown}` press the matching key.
 */
async function enterText(text: string, input: HTMLInputElement = getInput()) {
  if (document.activeElement !== input) {
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
  }

  const tokens = text.match(/\{[a-z]+\}|./gi) ?? []
  for (const token of tokens) {
    if (token === '{backspace}') {
      if (keyDown(input, 'Backspace')) {
        const start = input.selectionStart ?? input.value.length
        const end = input.selectionEnd ?? start
        const from = start === end ? Math.max(0, start - 1) : start
        input.value = input.value.slice(0, from) + input.value.slice(end)
        input.setSelectionRange(from, from)
        input.dispatchEvent(
          new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }),
        )
      }
    } else if (token === '{arrowup}' || token === '{arrowdown}') {
      keyDown(input, token === '{arrowup}' ? 'ArrowUp' : 'ArrowDown')
    } else if (keyDown(input, token)) {
      const start = input.selectionStart ?? input.value.length
      const end = input.selectionEnd ?? start
      input.value = input.value.slice(0, start) + token + input.value.slice(end)
      input.setSelectionRange(start + 1, start + 1)
      input.dispatchEvent(
        new InputEvent('input', { bubbles: true, inputType: 'insertText', data: token }),
      )
    }
    await waitForInputFormatting()
  }
}

const expectValue = (value: string) => expect(getInput().value).toBe(value)

async function focusInput(input: HTMLInputElement = getInput()) {
  input.focus()
  await waitForInputFormatting()
}

async function blurInput(input: HTMLInputElement = getInput()) {
  input.blur()
  await waitForInputFormatting()
}

/**
 * jsdom does not insert clipboard text on a native paste. When the paste is not
 * intercepted, the native insertion is simulated with an input event.
 */
async function pasteText(text: string) {
  const input = getInput()
  input.focus()
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  input.dispatchEvent(event)
  const notIntercepted = !event.defaultPrevented

  if (notIntercepted) {
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  await waitForInputFormatting()
  return notIntercepted
}

describe('@mantine-vue/core/NumberInput', () => {
  tests.itSupportsSystemProps({
    component: NumberInput,
    props: inputDefaultProps,
    varsResolver: true,
    displayName: 'NumberInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: NumberInput,
    props: inputDefaultProps,
    focus: false,
    selector: '.mantine-NumberInput-input',
  })

  tests.itSupportsSharedInputDefaults({
    component: NumberInput,
    props: inputDefaultProps,
    componentName: 'NumberInput',
  })

  it('exposes increment/decrement handlers with handlersRef prop', async () => {
    const handlersRef = ref<any>(null)
    const spy = vi.fn()
    render(() => h(NumberInput, { ...inputDefaultProps, step: 2, onChange: spy, handlersRef }))

    expect(typeof handlersRef.value?.decrement).toBe('function')
    expect(typeof handlersRef.value?.increment).toBe('function')

    handlersRef.value.increment()
    await nextTick()
    expect(spy).toHaveBeenLastCalledWith(0)
    handlersRef.value.increment()
    await nextTick()
    expect(spy).toHaveBeenLastCalledWith(2)
    handlersRef.value.decrement()
    await nextTick()
    expect(spy).toHaveBeenLastCalledWith(0)
  })

  it('returns empty string when input is empty', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { max: 10, min: 0, step: 6, onChange: spy }))
    await enterText('5')
    expect(spy).toHaveBeenLastCalledWith(5)
    await enterText('{backspace}')
    expect(spy).toHaveBeenLastCalledWith('')
    expectValue('')
  })

  it('triggers onChange for uncontrolled values for every meaningful input change', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy }))

    await focusInput()
    await enterText('3')
    expect(spy).toHaveBeenLastCalledWith(3)
    expect(spy).toHaveBeenCalledTimes(1)

    await enterText('2')
    expect(spy).toHaveBeenLastCalledWith(32)
    expect(spy).toHaveBeenCalledTimes(2)

    await enterText('a')
    expect(spy).toHaveBeenLastCalledWith(32)
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('triggers onChange for controlled values for every meaningful input change', async () => {
    // A controlled input is driven by `v-model`: the parent updates the bound value.
    const spy = vi.fn()
    const model = ref<any>(6)
    render(() =>
      h(NumberInput, {
        modelValue: model.value,
        'onUpdate:modelValue': (value: any) => (model.value = value),
        onChange: spy,
      }),
    )

    await focusInput()
    await enterText('3')
    expect(spy).toHaveBeenLastCalledWith(63)
    expect(spy).toHaveBeenCalledTimes(1)

    await enterText('2')
    expect(spy).toHaveBeenLastCalledWith(632)
    expect(spy).toHaveBeenCalledTimes(2)

    await enterText('a')
    expect(spy).toHaveBeenLastCalledWith(632)
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('sets state to min if input is empty and is incremented', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(NumberInput, { max: 1000, min: 0, step: 6, onChange: spy }),
    )
    await clickIncrement(container)
    expectValue('0')
    expect(spy).toHaveBeenLastCalledWith(0)
  })

  it('steps value with controls immediately call onChange', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { step: 10, onChange: spy, defaultValue: 0 }))
    await enterText('{arrowup}')
    expect(spy).toHaveBeenCalledTimes(1)

    await enterText('{arrowdown}')
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('checks whether the data entered is larger than Number.MAX_SAFE_INT', async () => {
    const spy = vi.fn()
    const model = ref<any>(9007199254740991)
    render(() =>
      h(NumberInput, {
        modelValue: model.value,
        'onUpdate:modelValue': (value: any) => (model.value = value),
        onChange: spy,
      }),
    )

    await focusInput()
    await enterText('{backspace}')
    expect(spy).toHaveBeenLastCalledWith('900719925474099')
    expect(spy).toHaveBeenCalledTimes(1)

    await enterText('2')
    expect(spy).toHaveBeenLastCalledWith('9007199254740992')
    expect(spy).toHaveBeenCalledTimes(2)

    await enterText('7')
    expect(spy).toHaveBeenLastCalledWith('90071992547409927')
    expect(spy).toHaveBeenCalledTimes(3)

    await enterText('{backspace}{backspace}{backspace}{backspace}{backspace}')
    expect(spy).toHaveBeenLastCalledWith(900719925474)
    expect(spy).toHaveBeenCalledTimes(8)
  })

  it('allows leading zeros if allowLeadingZeros prop is set', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, allowLeadingZeros: true }))

    await focusInput()
    await enterText('0')
    expect(spy).toHaveBeenLastCalledWith(0)

    await enterText('01')
    expect(spy).toHaveBeenLastCalledWith('001')

    await enterText('{backspace}{backspace}')
    expect(spy).toHaveBeenLastCalledWith(0)
  })

  it('does not allow negative numbers if the allowNegative prop is false', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(NumberInput, { onChange: spy, modelValue: 0, allowNegative: false }),
    )

    await clickDecrement(container)

    expectValue('0')
    expect(spy).toHaveBeenLastCalledWith(0)
  })

  it('does not call onChange when nothing has changed after blur', async () => {
    const onChangeSpy = vi.fn()
    const onBlurSpy = vi.fn()
    render(() => h(NumberInput, { onChange: onChangeSpy, onBlur: onBlurSpy, modelValue: '' }))

    await focusInput()
    await blurInput()

    expectValue('')
    expect(onChangeSpy).toHaveBeenCalledTimes(0)
    expect(onBlurSpy).toHaveBeenCalledTimes(1)
  })

  it('sets value to very large min if input is less than min on blur', async () => {
    const MIN = 5
    render(() => h(NumberInput, { min: MIN, max: 100, defaultValue: 0 }))
    await focusInput()
    await enterText('-90071992547409910')
    await blurInput()
    expectValue(String(MIN))
  })

  it('sets value to very large max if input is greater than max on blur', async () => {
    const MAX = 100
    render(() => h(NumberInput, { min: 5, max: MAX, defaultValue: 0 }))
    await focusInput()
    await enterText('90071992547409910')
    await blurInput()
    expectValue(String(MAX))
  })

  it('treats values with trailing decimal separator as strings', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy }))

    await focusInput()
    await enterText('10.')

    expect(spy).toHaveBeenLastCalledWith('10.')
    expectValue('10.')
  })

  it('treats values with digits after decimal separator as numbers', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy }))

    await focusInput()
    await enterText('10.1')

    expect(spy).toHaveBeenLastCalledWith(10.1)
    expectValue('10.1')
  })

  it('calls onMaxReached when increment would exceed max', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(NumberInput, { min: 0, max: 10, defaultValue: 8, step: 5, onMaxReached: spy }),
    )

    await clickIncrement(container)
    expect(spy).toHaveBeenCalledTimes(1)
    expectValue('10')
  })

  it('calls onMaxReached when arrow up would exceed max', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { min: 0, max: 10, defaultValue: 9, step: 2, onMaxReached: spy }))

    await focusInput()
    await enterText('{arrowup}')
    expect(spy).toHaveBeenCalledTimes(1)
    expectValue('10')
  })

  it('does not call onMaxReached when max is not defined', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(NumberInput, { defaultValue: 10, onMaxReached: spy }))

    await clickIncrement(container)
    expect(spy).toHaveBeenCalledTimes(0)
  })

  it('calls onMinReached when decrement would go below min', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(NumberInput, { min: 0, max: 10, defaultValue: 3, step: 5, onMinReached: spy }),
    )

    await clickDecrement(container)
    expect(spy).toHaveBeenCalledTimes(1)
    expectValue('0')
  })

  it('calls onMinReached when arrow down would go below min', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { min: 0, max: 10, defaultValue: 0, onMinReached: spy }))

    await focusInput()
    await enterText('{arrowdown}')
    expect(spy).toHaveBeenCalledTimes(1)
    expectValue('0')
  })

  it('calls onMinReached when decrement would go below 0 with allowNegative=false', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(NumberInput, { allowNegative: false, defaultValue: 0, onMinReached: spy }),
    )

    await clickDecrement(container)
    expect(spy).toHaveBeenCalledTimes(1)
    expectValue('0')
  })

  it('does not call onMinReached when min is not defined and allowNegative is true', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(NumberInput, { defaultValue: -5, onMinReached: spy }))

    await clickDecrement(container)
    expect(spy).toHaveBeenCalledTimes(0)
  })

  it('selects all text on focus when selectAllOnFocus is true', async () => {
    render(() => h(NumberInput, { defaultValue: 123, selectAllOnFocus: true }))
    const input = getInput()

    input.setSelectionRange(3, 3)
    await focusInput()
    await waitFor(() => expect(input.selectionStart).toBe(0))
    expect(input.selectionEnd).toBe(3)
  })

  it('does not select text on focus when selectAllOnFocus is false', async () => {
    render(() => h(NumberInput, { defaultValue: 123, selectAllOnFocus: false }))
    const input = getInput()

    input.setSelectionRange(3, 3)
    await focusInput()
    expect(input.selectionStart).toBe(3)
    expect(input.selectionEnd).toBe(3)
  })

  it('supports custom decimal separator', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, decimalSeparator: ',' }))

    await focusInput()
    await enterText('10,5')
    expect(spy).toHaveBeenLastCalledWith(10.5)
    expectValue('10,5')
  })

  it('pads decimal places when fixedDecimalScale is set', () => {
    render(() => h(NumberInput, { defaultValue: 5.1, decimalScale: 2, fixedDecimalScale: true }))
    expectValue('5.10')
  })

  it('formats value with thousand separator', () => {
    render(() => h(NumberInput, { defaultValue: 1000000, thousandSeparator: ',' }))
    expectValue('1,000,000')
  })

  it('formats value with custom thousandsGroupStyle', () => {
    render(() =>
      h(NumberInput, { defaultValue: 100000, thousandSeparator: ',', thousandsGroupStyle: 'lakh' }),
    )
    expectValue('1,00,000')
  })

  it('displays prefix and suffix', () => {
    render(() => h(NumberInput, { defaultValue: 100, prefix: '$', suffix: ' USD' }))
    expectValue('$100 USD')
  })

  it('validates input with isAllowed callback', async () => {
    const spy = vi.fn()
    const isAllowed = (values: any) => values.floatValue === undefined || values.floatValue <= 100
    render(() => h(NumberInput, { onChange: spy, isAllowed }))

    await focusInput()
    await enterText('50')
    expect(spy).toHaveBeenLastCalledWith(50)

    await enterText('0')
    expect(spy).toHaveBeenLastCalledWith(50)
    expectValue('50')
  })

  it('disables keyboard arrow events when withKeyboardEvents is false', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { defaultValue: 5, onChange: spy, withKeyboardEvents: false }))

    await focusInput()
    await enterText('{arrowup}')
    expect(spy).not.toHaveBeenCalled()
    expectValue('5')

    await enterText('{arrowdown}')
    expect(spy).not.toHaveBeenCalled()
    expectValue('5')
  })

  it('does not step when onKeydown prevents the default action', async () => {
    const spy = vi.fn()
    render(() =>
      h(NumberInput, {
        defaultValue: 5,
        onChange: spy,
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === 'ArrowUp') {
            event.preventDefault()
          }
        },
      }),
    )

    await focusInput()
    await enterText('{arrowup}')
    expect(spy).not.toHaveBeenCalled()
    expectValue('5')

    await enterText('{arrowdown}')
    expect(spy).toHaveBeenLastCalledWith(4)
    expectValue('4')
  })

  it('respects max when using arrow up key', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { defaultValue: 9, max: 10, onChange: spy }))

    await focusInput()
    await enterText('{arrowup}')
    expect(spy).toHaveBeenLastCalledWith(10)

    await enterText('{arrowup}')
    expect(spy).toHaveBeenLastCalledWith(10)
    expectValue('10')
  })

  it('respects min when using arrow down key', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { defaultValue: 1, min: 0, onChange: spy }))

    await focusInput()
    await enterText('{arrowdown}')
    expect(spy).toHaveBeenLastCalledWith(0)

    await enterText('{arrowdown}')
    expect(spy).toHaveBeenLastCalledWith(0)
    expectValue('0')
  })

  it('disables increment button when value is at max', () => {
    const { container } = render(() => h(NumberInput, { defaultValue: 10, max: 10 }))
    const incrementButton = container.querySelector<HTMLButtonElement>(
      '.mantine-NumberInput-control[data-direction="up"]',
    )!
    expect(incrementButton.disabled).toBe(true)
  })

  it('disables decrement button when value is at min', () => {
    const { container } = render(() => h(NumberInput, { defaultValue: 0, min: 0 }))
    const decrementButton = container.querySelector<HTMLButtonElement>(
      '.mantine-NumberInput-control[data-direction="down"]',
    )!
    expect(decrementButton.disabled).toBe(true)
  })

  it('hides controls when readOnly is set', () => {
    const { container } = render(() => h(NumberInput, { readOnly: true }))
    expect(container.querySelector('.mantine-NumberInput-controls')).toBe(null)
  })

  it('emits value-change with correct payload structure', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onValueChange: spy }))

    await focusInput()
    await enterText('123')

    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({ floatValue: 123, formattedValue: '123', value: '123' }),
      expect.objectContaining({ source: 'event' }),
    )
  })

  it('emits value-change with source="increment" when increment button is clicked', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(NumberInput, { defaultValue: 5, onValueChange: spy }))

    await clickIncrement(container)

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ floatValue: 6 }),
      expect.objectContaining({ source: 'increment' }),
    )
  })

  it('emits value-change with source="decrement" when decrement button is clicked', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(NumberInput, { defaultValue: 5, onValueChange: spy }))

    await clickDecrement(container)

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ floatValue: 4 }),
      expect.objectContaining({ source: 'decrement' }),
    )
  })

  it('value-change receives formatted value with prefix and suffix', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(NumberInput, { defaultValue: 100, prefix: '$', suffix: ' USD', onValueChange: spy }),
    )

    await clickIncrement(container)

    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({ floatValue: 101, formattedValue: '$101 USD' }),
      expect.anything(),
    )
  })

  it('renders bigint values and preserves formatting options', () => {
    render(() =>
      h(NumberInput, {
        defaultValue: BigInt('12345678901234567890'),
        thousandSeparator: ',',
        prefix: '$',
      }),
    )

    expectValue('$12,345,678,901,234,567,890')
  })

  it('returns bigint in bigint mode for valid integer input', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { defaultValue: BigInt(0), onChange: spy }))

    await focusInput()
    await enterText('{backspace}')
    await enterText('123')

    expect(spy).toHaveBeenLastCalledWith(BigInt(123))
  })

  it('returns string fallback in bigint mode for intermediate input', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { defaultValue: BigInt(0), onChange: spy }))

    await focusInput()
    await enterText('{backspace}')
    expect(spy).toHaveBeenLastCalledWith('')

    await enterText('-')
    expect(spy).toHaveBeenLastCalledWith('-')
  })

  it('supports bigint increment/decrement with handlersRef', async () => {
    const handlersRef = ref<any>(null)
    const spy = vi.fn()
    render(() =>
      h(NumberInput, {
        step: BigInt(2),
        startValue: BigInt(4),
        defaultValue: BigInt(0),
        onChange: spy,
        handlersRef,
      }),
    )

    handlersRef.value.increment()
    await nextTick()
    expect(spy).toHaveBeenLastCalledWith(BigInt(2))

    handlersRef.value.increment()
    await nextTick()
    expect(spy).toHaveBeenLastCalledWith(BigInt(4))

    handlersRef.value.decrement()
    await nextTick()
    expect(spy).toHaveBeenLastCalledWith(BigInt(2))
  })

  it('supports bigint keyboard stepping and min/max callbacks', async () => {
    const minSpy = vi.fn()
    const maxSpy = vi.fn()
    render(() =>
      h(NumberInput, {
        defaultValue: BigInt(9),
        min: BigInt(0),
        max: BigInt(10),
        step: BigInt(2),
        onMinReached: minSpy,
        onMaxReached: maxSpy,
      }),
    )

    await focusInput()
    await enterText('{arrowup}')
    expectValue('10')
    expect(maxSpy).toHaveBeenCalledTimes(1)

    await enterText('{arrowdown}{arrowdown}{arrowdown}{arrowdown}{arrowdown}{arrowdown}')
    expectValue('0')
    expect(minSpy).toHaveBeenCalled()
  })

  it('supports bigint strict and blur clamping', async () => {
    const strictSpy = vi.fn()
    const blurSpy = vi.fn()
    render(() => [
      h(NumberInput, {
        defaultValue: BigInt(5),
        min: BigInt(0),
        max: BigInt(10),
        clampBehavior: 'strict',
        onChange: strictSpy,
      }),
      h(NumberInput, {
        defaultValue: BigInt(0),
        min: BigInt(0),
        max: BigInt(10),
        clampBehavior: 'blur',
        onChange: blurSpy,
      }),
    ])
    const inputs = getAllByRole('textbox') as HTMLInputElement[]

    await focusInput(inputs[0])
    await enterText('{backspace}{backspace}11', inputs[0])
    expect(strictSpy).toHaveBeenLastCalledWith(BigInt(1))
    expect(inputs[0].value).toBe('1')

    await focusInput(inputs[1])
    await enterText('{backspace}999', inputs[1])
    await blurInput(inputs[1])
    expect(inputs[1].value).toBe('10')
  })

  it('converts decimal separators in pasted values when decimalSeparator is set', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, decimalSeparator: ',' }))

    await pasteText('10.02')

    expect(spy).toHaveBeenLastCalledWith(10.02)
    expectValue('10,02')
  })

  it('converts multiple allowed decimal separators in pasted values', async () => {
    const spy = vi.fn()
    render(() =>
      h(NumberInput, {
        onChange: spy,
        decimalSeparator: ',',
        allowedDecimalSeparators: ['.', ','],
      }),
    )

    await pasteText('25.5')

    expect(spy).toHaveBeenLastCalledWith(25.5)
    expectValue('25,5')
  })

  it('strips grouping separators from pasted values when thousandSeparator is not set', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy }))

    expect(await pasteText('1,234,567')).toBe(false)
    expect(spy).toHaveBeenLastCalledWith(1234567)
    expectValue('1234567')
  })

  it('does not intercept pasted values grouped with the configured thousandSeparator', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, thousandSeparator: ',' }))

    expect(await pasteText('1,234,567')).toBe(true)
    expect(spy).toHaveBeenLastCalledWith(1234567)
    expectValue('1,234,567')
  })

  it('does not intercept pasted values grouped with thousandSeparator={true}', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, thousandSeparator: true }))

    expect(await pasteText('1,234,567')).toBe(true)
    expect(spy).toHaveBeenLastCalledWith(1234567)
    expectValue('1,234,567')
  })

  it('treats a single thousandSeparator not followed by a full group as decimal in pasted values', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, thousandSeparator: ',' }))

    expect(await pasteText('12,5')).toBe(false)
    expect(spy).toHaveBeenLastCalledWith(12.5)
    expectValue('12.5')
  })

  it('handles european formatted pasted values', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, thousandSeparator: '.', decimalSeparator: ',' }))

    expect(await pasteText('1.234.567,89')).toBe(true)
    expect(spy).toHaveBeenLastCalledWith(1234567.89)
    expectValue('1.234.567,89')
  })

  it('converts a single thousandSeparator to decimal in pasted european values', async () => {
    const spy = vi.fn()
    render(() => h(NumberInput, { onChange: spy, thousandSeparator: '.', decimalSeparator: ',' }))

    expect(await pasteText('10.5')).toBe(false)
    expect(spy).toHaveBeenLastCalledWith(10.5)
    expectValue('10,5')
  })

  it('converts pasted decimal separator when thousandSeparator is a different character', async () => {
    const spy = vi.fn()
    render(() =>
      h(NumberInput, { onChange: spy, thousandSeparator: ' ', allowedDecimalSeparators: [','] }),
    )

    expect(await pasteText('1 234,5')).toBe(false)
    expect(spy).toHaveBeenLastCalledWith(1234.5)
    expectValue('1 234.5')
  })

  it('places the caret after the pasted text once grouping separators are inserted', async () => {
    render(() => h(NumberInput, { thousandSeparator: ' ' }))

    expect(await pasteText('1234567,5')).toBe(false)
    expectValue('1 234 567.5')
    await waitForInputFormatting()
    expect(getInput().selectionStart).toBe(11)
  })

  it('clamps string values on blur when trimLeadingZeroesOnBlur is false', async () => {
    render(() =>
      h(NumberInput, {
        min: 0,
        max: 20,
        decimalScale: 2,
        fixedDecimalScale: true,
        trimLeadingZeroesOnBlur: false,
      }),
    )

    await focusInput()
    await enterText('100')
    await blurInput()
    expectValue('20.00')
  })

  it('does not change in range string values on blur when trimLeadingZeroesOnBlur is false', async () => {
    const spy = vi.fn()
    render(() =>
      h(NumberInput, {
        min: 0,
        max: 20,
        decimalScale: 2,
        fixedDecimalScale: true,
        trimLeadingZeroesOnBlur: false,
        onChange: spy,
      }),
    )

    await focusInput()
    await enterText('5')
    await blurInput()
    expectValue('5.00')
    expect(spy).toHaveBeenLastCalledWith('5.00')
  })

  it('does not clamp string values on blur when clampBehavior is none', async () => {
    render(() => h(NumberInput, { min: 10, max: 50, clampBehavior: 'none' }))

    await focusInput()
    await enterText('007')
    await blurInput()
    expectValue('7')
  })

  it('does not clamp values with trailing decimal separator when clampBehavior is none', async () => {
    render(() => h(NumberInput, { min: 10, max: 50, clampBehavior: 'none' }))

    await focusInput()
    await enterText('100.')
    await blurInput()
    expectValue('100.')
  })

  it('clamps values with more than 15 decimal places on blur', async () => {
    render(() => h(NumberInput, { min: 10, max: 50 }))

    await focusInput()
    await enterText('100.1234567890123456')
    await blurInput()
    expectValue('50')
  })

  it('preserves trailing decimal separator when value is clamped on blur', async () => {
    render(() => h(NumberInput, { min: 10, max: 50 }))

    await focusInput()
    await enterText('100.')
    await blurInput()
    expectValue('50.')
  })

  it('supports inputMode prop', async () => {
    const { rerender } = render(() => h(NumberInput))
    expect(getInput().getAttribute('inputmode')).toBe('decimal')

    await rerender(() => h(NumberInput, { inputMode: 'text' }))
    expect(getInput().getAttribute('inputmode')).toBe('text')

    await rerender(() => h(NumberInput, { defaultValue: BigInt(0), key: 'bigint' }))
    expect(getInput().getAttribute('inputmode')).toBe('numeric')

    await rerender(() =>
      h(NumberInput, { defaultValue: BigInt(0), inputMode: 'text', key: 'bigint' }),
    )
    expect(getInput().getAttribute('inputmode')).toBe('text')
  })

  it('parses input changes and formats display value', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(NumberInput, { onChange, thousandSeparator: ',', prefix: '$' }),
    )
    const input = wrapper.find('input')

    await input.setValue('1234')

    expect(onChange).toHaveBeenLastCalledWith(1234)
    expect((input.element as HTMLInputElement).value).toBe('$1,234')
  })
  it('rejects non-numeric characters', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() => h(NumberInput, { onChange }))
    const input = wrapper.find('input')

    await input.setValue('not a number')

    expect(onChange).not.toHaveBeenCalled()
    expect((input.element as HTMLInputElement).value).toBe('')

    await input.setValue('a1b2c.3d4')

    expect(onChange).toHaveBeenLastCalledWith(12.34)
    expect((input.element as HTMLInputElement).value).toBe('12.34')

    // A minus sign anywhere in the input negates the value.
    await input.setValue('a1b2c.3d-4')

    expect(onChange).toHaveBeenLastCalledWith(-12.34)
    expect((input.element as HTMLInputElement).value).toBe('-12.34')

    await input.setValue('still not a number')

    expect(onChange).toHaveBeenLastCalledWith('')
    expect((input.element as HTMLInputElement).value).toBe('')
  })
  it('hides controls and prevents stepping for values above Number.MAX_SAFE_INTEGER', async () => {
    const onChange = vi.fn()
    const handlersRef = ref<any>(null)
    const wrapper = withProvider(() => h(NumberInput, { onChange, handlersRef }))
    const input = wrapper.find('input')

    await input.setValue('11111111111111111')

    expect((input.element as HTMLInputElement).value).toBe('11111111111111111')
    expect(wrapper.find('.mantine-NumberInput-controls').exists()).toBe(false)

    onChange.mockClear()
    handlersRef.value.increment()
    handlersRef.value.decrement()
    await input.trigger('keydown', { key: 'ArrowUp' })
    await input.trigger('keydown', { key: 'ArrowDown' })

    expect(onChange).not.toHaveBeenCalled()
    expect((input.element as HTMLInputElement).value).toBe('11111111111111111')
  })
  it('allows stepping large bigint values', async () => {
    const onChange = vi.fn()
    const handlersRef = ref<any>(null)
    const wrapper = withProvider(() =>
      h(NumberInput, { defaultValue: 11111111111111111n, onChange, handlersRef }),
    )

    expect(wrapper.find('.mantine-NumberInput-controls').exists()).toBe(true)

    handlersRef.value.increment()
    await nextTick()

    expect(onChange).toHaveBeenLastCalledWith(11111111111111112n)
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('11111111111111112')
  })
  it('clamps value on blur and trims leading zeros', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() => h(NumberInput, { min: 5, max: 10, onChange }))
    const input = wrapper.find('input')

    await input.setValue('001')
    await input.trigger('blur')

    expect(onChange).toHaveBeenLastCalledWith(5)
    expect((input.element as HTMLInputElement).value).toBe('5')
  })
  it('prevents out of range values with strict clampBehavior', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(NumberInput, { defaultValue: 10, max: 10, clampBehavior: 'strict', onChange }),
    )
    const input = wrapper.find('input')

    await input.setValue('100')
    await waitForInputFormatting()

    expect(onChange).not.toHaveBeenCalled()
    expect((input.element as HTMLInputElement).value).toBe('10')
  })
  it('restores rejected strict values without waiting for delayed formatting', async () => {
    const wrapper = withProvider(() =>
      h(NumberInput, { defaultValue: 10, max: 10, clampBehavior: 'strict' }),
    )
    const input = wrapper.find('input')

    await input.setValue('100')

    expect((input.element as HTMLInputElement).value).toBe('10')
  })
  it('keeps suffix fixed while typing', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() => h(NumberInput, { suffix: '%', onChange }))
    const input = wrapper.find('input')

    await input.setValue('1%2%1%2%1%')
    await waitForInputFormatting()

    expect(onChange).toHaveBeenLastCalledWith(12121)
    expect((input.element as HTMLInputElement).value).toBe('12121%')
  })
  it('keeps caret out of prefix and suffix on focus and click', async () => {
    const wrapper = withProvider(() =>
      h(NumberInput, { defaultValue: 123, prefix: '$', suffix: '%' }),
    )
    const input = wrapper.find('input')
    const element = input.element as HTMLInputElement

    element.setSelectionRange(0, 0)
    await input.trigger('focus')
    await waitForInputFormatting()

    expect(element.selectionStart).toBe(1)
    expect(element.selectionEnd).toBe(1)

    element.setSelectionRange(element.value.length, element.value.length)
    await input.trigger('click')
    await waitForInputFormatting()

    expect(element.selectionStart).toBe(4)
    expect(element.selectionEnd).toBe(4)
  })
  it('does not allow negative values when allowNegative is false', async () => {
    const wrapper = withProvider(() => h(NumberInput, { allowNegative: false }))
    const input = wrapper.find('input')

    await input.setValue('-')
    await waitForInputFormatting()

    expect((input.element as HTMLInputElement).value).toBe('')
  })
  it('respects allowDecimal and decimalScale', async () => {
    const integerWrapper = withProvider(() => h(NumberInput, { allowDecimal: false }))
    const integerInput = integerWrapper.find('input')

    await integerInput.setValue('1.2')
    await waitForInputFormatting()

    expect((integerInput.element as HTMLInputElement).value).toBe('1')

    const scaleWrapper = withProvider(() => h(NumberInput, { decimalScale: 2 }))
    const scaleInput = scaleWrapper.find('input')

    await scaleInput.setValue('1.234')
    await waitForInputFormatting()

    expect((scaleInput.element as HTMLInputElement).value).toBe('1.23')
  })
  it('applies fixedDecimalScale while typing', async () => {
    const wrapper = withProvider(() => h(NumberInput, { decimalScale: 2, fixedDecimalScale: true }))
    const input = wrapper.find('input')

    await input.trigger('focus')

    await input.setValue('1')
    expect((input.element as HTMLInputElement).value).toBe('1.00')

    await input.setValue('1.')
    expect((input.element as HTMLInputElement).value).toBe('1.00')

    await input.setValue('1.1')
    expect((input.element as HTMLInputElement).value).toBe('1.10')

    await input.setValue('1.11')
    expect((input.element as HTMLInputElement).value).toBe('1.11')

    await input.setValue('2.')
    expect((input.element as HTMLInputElement).value).toBe('2.00')

    await input.setValue('2.2')
    expect((input.element as HTMLInputElement).value).toBe('2.20')

    await input.setValue('2.22')
    expect((input.element as HTMLInputElement).value).toBe('2.22')

    await input.setValue('')
    expect((input.element as HTMLInputElement).value).toBe('')
  })
  it('keeps the caret before fixed decimal padding while typing', async () => {
    const wrapper = withProvider(() => h(NumberInput, { decimalScale: 2, fixedDecimalScale: true }))
    const input = wrapper.find('input')
    const element = input.element as HTMLInputElement

    await input.setValue('1')
    expect(element.value).toBe('1.00')
    expect(element.selectionStart).toBe(1)

    element.value = '12.00'
    element.setSelectionRange(2, 2)
    await input.trigger('input')

    expect(element.value).toBe('12.00')
    expect(element.selectionStart).toBe(2)

    element.value = '12.300'
    element.setSelectionRange(4, 4)
    await input.trigger('input')

    expect(element.value).toBe('12.30')
    expect(element.selectionStart).toBe(4)
  })
  it('clears fixed decimal padding after all digits are deleted with backspace', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(NumberInput, { defaultValue: 2, decimalScale: 2, fixedDecimalScale: true, onChange }),
    )
    const input = wrapper.find('input')
    const element = input.element as HTMLInputElement

    const pressBackspace = async () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Backspace',
        bubbles: true,
        cancelable: true,
      })
      element.dispatchEvent(event)

      if (!event.defaultPrevented) {
        const position = element.selectionStart ?? 0
        element.value = element.value.slice(0, position - 1) + element.value.slice(position)
        element.setSelectionRange(Math.max(0, position - 1), Math.max(0, position - 1))
        element.dispatchEvent(new Event('input', { bubbles: true }))
      }

      await nextTick()
    }

    element.setSelectionRange(element.value.length, element.value.length)

    await pressBackspace()
    expect(element.value).toBe('2.00')

    await pressBackspace()
    expect(element.value).toBe('2.00')

    await pressBackspace()
    expect(element.value).toBe('')

    await pressBackspace()
    expect(element.value).toBe('')
    expect(onChange.mock.calls.map(([nextValue]) => nextValue)).toEqual(['2.0', ''])
  })
  it('trims leading zeroes on blur without min/max', async () => {
    const wrapper = withProvider(() => h(NumberInput))
    const input = wrapper.find('input')

    await input.setValue('001')
    await input.trigger('blur')

    expect((input.element as HTMLInputElement).value).toBe('1')
  })
  it('normalizes pasted values and invokes the user listener once', async () => {
    const onPaste = vi.fn()
    const wrapper = withProvider(() => h(NumberInput, { onPaste }))
    const input = wrapper.find('input')

    await input.trigger('paste', { clipboardData: { getData: () => '1,234,567' } })
    await nextTick()

    expect((input.element as HTMLInputElement).value).toBe('1234567')
    expect(onPaste).toHaveBeenCalledTimes(1)
  })

  describe('Vue-specific behavior (handlersRef at zero)', () => {
    it.each([
      { initialValue: 1, zero: 0, one: 1 },
      { initialValue: 1n, zero: 0n, one: 1n },
    ])('stops $initialValue at zero when negative values are disabled', async (values) => {
      const onChange = vi.fn()
      const handlersRef = ref<any>(null)
      const { container } = render(() =>
        h(NumberInput, {
          defaultValue: values.initialValue,
          allowNegative: false,
          onChange,
          handlersRef,
        }),
      )
      const input = container.querySelector('input')!

      handlersRef.value.decrement()
      handlersRef.value.decrement()
      await nextTick()

      expect(onChange).toHaveBeenLastCalledWith(values.zero)
      expect(input.value).toBe('0')

      handlersRef.value.increment()
      await nextTick()

      expect(onChange).toHaveBeenLastCalledWith(values.one)
      expect(input.value).toBe('1')
    })
  })
})
