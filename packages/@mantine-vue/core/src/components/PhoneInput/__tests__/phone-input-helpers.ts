import { afterEach, beforeEach, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { getByRole, render, userEvent } from '@mantine-vue-tests/core'
import { PhoneInput } from '../PhoneInput'

/**
 * Every PhoneInput mount renders all ~235 country options (the combobox keeps its dropdown
 * mounted), so a test with several mounts takes up to ~1.5s alone and over 5s
 * when the full suite loads the machine.
 */
vi.setConfig({ testTimeout: 15_000 })

// Advance caret frames explicitly while leaving other component timers alone.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
})

afterEach(() => {
  vi.useRealTimers()
})

export const testProps = {
  label: 'Phone',
  defaultCountry: 'us',
}

/** Lets Vue render and the caret updates scheduled with `requestAnimationFrame` run. */
export async function flush() {
  await nextTick()
  vi.advanceTimersToNextFrame()
  await flushPromises()
  await nextTick()
}

export async function renderPhone(props: Record<string, any> = {}) {
  const result = render(() => h(PhoneInput, props))
  await flush()
  return result
}

/** Renders `PhoneInput` with reactive props that the test can update. */
export async function renderReactive(initial: Record<string, any>) {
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
export async function renderControlled(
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

export const textbox = () => getByRole('textbox') as HTMLInputElement
export const countryButton = (name: RegExp) => getByRole('button', { name })

/** Sets the value and fires `input`. */
export async function change(input: HTMLInputElement, value: string, caret?: number) {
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
export async function pressKey(key: string, element = document.activeElement as HTMLInputElement) {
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
export async function typeText(element: HTMLInputElement, text: string) {
  await userEvent.click(element)
  element.setSelectionRange(element.value.length, element.value.length)
  await flush()
  for (const char of text) {
    await pressKey(char, element)
  }
}

/** Selects the whole value and deletes it. */
export async function clear(element: HTMLInputElement) {
  element.focus()
  element.setSelectionRange(0, element.value.length)
  await pressKey('Delete', element)
}

/** Pastes `text` at the selection of the focused input. */
export async function paste(text: string, element = document.activeElement as HTMLInputElement) {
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
export async function openCountries(name: RegExp = /United States/) {
  await userEvent.click(countryButton(name))
  await flush()
}

export async function pickCountry(name: RegExp) {
  await userEvent.click(getByRole('option', { name }))
  await flush()
}
