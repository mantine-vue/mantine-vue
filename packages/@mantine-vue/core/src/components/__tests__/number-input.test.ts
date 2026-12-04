import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider, NumberFormatter, NumberInput, formatNumber } from '../../index'
import { getCaretPositionAfterPaste, normalizePastedValue } from '../NumberInput/number-input-utils'

function withProvider(component: any, options: Record<string, any> = {}) {
  return mount(
    {
      render: () => h(MantineProvider, { env: 'test' }, () => component()),
    },
    options,
  )
}

async function waitForInputFormatting() {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
  await nextTick()
}

describe('@mantine-vue/core NumberFormatter', () => {
  it('formats numbers with separators, decimal scale, prefix and suffix', () => {
    expect(
      formatNumber(1000000.5, {
        thousandSeparator: ',',
        decimalScale: 2,
        fixedDecimalScale: true,
        prefix: '$',
        suffix: ' USD',
      }),
    ).toBe('$1,000,000.50 USD')
    expect(formatNumber(100000, { thousandSeparator: ',', thousandsGroupStyle: 'lakh' })).toBe(
      '1,00,000',
    )
  })

  it('renders formatted text and nothing for undefined values', () => {
    const wrapper = withProvider(() =>
      h('div', [
        h(NumberFormatter, { value: 1234, thousandSeparator: ',' }),
        h(NumberFormatter, { value: undefined }),
      ]),
    )

    expect(wrapper.find('span').text()).toBe('1,234')
  })
})

describe('@mantine-vue/core NumberInput', () => {
  it('respects an explicit inputMode prop', () => {
    const wrapper = withProvider(() => h(NumberInput, { inputMode: 'numeric' }))
    expect(wrapper.find('input').attributes('inputmode')).toBe('numeric')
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

  it('does not step when a keydown listener prevents default', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(NumberInput, {
        defaultValue: 5,
        onChange,
        onKeydown: (event: KeyboardEvent) => event.preventDefault(),
      }),
    )
    const input = wrapper.find('input')

    await input.trigger('keydown', { key: 'ArrowUp' })
    await input.trigger('keydown', { key: 'ArrowDown' })

    expect(onChange).not.toHaveBeenCalled()
    expect((input.element as HTMLInputElement).value).toBe('5')
  })

  it('rejects non-numeric characters', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() => h(NumberInput, { onChange }))
    const input = wrapper.find('input')

    await input.setValue('not a number')

    expect(onChange).not.toHaveBeenCalled()
    expect((input.element as HTMLInputElement).value).toBe('')

    await input.setValue('a1b2c.3d-4')

    expect(onChange).toHaveBeenLastCalledWith(12.34)
    expect((input.element as HTMLInputElement).value).toBe('12.34')

    await input.setValue('still not a number')

    expect(onChange).toHaveBeenLastCalledWith('')
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('supports increment/decrement controls and handlersRef', async () => {
    const onChange = vi.fn()
    const handlersRef = ref<any>(null)
    const wrapper = withProvider(() =>
      h(NumberInput, { defaultValue: 2, step: 3, onChange, handlersRef }),
    )
    const controls = wrapper.findAll('.mantine-NumberInput-control')

    await controls[0].trigger('pointerdown')
    expect(onChange).toHaveBeenLastCalledWith(5)

    await controls[1].trigger('pointerdown')
    expect(onChange).toHaveBeenLastCalledWith(2)

    handlersRef.value.increment()
    await nextTick()
    expect(onChange).toHaveBeenLastCalledWith(5)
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

  it.each([
    { initialValue: 1, zero: 0, one: 1 },
    { initialValue: 1n, zero: 0n, one: 1n },
  ])('stops $initialValue at zero when negative values are disabled', async (values) => {
    const onChange = vi.fn()
    const handlersRef = ref<any>(null)
    const wrapper = withProvider(() =>
      h(NumberInput, {
        defaultValue: values.initialValue,
        allowNegative: false,
        onChange,
        handlersRef,
      }),
    )
    const input = wrapper.find('input')

    handlersRef.value.decrement()
    handlersRef.value.decrement()
    await nextTick()

    expect(onChange).toHaveBeenLastCalledWith(values.zero)
    expect((input.element as HTMLInputElement).value).toBe('0')

    handlersRef.value.increment()
    await nextTick()

    expect(onChange).toHaveBeenLastCalledWith(values.one)
    expect((input.element as HTMLInputElement).value).toBe('1')
  })

  it('steps with keyboard and respects max callback', async () => {
    const onChange = vi.fn()
    const onMaxReached = vi.fn()
    const wrapper = withProvider(() =>
      h(NumberInput, {
        defaultValue: 9,
        min: 0,
        max: 10,
        step: 2,
        onChange,
        onMaxReached,
      }),
    )
    const input = wrapper.find('input')

    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(onChange).toHaveBeenLastCalledWith(10)
    expect(onMaxReached).toHaveBeenCalledTimes(1)

    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(onChange).toHaveBeenLastCalledWith(8)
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

  it('hides controls when readOnly is set', () => {
    const wrapper = withProvider(() => h(NumberInput, { readOnly: true }))

    expect(wrapper.find('.mantine-NumberInput-controls').exists()).toBe(false)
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

  it('supports fixedDecimalScale', async () => {
    const wrapper = withProvider(() =>
      h(NumberInput, { defaultValue: 1, decimalScale: 2, fixedDecimalScale: true }),
    )

    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('1.00')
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

  it('uses decimalSeparator while typing', async () => {
    const wrapper = withProvider(() => h(NumberInput, { decimalSeparator: ',' }))
    const input = wrapper.find('input')

    await input.setValue('1.')
    await waitForInputFormatting()

    expect((input.element as HTMLInputElement).value).toBe('1,')
  })

  it('trims leading zeroes on blur without min/max', async () => {
    const wrapper = withProvider(() => h(NumberInput))
    const input = wrapper.find('input')

    await input.setValue('001')
    await input.trigger('blur')

    expect((input.element as HTMLInputElement).value).toBe('1')
  })

  it('clamps string values on blur when leading zero trimming is disabled', async () => {
    const wrapper = withProvider(() =>
      h(NumberInput, { min: 0, max: 20, trimLeadingZeroesOnBlur: false }),
    )
    const input = wrapper.find('input')

    await input.setValue('100')
    await input.trigger('blur')

    expect((input.element as HTMLInputElement).value).toBe('20')
  })
})

describe('@mantine-vue/core NumberInput paste normalization', () => {
  it('normalizes pasted values and invokes the user listener once', async () => {
    const onPaste = vi.fn()
    const wrapper = withProvider(() => h(NumberInput, { onPaste }))
    const input = wrapper.find('input')

    await input.trigger('paste', { clipboardData: { getData: () => '1,234,567' } })
    await nextTick()

    expect((input.element as HTMLInputElement).value).toBe('1234567')
    expect(onPaste).toHaveBeenCalledTimes(1)
  })

  it('distinguishes decimal separators from grouping separators', () => {
    const options = {
      decimalSeparator: '.',
      thousandSeparator: ',',
      allowedDecimalSeparators: ['.', ','],
    }

    expect(normalizePastedValue('1,234,567', options)).toBe('1,234,567')
    expect(normalizePastedValue('12,5', options)).toBe('12.5')
  })

  it('maps the caret through separators introduced by formatting', () => {
    expect(getCaretPositionAfterPaste('1234567.5', 9, '1 234 567.5', '.')).toBe(11)
  })
})
