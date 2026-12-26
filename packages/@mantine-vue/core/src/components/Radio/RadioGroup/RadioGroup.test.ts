import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide, ref } from 'vue'
import { getAllByRole, getByRole, render, tests, userEvent, flush } from '@mantine-vue-tests/core'
import { Radio } from '../Radio'
import { RadioGroup, RadioGroupContextKey, useRadioGroupContext } from './RadioGroup'

const defaultProps = {
  label: 'test-label',
  description: 'test-description',
  error: 'test-error',
  withAsterisk: true,
}

const children = () => [
  h(Radio, { value: 'test-value-1', label: 'test-label-1', key: 1 }),
  h(Radio, { value: 'test-value-2', label: 'test-label-2', key: 2 }),
  h(Radio, { value: 'test-value-3', label: 'test-label-3', key: 3 }),
]

const radios = () => getAllByRole('radio') as HTMLInputElement[]

describe('@mantine-vue/core/RadioGroup', () => {
  tests.itSupportsSystemProps({
    component: RadioGroup,
    props: defaultProps,
    slots: { default: children },
    children: true,
    displayName: 'RadioGroup',
    stylesApiSelectors: ['root', 'description', 'error', 'label', 'required'],
  })

  it('supports uncontrolled state', async () => {
    render(() => h(RadioGroup, { ...defaultProps, defaultValue: 'test-value-1' }, children))
    expect(radios()[0].checked).toBe(true)
    await userEvent.click(radios()[1])
    expect(radios()[1].checked).toBe(true)
  })

  it('supports controlled state', async () => {
    const spy = vi.fn()
    render(() =>
      h(RadioGroup, { ...defaultProps, modelValue: 'test-value-2', onChange: spy }, children),
    )
    expect(radios()[1].checked).toBe(true)
    await userEvent.click(radios()[0])
    expect(radios()[1].checked).toBe(true)
    expect(radios()[0].checked).toBe(false)
    expect(spy).toHaveBeenCalledWith('test-value-1')
  })

  it('sets given name to all radio inputs', () => {
    render(() => h(RadioGroup, { ...defaultProps, name: 'test-name' }, children))
    radios().forEach((radio) => {
      expect(radio.getAttribute('name')).toBe('test-name')
    })
  })

  it('generates unique name if name prop was not set', () => {
    render(() => h(RadioGroup, defaultProps, children))
    expect(radios()[1].getAttribute('name')?.includes('mantine-')).toBe(true)
  })

  it('prevents value changes when readOnly is true', async () => {
    const spy = vi.fn()
    render(() =>
      h(
        RadioGroup,
        { ...defaultProps, modelValue: 'test-value-1', onChange: spy, readOnly: true },
        children,
      ),
    )

    expect(radios()[0].checked).toBe(true)
    await userEvent.click(radios()[1])

    expect(radios()[0].checked).toBe(true)
    expect(radios()[1].checked).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('allows value changes when readOnly is false', async () => {
    const spy = vi.fn()
    render(() =>
      h(
        RadioGroup,
        { ...defaultProps, modelValue: 'test-value-1', onChange: spy, readOnly: false },
        children,
      ),
    )

    expect(radios()[0].checked).toBe(true)
    await userEvent.click(radios()[1])

    expect(spy).toHaveBeenCalledWith('test-value-2')
  })

  it('links group to the label with aria-labelledby only when label is rendered', async () => {
    const { rerender } = render(() =>
      h(RadioGroup, { label: 'Group label' }, () => h(Radio, { value: 'a', label: 'A' })),
    )
    const labelId = getByRole('radiogroup').getAttribute('aria-labelledby')!
    expect(document.getElementById(labelId)!.textContent).toBe('Group label')

    await rerender(() => h(RadioGroup, null, () => h(Radio, { value: 'a', label: 'A' })))
    expect(getByRole('radiogroup').hasAttribute('aria-labelledby')).toBe(false)
  })

  it('sets aria-invalid and aria-required on the radiogroup element', async () => {
    const { rerender } = render(() =>
      h(RadioGroup, { label: 'Group label', error: 'Pick one', required: true }, () =>
        h(Radio, { value: 'a', label: 'A' }),
      ),
    )
    expect(getByRole('radiogroup').getAttribute('aria-invalid')).toBe('true')
    expect(getByRole('radiogroup').getAttribute('aria-required')).toBe('true')

    await rerender(() =>
      h(RadioGroup, { label: 'Group label', withAsterisk: true }, () =>
        h(Radio, { value: 'a', label: 'A' }),
      ),
    )
    expect(getByRole('radiogroup').hasAttribute('aria-invalid')).toBe(false)
    expect(getByRole('radiogroup').hasAttribute('aria-required')).toBe(false)
  })

  it('does not set aria-labelledby when label is excluded from inputWrapperOrder', () => {
    render(() =>
      h(RadioGroup, { label: 'Group label', inputWrapperOrder: ['input'] }, () =>
        h(Radio, { value: 'a', label: 'A' }),
      ),
    )
    expect(getByRole('radiogroup').hasAttribute('aria-labelledby')).toBe(false)
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string>('a')
      const { container } = render(() =>
        h(
          RadioGroup,
          {
            modelValue: value.value,
            'onUpdate:modelValue': (next: string) => (value.value = next),
          },
          () => [h(Radio, { value: 'a', label: 'A' }), h(Radio, { value: 'b', label: 'B' })],
        ),
      )
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]')

      await userEvent.click(inputs[1])
      expect(value.value).toEqual('b')

      value.value = 'a'
      await flush()
      expect(Array.from(inputs).map((input) => input.checked)).toEqual([true, false])
    })
  })

  describe('Vue-specific behavior (group size)', () => {
    it('uses control size over group size', () => {
      const { container } = render(() =>
        h(RadioGroup, { size: 'xl' }, () => h(Radio, { value: 'a', size: 'xs', label: 'A' })),
      )
      expect(container.querySelector('.mantine-Radio-root')!.getAttribute('data-size')).toBe('xs')
    })

    it('falls back to the group size', () => {
      const { container } = render(() =>
        h(RadioGroup, { size: 'xl' }, () => h(Radio, { value: 'a', label: 'A' })),
      )
      expect(container.querySelector('.mantine-Radio-root')!.getAttribute('data-size')).toBe('xl')
    })
  })

  it('selects a numeric value without selecting its string equivalent', async () => {
    const onChange = vi.fn()
    const Selection = defineComponent(() => {
      const group = useRadioGroupContext()!
      return () => h('output', `${typeof group.value}:${group.value}`)
    })
    render(() =>
      h(RadioGroup, { defaultValue: '0', onChange }, () => [
        h(Radio, { value: '0' }),
        h(Radio, { value: 0 } as any),
        h(Selection),
      ]),
    )
    await userEvent.click(radios()[1])
    expect(onChange).toHaveBeenCalledWith(0)
    expect(radios()[1].checked).toBe(true)
    expect(radios()[0].checked).toBe(false)
    expect(document.querySelector('output')!.textContent).toBe('string:0')
  })

  it('sends the input event to a custom provider for numeric options', async () => {
    const onChange = vi.fn()
    const Provider = defineComponent((_, { slots }) => {
      provide(RadioGroupContextKey, {
        value: null,
        name: 'choice',
        onChange: (event) => onChange(typeof event === 'string' ? event : event.currentTarget),
      })
      return () => slots.default?.()
    })
    render(() => h(Provider, null, { default: () => h(Radio, { value: 2 } as any) }))
    await userEvent.click(radios()[0])
    expect(onChange).toHaveBeenCalledWith(radios()[0])
  })
})
