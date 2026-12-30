import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { getAllByRole, getByRole, render, tests, userEvent, flush } from '@mantine-vue-tests/core'
import { Switch } from '../Switch'
import { SwitchGroup, useSwitchGroupContext } from './SwitchGroup'

const defaultProps = {
  label: 'test-label',
  description: 'test-description',
  error: 'test-error',
  withAsterisk: true,
}

const children = () => [
  h(Switch, { value: 'test-value-1', label: 'test-label-1', key: 1 }),
  h(Switch, { value: 'test-value-2', label: 'test-label-2', key: 2 }),
  h(Switch, { value: 'test-value-3', label: 'test-label-3', key: 3 }),
]

const switches = () => getAllByRole('switch') as HTMLInputElement[]

describe('@mantine-vue/core/SwitchGroup', () => {
  tests.itSupportsSystemProps({
    component: SwitchGroup,
    props: defaultProps,
    slots: { default: children },
    children: true,
    displayName: 'SwitchGroup',
    stylesApiSelectors: ['root', 'description', 'error', 'label', 'required'],
  })

  it('supports uncontrolled state', async () => {
    render(() => h(SwitchGroup, { ...defaultProps, defaultValue: ['test-value-1'] }, children))
    expect(switches()[0].checked).toBe(true)
    await userEvent.click(switches()[1])
    expect(switches()[1].checked).toBe(true)
  })

  it('supports controlled state', async () => {
    const spy = vi.fn()
    render(() =>
      h(SwitchGroup, { ...defaultProps, modelValue: ['test-value-2'], onChange: spy }, children),
    )
    expect(switches()[1].checked).toBe(true)
    await userEvent.click(switches()[0])
    expect(switches()[1].checked).toBe(true)
    expect(switches()[0].checked).toBe(false)
    expect(spy).toHaveBeenCalledWith(['test-value-2', 'test-value-1'])
  })

  it('supports maxSelectedValues prop', async () => {
    const spy = vi.fn()
    render(() => h(SwitchGroup, { ...defaultProps, maxSelectedValues: 2, onChange: spy }, children))

    await userEvent.click(switches()[0])
    expect(switches()[0].checked).toBe(true)
    expect(switches()[2].disabled).toBe(false)

    await userEvent.click(switches()[1])
    expect(switches()[1].checked).toBe(true)
    expect(switches()[2].disabled).toBe(true)

    await userEvent.click(switches()[2])
    expect(switches()[2].checked).toBe(false)

    await userEvent.click(switches()[0])
    expect(switches()[0].checked).toBe(false)
    expect(switches()[2].disabled).toBe(false)
  })

  it('links group to the label with aria-labelledby only when label is rendered', async () => {
    const { rerender } = render(() =>
      h(SwitchGroup, { label: 'Group label' }, () => h(Switch, { value: 'a', label: 'A' })),
    )
    const labelId = getByRole('group').getAttribute('aria-labelledby')!
    expect(document.getElementById(labelId)!.textContent).toBe('Group label')

    await rerender(() => h(SwitchGroup, null, () => h(Switch, { value: 'a', label: 'A' })))
    expect(getByRole('group').hasAttribute('aria-labelledby')).toBe(false)
  })

  describe('Vue-specific behavior', () => {
    function withProvider(component: any) {
      return render(() => component()).wrapper
    }

    it('Switch.Group controls children and serializes hidden value', async () => {
      const onChange = vi.fn()
      const wrapper = withProvider(() =>
        h(SwitchGroup, { defaultValue: ['wifi'], name: 'switches', onChange }, () => [
          h(Switch, { value: 'wifi', label: 'Wi-Fi' }),
          h(Switch, { value: 'bt', label: 'Bluetooth' }),
        ]),
      )
      const switches = wrapper.findAll('input[role="switch"]')

      expect(switches[0].element.checked).toBe(true)
      expect(wrapper.find('input[type="hidden"][name="switches"]').element.value).toBe('wifi')

      await switches[1].setValue(true)

      expect(onChange).toHaveBeenLastCalledWith(['wifi', 'bt'])
      expect(wrapper.find('input[type="hidden"][name="switches"]').element.value).toBe('wifi,bt')
    })
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string[]>(['a'])
      const { container } = render(() =>
        h(
          SwitchGroup,
          {
            modelValue: value.value,
            'onUpdate:modelValue': (next: string[]) => (value.value = next),
          },
          () => [h(Switch, { value: 'a', label: 'A' }), h(Switch, { value: 'b', label: 'B' })],
        ),
      )
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')

      await userEvent.click(inputs[1])
      expect(value.value).toEqual(['a', 'b'])

      value.value = ['b']
      await flush()
      expect(Array.from(inputs).map((input) => input.checked)).toEqual([false, true])
    })
  })

  describe('Vue-specific behavior (group size)', () => {
    it('uses control size over group size', () => {
      const { container } = render(() =>
        h(SwitchGroup, { size: 'xl' }, () => h(Switch, { value: 'a', size: 'xs', label: 'A' })),
      )
      expect(container.querySelector('.mantine-Switch-root')!.getAttribute('data-size')).toBe('xs')
    })

    it('falls back to the group size', () => {
      const { container } = render(() =>
        h(SwitchGroup, { size: 'xl' }, () => h(Switch, { value: 'a', label: 'A' })),
      )
      expect(container.querySelector('.mantine-Switch-root')!.getAttribute('data-size')).toBe('xl')
    })
  })

  it('toggles numbers and serializes the selected values for form submission', async () => {
    const onChange = vi.fn()
    const Selection = defineComponent(() => {
      const group = useSwitchGroupContext()!
      return () => h('output', JSON.stringify(group.value.filter((v) => !group.isDisabled?.(v))))
    })
    const { container } = render(() =>
      h(SwitchGroup, { name: 'choice', defaultValue: [1], maxSelectedValues: 2, onChange }, () => [
        h(Switch, { value: 1 } as any),
        h(Switch, { value: 2 } as any),
        h(Switch, { value: 3 } as any),
        h(Switch, { value: '2' }),
        h(Selection),
      ]),
    )
    await userEvent.click(switches()[1])
    expect(onChange).toHaveBeenLastCalledWith([1, 2])
    expect(switches()[1].checked).toBe(true)
    expect(switches()[2].disabled).toBe(true)
    expect(switches()[3].disabled).toBe(true)
    expect(switches()[3].checked).toBe(false)
    expect(container.querySelector<HTMLInputElement>('input[type="hidden"]')!.value).toBe('1,2')
    expect(document.querySelector('output')!.textContent).toBe('["1","2"]')
    await userEvent.click(switches()[1])
    expect(onChange).toHaveBeenLastCalledWith([1])
    expect(switches()[2].disabled).toBe(false)
  })
})
