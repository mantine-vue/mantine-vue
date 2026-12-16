import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import {
  getByRole,
  getByText,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByText,
  render,
  tests,
  userEvent,
  fireEvent,
  flush,
} from '@mantine-vue-tests/core'
import { JsonInput } from './index'

const textarea = () => document.querySelector('textarea')!

/** Focuses the textarea, pastes `text` (when given) and moves focus away. */
async function pasteAndBlur(text?: string) {
  await userEvent.click(textarea())
  if (text !== undefined) {
    await userEvent.paste(textarea(), text)
  }
  await userEvent.tab()
}

describe('@mantine-vue/core/JsonInput', () => {
  tests.itSupportsSystemProps({
    component: JsonInput,
    props: inputDefaultProps,
    displayName: 'JsonInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: JsonInput,
    props: inputDefaultProps,
    selector: 'textarea',
  })

  tests.itSupportsSharedInputDefaults({
    component: JsonInput,
    props: inputDefaultProps,
    componentName: 'JsonInput',
  })

  it('formats JSON on blur when formatOnBlur is true', async () => {
    render(() => h(JsonInput, { formatOnBlur: true, label: 'test' }))
    await pasteAndBlur('{"a":1,"b":2}')
    expect(textarea().value).toBe('{\n  "a": 1,\n  "b": 2\n}')
  })

  it('does not format JSON on blur when formatOnBlur is false', async () => {
    render(() => h(JsonInput, { formatOnBlur: false, label: 'test' }))
    await pasteAndBlur('{"a":1,"b":2}')
    expect(textarea().value).toBe('{"a":1,"b":2}')
  })

  it('does not format invalid JSON', async () => {
    render(() => h(JsonInput, { formatOnBlur: true, label: 'test' }))
    await pasteAndBlur('{"invalid"}')
    expect(textarea().value).toBe('{"invalid"}')
  })

  it('does not format when readOnly is true', async () => {
    render(() =>
      h(JsonInput, { formatOnBlur: true, readOnly: true, label: 'test', defaultValue: '{"a":1}' }),
    )
    await pasteAndBlur()
    expect(textarea().value).toBe('{"a":1}')
  })

  it('does not format empty string', async () => {
    render(() => h(JsonInput, { formatOnBlur: true, label: 'test' }))
    await pasteAndBlur()
    expect(textarea().value).toBe('')
  })

  it('displays validationError when JSON is invalid', async () => {
    render(() => h(JsonInput, { label: 'test', validationError: 'Custom validation error' }))
    await pasteAndBlur('{"invalid"}')
    expect(getByText('Custom validation error')).toBeTruthy()
  })

  it('displays generic error state when validationError is not provided', async () => {
    render(() => h(JsonInput, { label: 'test' }))
    await pasteAndBlur('{"invalid"}')
    expect(textarea().getAttribute('aria-invalid')).toBe('true')
  })

  it('validationError takes precedence over error prop when JSON is invalid', async () => {
    render(() =>
      h(JsonInput, { label: 'test', error: 'External error', validationError: 'Validation error' }),
    )
    await pasteAndBlur('{"invalid"}')
    expect(getByText('Validation error')).toBeTruthy()
    expect(queryAllByText('External error')).toHaveLength(0)
  })

  it('displays error prop when JSON is valid', async () => {
    render(() =>
      h(JsonInput, { label: 'test', error: 'External error', validationError: 'Validation error' }),
    )
    await pasteAndBlur('{"valid": true}')
    expect(getByText('External error')).toBeTruthy()
    expect(queryAllByText('Validation error')).toHaveLength(0)
  })

  it('accepts custom serialize function', async () => {
    const serialize = (val: any) => JSON.stringify(val, null, 4)
    render(() => h(JsonInput, { formatOnBlur: true, serialize, label: 'test' }))
    await pasteAndBlur('{"a":1}')
    expect(textarea().value).toBe('{\n    "a": 1\n}')
  })

  it('accepts custom deserialize function', async () => {
    const deserialize = (val: string) => (val === 'custom' ? { custom: true } : JSON.parse(val))
    render(() => h(JsonInput, { formatOnBlur: true, deserialize, label: 'test' }))
    await pasteAndBlur('custom')
    expect(textarea().value).toBe('{\n  "custom": true\n}')
  })

  it('validates using custom deserialize function', async () => {
    const deserialize = (val: string) => {
      if (val === 'valid-custom') {
        return { valid: true }
      }
      throw new Error('Invalid custom format')
    }
    render(() => h(JsonInput, { deserialize, validationError: 'Invalid format', label: 'test' }))
    await pasteAndBlur('invalid-custom')
    expect(getByText('Invalid format')).toBeTruthy()
  })

  it('handles empty string as valid JSON', async () => {
    const { container } = render(() =>
      h(JsonInput, { label: 'test', validationError: 'Invalid JSON' }),
    )
    await pasteAndBlur()
    expect(queryAllByText('Invalid JSON')).toHaveLength(0)
    expect(container.querySelector('[data-invalid]')).toBe(null)
  })

  it('handles whitespace-only string as valid JSON', async () => {
    const { container } = render(() =>
      h(JsonInput, { label: 'test', validationError: 'Invalid JSON' }),
    )
    await pasteAndBlur('   \n  \t  ')
    expect(queryAllByText('Invalid JSON')).toHaveLength(0)
    expect(container.querySelector('[data-invalid]')).toBe(null)
  })

  it('shows validation error on mount with initial invalid value', () => {
    render(() =>
      h(JsonInput, { defaultValue: '{"invalid"}', label: 'test', validationError: 'Invalid JSON' }),
    )
    expect(getByText('Invalid JSON')).toBeTruthy()
  })

  it('shows validation error on first blur with initial invalid value', async () => {
    render(() =>
      h(JsonInput, { defaultValue: '{"invalid"}', label: 'test', validationError: 'Invalid JSON' }),
    )
    await pasteAndBlur()
    expect(getByText('Invalid JSON')).toBeTruthy()
  })

  it('calls onChange with updated value', async () => {
    const spy = vi.fn()
    render(() => h(JsonInput, { label: 'test', onChange: spy }))
    await userEvent.click(textarea())
    await userEvent.paste(textarea(), '{"a":1}')
    expect(spy).toHaveBeenCalledWith('{"a":1}')
  })

  it('calls onChange with formatted value when formatOnBlur is enabled', async () => {
    const spy = vi.fn()
    render(() => h(JsonInput, { label: 'test', onChange: spy, formatOnBlur: true }))
    await pasteAndBlur('{"a":1}')
    expect(spy).toHaveBeenLastCalledWith('{\n  "a": 1\n}')
  })

  it('works in controlled mode', async () => {
    const Controlled = defineComponent({
      setup() {
        const value = ref('')
        return () =>
          h(JsonInput, {
            label: 'test',
            modelValue: value.value,
            'onUpdate:modelValue': (next: string) => (value.value = next),
          })
      },
    })

    render(() => h(Controlled))
    await userEvent.click(getByRole('textbox'))
    await userEvent.paste(getByRole('textbox'), '{"test":true}')
    expect((getByRole('textbox') as HTMLTextAreaElement).value).toBe('{"test":true}')
  })

  it('applies data-monospace attribute', () => {
    render(() => h(JsonInput, { label: 'test' }))
    expect(textarea().hasAttribute('data-monospace')).toBe(true)
  })

  it('sets autoComplete to off', () => {
    render(() => h(JsonInput, { label: 'test' }))
    expect(textarea().getAttribute('autocomplete')).toBe('off')
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string>('{"a":1}')
      const { container } = render(() =>
        h(JsonInput, {
          modelValue: value.value,
          'onUpdate:modelValue': (next: string) => (value.value = next),
        }),
      )
      const textarea = container.querySelector('textarea')!

      await fireEvent.input(textarea, '{"b":2}')
      expect(value.value).toBe('{"b":2}')

      value.value = '{"c":3}'
      await flush()
      expect(textarea.value).toBe('{"c":3}')
    })
  })
})
