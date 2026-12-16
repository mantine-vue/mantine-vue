import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import {
  fireEvent,
  getByLabelText,
  getByRole,
  inputDefaultProps,
  inputStylesApiSelectors,
  render as renderUi,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { MaskInput } from './MaskInput'

const defaultProps = {
  ...inputDefaultProps,
  mask: '(999) 999-9999',
}

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function render(props: Record<string, any>) {
  return renderUi(() => h(MaskInput, props)).wrapper
}

const inputByLabel = (label: string) => getByLabelText(label) as HTMLInputElement

/** Types each character, replacing the selection at the caret. */
async function typeAtCaret(input: HTMLInputElement, text: string) {
  for (const char of text) {
    const start = input.selectionStart ?? input.value.length
    const end = input.selectionEnd ?? start
    input.value = `${input.value.slice(0, start)}${char}${input.value.slice(end)}`
    input.setSelectionRange(start + 1, start + 1)
    await fireEvent.dispatch(input, new Event('input', { bubbles: true }))
  }
}

describe('@mantine-vue/core/MaskInput', () => {
  tests.itSupportsSystemProps({
    component: MaskInput,
    props: defaultProps,
    displayName: 'MaskInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: MaskInput,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: MaskInput,
    props: defaultProps,
    componentName: 'MaskInput',
  })

  it('formats defaultValue on mount without calling change handlers', () => {
    const onChangeRaw = vi.fn()
    const onComplete = vi.fn()

    renderUi(() =>
      h(MaskInput, {
        mask: '(999) 999-9999',
        label: 'Phone',
        defaultValue: '1234567890',
        onChangeRaw,
        onComplete,
      }),
    )

    expect(inputByLabel('Phone').value).toBe('(123) 456-7890')
    expect(onChangeRaw).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('keeps mask literals that match a token out of the editable slots', async () => {
    const onComplete = vi.fn()
    renderUi(() => h(MaskInput, { mask: '99.08.2026', label: 'Date', onComplete }))

    const input = inputByLabel('Date')
    await userEvent.click(input)
    expect(input.value).toBe('__.08.2026')

    await typeAtCaret(input, '01')
    expect(input.value).toBe('01.08.2026')
    expect(onComplete).toHaveBeenCalledWith('01.08.2026', '01')
  })

  it('reformats the current value when the mask prop changes', async () => {
    const mask = ref('999-999')
    renderUi(() => [
      h(MaskInput, { mask: mask.value, label: 'Code', defaultValue: '123456' }),
      h('button', { type: 'button', onClick: () => (mask.value = '99/99/99') }, 'Swap'),
    ])
    expect(inputByLabel('Code').value).toBe('123-456')

    await userEvent.click(getByRole('button', { name: 'Swap' }))
    expect(inputByLabel('Code').value).toBe('12/34/56')
  })

  it('applies transform to defaultValue on mount', () => {
    renderUi(() =>
      h(MaskInput, {
        mask: 'AAA-999',
        label: 'Code',
        transform: (char: string) => char.toUpperCase(),
        defaultValue: 'abc-123',
      }),
    )

    expect(inputByLabel('Code').value).toBe('ABC-123')
  })

  // A plain form object stores the raw value.
  it('submits raw values with uncontrolled form updates', async () => {
    const handleSubmit = vi.fn()
    const values = { phone: '' }

    renderUi(() =>
      h(
        'form',
        {
          onSubmit: (event: Event) => {
            event.preventDefault()
            handleSubmit({ ...values })
          },
        },
        [
          h(MaskInput, {
            mask: '(999) 999-9999',
            label: 'Phone',
            defaultValue: values.phone,
            onChangeRaw: (raw: string) => (values.phone = raw),
          }),
          h('button', { type: 'submit' }, 'Submit'),
        ],
      ),
    )

    const input = inputByLabel('Phone')
    await userEvent.click(input)
    await typeAtCaret(input, '1234567890')
    await fireEvent.dispatch(
      document.querySelector('form')!,
      new Event('submit', { bubbles: true, cancelable: true }),
    )

    expect(input.value).toBe('(123) 456-7890')
    expect(handleSubmit.mock.calls[0][0]).toStrictEqual({ phone: '1234567890' })
  })

  it('filters invalid input and emits raw and completed values', async () => {
    const onChangeRaw = vi.fn()
    const onComplete = vi.fn()
    const wrapper = render({ mask: '999-999', onChangeRaw, onComplete })
    await wrapper.find('input').setValue('12a3456')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('123-456')
    expect(onChangeRaw).toHaveBeenLastCalledWith('123456', '123-456')
    expect(onComplete).toHaveBeenCalledOnce()
  })

  it('clears value and emits an empty raw value through resetRef', async () => {
    const resetRef = ref<(() => void) | null>(null)
    const onChangeRaw = vi.fn()
    const wrapper = render({ mask: '999-999', resetRef, onChangeRaw })
    await wrapper.find('input').setValue('123')
    resetRef.value!()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('')
    expect(onChangeRaw).toHaveBeenLastCalledWith('', '')
  })

  it('shows slots on focus and hides an empty mask on blur', async () => {
    const wrapper = render({ mask: '99/99', slotChar: '_' })
    const input = wrapper.find('input')
    await input.trigger('focus')
    expect((input.element as HTMLInputElement).value).toBe('__/__')
    await input.trigger('blur')
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('supports custom tokens and transforms', async () => {
    const wrapper = render({
      mask: 'LL-99',
      tokens: { L: /[a-z]/i, '9': /[0-9]/ },
      transform: (char: string) => char.toUpperCase(),
    })
    await wrapper.find('input').setValue('ab12')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('AB-12')
  })

  it('auto-clears incomplete values on blur', async () => {
    const onChangeRaw = vi.fn()
    const wrapper = render({ mask: '999', autoClear: true, onChangeRaw })
    const input = wrapper.find('input')
    await input.setValue('12')
    await input.trigger('blur')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(onChangeRaw).toHaveBeenLastCalledWith('', '')
  })

  describe('Vue-specific behavior', () => {
    const withProvider = (_component: any, props: Record<string, any>) => render(props)

    it('MaskInput applies a mask and emits raw/completed values', async () => {
      const onChangeRaw = vi.fn()
      const onComplete = vi.fn()
      const wrapper = withProvider(MaskInput, { mask: '999-999', onChangeRaw, onComplete })
      const input = wrapper.find('input')

      await input.setValue('12a3456')

      expect((input.element as HTMLInputElement).value).toBe('123-456')
      expect(onChangeRaw).toHaveBeenLastCalledWith('123456', '123-456')
      expect(onComplete).toHaveBeenCalledWith('123-456', '123456')
    })
  })
})
