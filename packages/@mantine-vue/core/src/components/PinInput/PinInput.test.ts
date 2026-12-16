import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { fireEvent, render, tests, userEvent, flush } from '@mantine-vue-tests/core'
import { MantineProvider } from '../../core'
import { PinInput } from './PinInput'

/** Takes a DOM node, or a Vue Test Utils wrapper (returns its DOM wrappers). */
function getInputs(container: ParentNode = document.body): any {
  if (typeof (container as any).findAll === 'function') {
    return (container as any).findAll('input.mantine-PinInput-input')
  }

  return container.querySelectorAll<HTMLInputElement>('.mantine-PinInput-input')
}

const getInputValues = (container: ParentNode = document.body) =>
  Array.from(getInputs(container) as NodeListOf<HTMLInputElement>).map((input) => input.value)

/** Sets the value of a field and fires the `input` event. */
const change = (input: HTMLInputElement, value: string | number) =>
  fireEvent.input(input, String(value))

/**
 * Presses a key on the focused field: unless the
 * keydown is prevented, a character replaces the selection and Backspace/Delete edit it.
 */
async function pressKey(key: string) {
  const input = document.activeElement as HTMLInputElement
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  input.dispatchEvent(event)

  if (!event.defaultPrevented) {
    const start = input.selectionStart ?? input.value.length
    const end = input.selectionEnd ?? start

    if (key === 'Backspace' || key === 'Delete') {
      const from = start === end ? Math.max(0, key === 'Backspace' ? start - 1 : start) : start
      const to = start === end && key === 'Delete' ? end + 1 : end
      input.value = input.value.slice(0, from) + input.value.slice(to)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    } else if (key.length === 1) {
      input.value = input.value.slice(0, start) + key + input.value.slice(end)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }

  input.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
  await nextTick()
}

async function paste(input: HTMLInputElement, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  await fireEvent.dispatch(input, event)
}

/** Renders `PinInput` with the given props and returns the Vue Test Utils wrapper. */
function withProvider(props: Record<string, any>) {
  return render(() => h(PinInput, props)).wrapper
}

function getRoot(wrapper: ReturnType<typeof withProvider>) {
  return wrapper.find('.mantine-PinInput-root')
}

function getInputWrappers(wrapper: ReturnType<typeof withProvider>) {
  return wrapper.findAll('.mantine-PinInput-pinInput')
}

describe('@mantine-vue/core/PinInput', () => {
  tests.itSupportsSystemProps({
    component: PinInput,
    props: {},
    varsResolver: true,
    displayName: 'PinInput',
    stylesApiSelectors: ['root', 'pinInput', 'input'],
    providerStylesApi: false,
    attributes: false,
  })

  tests.itSupportsSharedInputDefaults({
    component: PinInput,
    props: {},
    componentName: 'PinInput',
    withWrapper: false,
  })

  it('renders correct number of inputs based on length prop', () => {
    const { container } = render(() => h(PinInput, { length: 5 }))
    expect(getInputs(container)).toHaveLength(5)
  })

  it('renders 4 inputs by default', () => {
    const { container } = render(() => h(PinInput))
    expect(getInputs(container)).toHaveLength(4)
  })

  it('renders with defaultValue', () => {
    const { container } = render(() => h(PinInput, { length: 4, defaultValue: '1234' }))
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('renders with partial defaultValue', () => {
    const { container } = render(() => h(PinInput, { length: 4, defaultValue: '12' }))
    expect(getInputValues(container)).toEqual(['1', '2', '', ''])
  })

  it('renders controlled value', () => {
    const { container } = render(() => h(PinInput, { length: 4, modelValue: 'abcd' }))
    expect(getInputValues(container)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('display only one character in an input', () => {
    const { container } = render(() => h(PinInput, { length: 6 }))
    expect(getInputs(container)[0].value.length).toBeLessThan(2)
  })

  it('display only one character in an input with `defaultValue` property', () => {
    const { container } = render(() => h(PinInput, { length: 6, defaultValue: '123456' }))
    expect(getInputs(container)[2].value.length).toBe(1)
  })

  it('onChange is called after typing', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(PinInput, { type: 'number', length: 6, onChange: spy }))

    await change(getInputs(container)[1], '1')

    expect(spy).toHaveBeenCalled()
  })

  it('onChange is called with full value string', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(PinInput, { length: 4, onChange: spy }))

    await change(getInputs(container)[0], 'a')
    expect(spy).toHaveBeenLastCalledWith('a')

    await change(getInputs(container)[1], 'b')
    expect(spy).toHaveBeenLastCalledWith('ab')
  })

  it('onChange trims whitespace from value', async () => {
    const spy = vi.fn()
    const { container } = render(() =>
      h(PinInput, { length: 4, onChange: spy, defaultValue: '12' }),
    )

    await change(getInputs(container)[2], '3')
    expect(spy).toHaveBeenLastCalledWith('123')
  })

  it('onComplete is called on last input', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(PinInput, { onComplete: spy }))

    expect(getInputs(container)).toHaveLength(4)

    for (const element of getInputs(container)) {
      await change(element, '1')
    }

    expect(spy).toHaveBeenCalledWith('1111')
  })

  it('onComplete is called only once when all inputs are filled', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(PinInput, { length: 4, onComplete: spy }))

    for (const element of getInputs(container)) {
      await change(element, 'x')
    }

    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('xxxx')
  })

  it('onComplete is not called when value is incomplete', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(PinInput, { length: 4, onComplete: spy }))

    await change(getInputs(container)[0], '1')
    await change(getInputs(container)[1], '2')
    await change(getInputs(container)[2], '3')

    expect(spy).not.toHaveBeenCalled()
  })

  it('focus first input on mount with `autoFocus` property', async () => {
    const { container } = render(() => h(PinInput, { length: 6, autoFocus: true }))
    await nextTick()
    expect(document.activeElement).toBe(getInputs(container)[0])
  })

  it('moves focus to next input after typing', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await pressKey('1')

    expect(document.activeElement).toBe(inputs[1])
  })

  it('does not move focus when manageFocus is false', async () => {
    const { container } = render(() => h(PinInput, { length: 4, manageFocus: false }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await change(inputs[0], '1')

    expect(document.activeElement).toBe(inputs[0])
  })

  it('stay focused on last element on initial backspace press', async () => {
    const { container } = render(() => h(PinInput, { length: 5 }))
    expect(getInputs(container)).toHaveLength(5)

    let key = 0
    for (const element of getInputs(container)) {
      await change(element, key++)
    }

    await pressKey('Backspace')
    expect(document.activeElement).toBe(getInputs(container)[4])
  })

  it('inputs except the last element should not need two backspace press to shift focus to prev element', async () => {
    const { container } = render(() => h(PinInput, { length: 5 }))
    expect(getInputs(container)).toHaveLength(5)

    let key = 0
    for (const element of getInputs(container)) {
      await change(element, key++)
    }

    await pressKey('Backspace')
    expect(document.activeElement).toBe(getInputs(container)[4])

    await pressKey('Backspace')
    expect(document.activeElement).toBe(getInputs(container)[3])

    await pressKey('Backspace')
    expect(document.activeElement).toBe(getInputs(container)[2])

    await pressKey('Backspace')
    expect(document.activeElement).toBe(getInputs(container)[1])

    await pressKey('Backspace')
    expect(document.activeElement).toBe(getInputs(container)[0])
  })

  it('backspace on first input does not throw', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await pressKey('Backspace')

    expect(document.activeElement).toBe(inputs[0])
  })

  it('ArrowRight moves focus to next input', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await pressKey('ArrowRight')

    expect(document.activeElement).toBe(inputs[1])
  })

  it('ArrowLeft moves focus to previous input', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[2])
    await pressKey('ArrowLeft')

    expect(document.activeElement).toBe(inputs[1])
  })

  it('ArrowRight on last input stays on last input', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[3])
    await pressKey('ArrowRight')

    expect(document.activeElement).toBe(inputs[3])
  })

  it('ArrowLeft on first input stays on first input', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await pressKey('ArrowLeft')

    expect(document.activeElement).toBe(inputs[0])
  })

  it('Delete key clears current input value', async () => {
    const { container } = render(() => h(PinInput, { length: 4, defaultValue: '1234' }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[1])
    await pressKey('Delete')

    expect(getInputValues(container)).toEqual(['1', '', '3', '4'])
  })

  it('Space key moves focus to next input', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await pressKey(' ')

    expect(document.activeElement).toBe(inputs[1])
  })

  it('inputs will be filled when the value is bigger than 2 chars(ex: Gboard paste action from keypad)', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(PinInput, { onComplete: spy, length: 6 }))

    const expectedValue = '123456'
    await change(getInputs(container)[0], expectedValue)
    expect(spy).toHaveBeenCalledWith(expectedValue)
  })

  it('paste fills multiple inputs', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await paste(inputs[0], '1234')

    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('paste with full value focuses the last input', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await paste(inputs[0], '1234')

    expect(document.activeElement).toBe(inputs[3])
  })

  it('paste with partial value focuses the next empty input', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await paste(inputs[0], '12')

    expect(document.activeElement).toBe(inputs[2])
  })

  it('paste with longer value than length truncates', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await paste(inputs[0], '123456789')

    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('paste ignores invalid characters based on type', async () => {
    const { container } = render(() => h(PinInput, { length: 4, type: 'number' }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await paste(inputs[0], 'abcd')

    // Invalid paste should not change values
    expect(getInputValues(container)).toEqual(['', '', '', ''])
  })

  it('paste with whitespace strips whitespace', async () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await paste(inputs[0], '1 2 3 4')

    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('type="number" only accepts numeric input', async () => {
    const spy = vi.fn()
    const { container } = render(() => h(PinInput, { length: 4, type: 'number', onChange: spy }))
    const inputs = getInputs(container)

    await change(inputs[0], 'a')
    expect(getInputValues(container)[0]).toBe('')

    await change(inputs[0], '5')
    expect(getInputValues(container)[0]).toBe('5')
  })

  it('type="alphanumeric" accepts letters and numbers', async () => {
    const { container } = render(() => h(PinInput, { length: 4, type: 'alphanumeric' }))
    const inputs = getInputs(container)

    await change(inputs[0], 'a')
    expect(getInputValues(container)[0]).toBe('a')

    await change(inputs[1], '5')
    expect(getInputValues(container)[1]).toBe('5')
  })

  it('type="alphanumeric" rejects special characters', async () => {
    const { container } = render(() => h(PinInput, { length: 4, type: 'alphanumeric' }))
    const inputs = getInputs(container)

    await change(inputs[0], '@')
    expect(getInputValues(container)[0]).toBe('')

    await change(inputs[0], '!')
    expect(getInputValues(container)[0]).toBe('')
  })

  it('custom RegExp type validates correctly', async () => {
    const { container } = render(() => h(PinInput, { length: 4, type: /^[a-f]+$/ }))
    const inputs = getInputs(container)

    await change(inputs[0], 'a')
    expect(getInputValues(container)[0]).toBe('a')

    await change(inputs[1], 'z')
    expect(getInputValues(container)[1]).toBe('')

    await change(inputs[1], 'f')
    expect(getInputValues(container)[1]).toBe('f')
  })

  it('disabled inputs cannot be focused', () => {
    const { container } = render(() => h(PinInput, { length: 4, disabled: true }))
    getInputs(container).forEach((input) => {
      expect(input.disabled).toBe(true)
    })
  })

  it('readOnly inputs have readOnly attribute', () => {
    const { container } = render(() => h(PinInput, { length: 4, readOnly: true }))
    getInputs(container).forEach((input) => {
      expect(input.hasAttribute('readonly')).toBe(true)
    })
  })

  it('readOnly does not change value on Delete', async () => {
    const { container } = render(() => h(PinInput, { defaultValue: '1234', readOnly: true }))
    await fireEvent.keyDown(getInputs(container)[0], { key: 'Delete' })
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('readOnly does not change value on Backspace', async () => {
    const { container } = render(() => h(PinInput, { defaultValue: '1234', readOnly: true }))
    await fireEvent.keyDown(getInputs(container)[3], { key: 'Backspace' })
    await fireEvent.keyDown(getInputs(container)[1], { key: 'Backspace' })
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('readOnly does not change value on paste', async () => {
    const { container } = render(() => h(PinInput, { defaultValue: '1234', readOnly: true }))
    await paste(getInputs(container)[0], '5678')
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('readOnly keeps arrow key focus navigation', async () => {
    const { container } = render(() => h(PinInput, { defaultValue: '1234', readOnly: true }))
    const inputs = getInputs(container)
    inputs[0].focus()
    await fireEvent.keyDown(inputs[0], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(inputs[1])
  })

  it('error prop applies error styles', () => {
    const { container } = render(() => h(PinInput, { length: 4, error: true }))
    getInputs(container).forEach((input) => {
      expect(input.getAttribute('data-error')).toBe('true')
    })
  })

  it('mask prop sets input type to password', () => {
    const { container } = render(() => h(PinInput, { length: 4, mask: true }))
    getInputs(container).forEach((input) => {
      expect(input.getAttribute('type')).toBe('password')
    })
  })

  it('renders custom placeholder', () => {
    const { container } = render(() => h(PinInput, { length: 4, placeholder: '*' }))
    getInputs(container).forEach((input) => {
      expect(input.getAttribute('placeholder')).toBe('*')
    })
  })

  it('placeholder is hidden when input is focused', async () => {
    const { container } = render(() => h(PinInput, { length: 4, placeholder: '○' }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])

    expect(inputs[0].getAttribute('placeholder')).toBe('')
    expect(inputs[1].getAttribute('placeholder')).toBe('○')
  })

  it('controlled value updates inputs', async () => {
    const { container, rerender } = render(() => h(PinInput, { length: 4, modelValue: '12' }))
    expect(getInputValues(container)).toEqual(['1', '2', '', ''])

    await rerender(() => h(PinInput, { length: 4, modelValue: '1234' }))
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])
  })

  it('controlled value can be reset to empty', async () => {
    const { container, rerender } = render(() => h(PinInput, { length: 4, modelValue: '1234' }))
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])

    await rerender(() => h(PinInput, { length: 4, modelValue: '' }))
    expect(getInputValues(container)).toEqual(['', '', '', ''])
  })

  it('hidden input has correct name and form attributes', () => {
    const { container } = render(() => h(PinInput, { length: 4, name: 'pin', form: 'myForm' }))
    const hiddenInput = container.querySelector('input[type="hidden"]')!

    expect(hiddenInput.getAttribute('name')).toBe('pin')
    expect(hiddenInput.getAttribute('form')).toBe('myForm')
  })

  it('hidden input value reflects current pin value', () => {
    const { container } = render(() => h(PinInput, { length: 4, defaultValue: '1234' }))
    const hiddenInput = container.querySelector<HTMLInputElement>('input[type="hidden"]')!

    expect(hiddenInput.value).toBe('1234')
  })

  it('oneTimeCode adds autocomplete attribute by default', () => {
    const { container } = render(() => h(PinInput, { length: 4 }))
    getInputs(container).forEach((input) => {
      expect(input.getAttribute('autocomplete')).toBe('one-time-code')
    })
  })

  it('oneTimeCode={false} sets autocomplete to off', () => {
    const { container } = render(() => h(PinInput, { length: 4, oneTimeCode: false }))
    getInputs(container).forEach((input) => {
      expect(input.getAttribute('autocomplete')).toBe('off')
    })
  })

  it('getInputProps allows customizing individual inputs', () => {
    const { container } = render(() =>
      h(PinInput, {
        length: 4,
        getInputProps: (index: number) => ({ 'data-testid': `pin-${index}` }),
      }),
    )

    expect(container.querySelector('[data-testid="pin-0"]')).not.toBe(null)
    expect(container.querySelector('[data-testid="pin-1"]')).not.toBe(null)
    expect(container.querySelector('[data-testid="pin-2"]')).not.toBe(null)
    expect(container.querySelector('[data-testid="pin-3"]')).not.toBe(null)
  })

  it('handles dynamic length changes', async () => {
    const { container, rerender } = render(() => h(PinInput, { length: 4, defaultValue: '1234' }))
    expect(getInputs(container)).toHaveLength(4)
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4'])

    await rerender(() => h(PinInput, { length: 6, defaultValue: '1234' }))
    expect(getInputs(container)).toHaveLength(6)
    expect(getInputValues(container)).toEqual(['1', '2', '3', '4', '', ''])
  })

  it('typing the same value as current moves focus to next', async () => {
    const { container } = render(() => h(PinInput, { length: 4, defaultValue: '1' }))
    const inputs = getInputs(container)

    await userEvent.click(inputs[0])
    await fireEvent.keyDown(inputs[0], { key: '1' })

    // The focus should move to next input when pressing same key
    expect(document.activeElement).toBe(inputs[1])
  })

  it('sets root size variable based on size prop', () => {
    const wrapper = withProvider({ size: 'xl' })

    expect(getRoot(wrapper).element.style.getPropertyValue('--pin-input-size')).toBe(
      'var(--pin-input-size-xl)',
    )
  })
  it('updates root size variable when size changes', async () => {
    const size = ref('sm')
    const target = document.createElement('div')
    document.body.appendChild(target)
    const wrapper = mount(
      {
        render: () => h(MantineProvider, { env: 'test' }, () => h(PinInput, { size: size.value })),
      },
      { attachTo: target },
    )

    expect(getRoot(wrapper).element.style.getPropertyValue('--pin-input-size')).toBe(
      'var(--pin-input-size-sm)',
    )

    size.value = 'xl'
    await nextTick()

    expect(getRoot(wrapper).element.style.getPropertyValue('--pin-input-size')).toBe(
      'var(--pin-input-size-xl)',
    )
  })
  it('sets input padding variable to 0 on input wrappers', () => {
    const wrapper = withProvider({ length: 2 })

    expect(getInputWrappers(wrapper)).toHaveLength(2)
    getInputWrappers(wrapper).forEach((inputWrapper) => {
      expect(inputWrapper.element.style.getPropertyValue('--input-padding')).toBe('0')
      expect(inputWrapper.element.style.getPropertyValue('--input-text-align')).toBe('center')
    })
  })
  it('calls onChange with joined value and onComplete once', async () => {
    const onChange = vi.fn()
    const onComplete = vi.fn()
    const wrapper = withProvider({ length: 2, onChange, onComplete })
    const inputs = getInputs(wrapper)

    await inputs[0].setValue('1')
    expect(onChange).toHaveBeenLastCalledWith('1')
    expect(onComplete).not.toHaveBeenCalled()

    await inputs[1].setValue('2')
    expect(onChange).toHaveBeenLastCalledWith('12')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('12')
  })
  it('sets mask, readonly, disabled, autocomplete, and custom input props', () => {
    const wrapper = withProvider({
      length: 2,
      mask: true,
      readOnly: true,
      disabled: true,
      oneTimeCode: false,
      getInputProps: (index: number) => ({ 'data-index': index }),
    })

    getInputs(wrapper).forEach((input, index) => {
      expect(input.attributes('type')).toBe('password')
      expect(input.attributes('readonly')).toBeDefined()
      expect(input.attributes('disabled')).toBeDefined()
      expect(input.attributes('autocomplete')).toBe('off')
      expect(input.attributes('data-index')).toBe(String(index))
    })
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string>('')
      const { container } = render(() =>
        h(PinInput, {
          length: 2,
          modelValue: value.value,
          'onUpdate:modelValue': (next: string) => (value.value = next),
        }),
      )
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="text"]')

      await fireEvent.input(inputs[0], '7')
      expect(value.value).toBe('7')

      value.value = '12'
      await flush()
      expect(Array.from(inputs).map((input) => input.value)).toEqual(['1', '2'])
    })
  })
})
