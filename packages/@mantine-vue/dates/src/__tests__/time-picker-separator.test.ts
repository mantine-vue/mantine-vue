import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { TimePicker } from '../index'
import { cleanupRenderedComponents, render } from './test-utils'

cleanupRenderedComponents()

const flush = async () => {
  await nextTick()
  await nextTick()
}

async function userType(start: HTMLInputElement, text: string) {
  start.focus()
  start.select()
  await flush()
  for (const key of text) {
    const element = document.activeElement as HTMLInputElement
    const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    element.dispatchEvent(keydown)
    if (!keydown.defaultPrevented) {
      const from = element.selectionStart ?? element.value.length
      const to = element.selectionEnd ?? from
      element.value = element.value.slice(0, from) + key + element.value.slice(to)
      element.setSelectionRange(from + 1, from + 1)
      element.dispatchEvent(new InputEvent('input', { bubbles: true, data: key }))
    }
    await flush()
  }
}

const spinInputs = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('[role="spinbutton"]'))

describe('@mantine-vue/dates TimePicker separators and clear button', () => {
  it.each([
    ['1:30', '01:30'],
    ['1!3:30', '13:30'],
  ])('enters %s using only the displayed separator to advance focus', async (keys, expected) => {
    const onChange = vi.fn()
    render(TimePicker, { onChange })
    await userType(spinInputs()[0], keys)
    expect(onChange).toHaveBeenLastCalledWith(expected)
  })

  it.each([
    [undefined, undefined, 'sm'],
    ['lg', undefined, 'lg'],
    ['lg', 'xs', 'xs'],
  ] as const)(
    'uses the correct clear button size for size=%s and override=%s',
    async (size, override, expected) => {
      render(TimePicker, {
        clearable: true,
        defaultValue: '12:00',
        size,
        clearButtonProps: { 'aria-label': 'Clear', size: override },
      })
      await flush()
      const button = document.querySelector('button[aria-label="Clear"]')!
      expect(button.getAttribute('data-size')).toBe(expected)
    },
  )
})
