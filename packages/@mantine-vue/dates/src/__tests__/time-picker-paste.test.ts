import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider } from '@mantine-vue/core'
import { DatePickerInput, TimePicker, getParsedTime } from '../index'
import { cleanupRenderedComponents, render } from './test-utils'

cleanupRenderedComponents()

function paste(element: Element, value: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => value } })
  element.dispatchEvent(event)
  return event
}

const fields = () => Array.from(document.querySelectorAll<HTMLInputElement>('input'))

describe('@mantine-vue/dates TimePicker paste', () => {
  it('ignores pasted values with non-numeric time parts', async () => {
    const onChange = vi.fn()
    render(TimePicker, { format: '12h', defaultValue: '22:45', onChange })
    paste(fields()[0], '1:30 PM')
    await nextTick()

    expect(fields()[0].value).toBe('10')
    expect(fields()[1].value).toBe('45')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not change a readOnly picker', async () => {
    const onChange = vi.fn()
    render(TimePicker, { readOnly: true, defaultValue: '10:00', onChange })
    paste(fields()[0], '12:30')
    await nextTick()

    expect(fields()[0].value).toBe('10')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('syncs fields with the clamped value', async () => {
    const onChange = vi.fn()
    render(TimePicker, { max: '10:00', defaultValue: '10:00', onChange })
    paste(fields()[0], '12:30')
    await nextTick()

    expect(fields()[0].value).toBe('10')
    expect(fields()[1].value).toBe('00')
  })

  it('treats non-numeric time parts as missing', () => {
    expect(getParsedTime({ time: 'ab:cd', format: '24h' })).toMatchObject({
      hours: null,
      minutes: null,
    })
  })
})

describe('@mantine-vue/dates PickerInputBase', () => {
  it('closes an open dropdown when the input becomes disabled', async () => {
    const disabled = ref(false)
    const wrapper = mount(
      {
        render: () =>
          h(MantineProvider, { env: 'test' }, () =>
            h(DatePickerInput, {
              label: 'Pick',
              disabled: disabled.value,
              popoverProps: { withinPortal: false, transitionProps: { duration: 0 } },
            }),
          ),
      },
      { attachTo: document.body },
    )

    await wrapper.find('button').trigger('click')
    await nextTick()
    expect(document.querySelector('[data-dates-dropdown]')).not.toBe(null)

    disabled.value = true
    await nextTick()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    const dropdown = document.querySelector<HTMLElement>('[data-dates-dropdown]')
    expect(!dropdown || dropdown.style.display === 'none').toBe(true)
    wrapper.unmount()
  })
})
