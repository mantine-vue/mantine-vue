import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { MaskedDateInput } from '../index'
import { cleanupRenderedComponents, render } from './test-utils'

cleanupRenderedComponents()

const labels = {
  dayInputLabel: 'test-day',
  monthInputLabel: 'test-month',
  yearInputLabel: 'test-year',
  hoursInputLabel: 'test-hours',
  minutesInputLabel: 'test-minutes',
  secondsInputLabel: 'test-seconds',
}

const field = (label: string) =>
  document.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!

const flush = async () => {
  await nextTick()
  await nextTick()
}

/** Types like a user: keydown (cancelable), then the text edit at the selection, into the focused element. */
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

/** Pastes into the focused element, applying the default text edit when not prevented. */
async function paste(element: HTMLInputElement, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  element.dispatchEvent(event)
  if (!event.defaultPrevented) {
    element.value = text
    element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
  }
  await flush()
}

const hiddenValue = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value

describe('@mantine-vue/dates MaskedDateInput typing and pasting', () => {
  it('accepts typed custom separators when overwriting a filled date and time', async () => {
    const onChange = vi.fn()
    render(MaskedDateInput, {
      ...labels,
      withTime: true,
      withDropdown: false,
      dateSeparator: '.',
      timeSeparator: 'h',
      fieldsOrder: ['month', 'day', 'year'],
      defaultValue: '2023-08-15 09:45:00',
      onChange,
    })

    await userType(field('test-month'), '1.5.20261h30')
    expect(onChange).toHaveBeenLastCalledWith('2026-01-05 01:30:00')
  })

  it.each([
    ['2027-04-05', '31052027', '2027-05-31'],
    ['2027-02-02', '29032027', '2027-03-29'],
    ['2027-02-02', '30032027', '2027-03-30'],
    ['2027-02-02', '29022028', '2028-02-29'],
  ])('preserves the typed day when overwriting %s with %s', async (initial, keys, expected) => {
    const value = ref<string | null>(initial)
    render({
      setup: () => () =>
        h(MaskedDateInput, {
          ...labels,
          modelValue: value.value,
          'onUpdate:modelValue': (next: string | null) => (value.value = next),
          name: 'start',
        }),
    })
    await flush()
    await userType(field('test-day'), keys)
    expect(hiddenValue('start')).toBe(expected)
    expect(field('test-day').value).toBe(expected.slice(-2))
  })

  it('submits the last valid day when leaving an overflowing day in place', async () => {
    const spy = vi.fn()
    render(MaskedDateInput, { ...labels, defaultValue: '2027-04-05', name: 'start', onChange: spy })

    const day = field('test-day')
    await userType(day, '31')
    expect(day.value).toBe('31')
    expect(day.getAttribute('aria-invalid')).toBe('true')
    expect(hiddenValue('start')).toBe('')

    day.blur()
    day
      .closest('[role="group"]')
      ?.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }))
    await flush()
    expect(day.value).toBe('30')
    expect(hiddenValue('start')).toBe('2027-04-30')
    expect(spy).toHaveBeenLastCalledWith('2027-04-30')
  })

  it.each([
    [{}, '05/01/2026', '2026-01-05'],
    [{ fieldsOrder: ['year', 'day', 'month'], dateSeparator: '-' }, '2026-05-01', '2026-05-01'],
    [{ fieldsOrder: ['year', 'day', 'month'], dateSeparator: '-' }, '2026-15-01', '2026-01-15'],
    [
      { fieldsOrder: ['month', 'day', 'year'], withTime: true },
      '1/5/2026 09:30',
      '2026-01-05 09:30:00',
    ],
    [
      {
        fieldsOrder: ['day', 'month', 'year'],
        dateSeparator: '-',
        timeSeparator: '.',
        withTime: true,
        withSeconds: true,
        format: '12h',
        amPmLabels: { am: 'a.m.', pm: 'p.m.' },
      },
      '5-1-2026 1.15.30 p.m.',
      '2026-01-05 13:15:30',
    ],
  ] as [Record<string, any>, string, string][])(
    'pastes a formatted or ISO date with %j',
    async (props, pasted, expected) => {
      const onChange = vi.fn()
      render(MaskedDateInput, { ...labels, ...props, name: 'start', onChange })
      const month = field('test-month')
      month.focus()
      await paste(month, pasted)
      expect(onChange).toHaveBeenLastCalledWith(expected)
      expect(hiddenValue('start')).toBe(expected)
    },
  )

  it('keeps invalid pastes out of individual fields but accepts a single field value', async () => {
    const onChange = vi.fn()
    render(MaskedDateInput, { ...labels, onChange })
    const day = field('test-day')
    day.focus()
    for (const text of ['junk 19', '31/02/2026', '05/01/2026 junk', '2026']) {
      await paste(day, text)
      expect(day.value).toBe('')
    }
    expect(onChange).not.toHaveBeenCalled()
    await paste(day, '15')
    expect(day.value).toBe('15')
  })

  it('uses the custom paste parser instead of the displayed format', async () => {
    const onChange = vi.fn()
    render(MaskedDateInput, {
      ...labels,
      onChange,
      pasteSplit: () => ({ day: 1, month: 5, year: 2026 }),
    })
    const day = field('test-day')
    day.focus()
    await paste(day, '05/01/2026')
    expect(onChange).toHaveBeenCalledWith('2026-05-01')
  })
})
