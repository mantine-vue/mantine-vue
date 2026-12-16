import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { getAllByRole, getByRole, render, tests, userEvent, flush } from '@mantine-vue-tests/core'
import { Checkbox } from '../Checkbox'
import { CheckboxGroup } from './CheckboxGroup'

const defaultProps = {
  label: 'test-label',
  description: 'test-description',
  error: 'test-error',
  withAsterisk: true,
}

const children = () => [
  h(Checkbox, { value: 'test-value-1', label: 'test-label-1' }),
  h(Checkbox, { value: 'test-value-2', label: 'test-label-2' }),
  h(Checkbox, { value: 'test-value-3', label: 'test-label-3' }),
]

const checkboxes = () => getAllByRole('checkbox') as HTMLInputElement[]

function withProvider(component: any) {
  return render(() => component()).wrapper
}

describe('@mantine-vue/core/CheckboxGroup', () => {
  tests.itSupportsSystemProps({
    component: CheckboxGroup,
    props: defaultProps,
    slots: { default: children },
    children: true,
    displayName: 'CheckboxGroup',
    stylesApiSelectors: ['root', 'description', 'error', 'label', 'required'],
  })

  it('supports uncontrolled state', async () => {
    render(() => h(CheckboxGroup, { ...defaultProps, defaultValue: ['test-value-1'] }, children))
    expect(checkboxes()[0].checked).toBe(true)
    await userEvent.click(checkboxes()[1])
    expect(checkboxes()[1].checked).toBe(true)
  })

  it('supports controlled state', async () => {
    const spy = vi.fn()
    render(() =>
      h(CheckboxGroup, { ...defaultProps, modelValue: ['test-value-2'], onChange: spy }, children),
    )
    expect(checkboxes()[1].checked).toBe(true)
    await userEvent.click(checkboxes()[0])
    expect(checkboxes()[1].checked).toBe(true)
    expect(checkboxes()[0].checked).toBe(false)
    expect(spy).toHaveBeenCalledWith(['test-value-2', 'test-value-1'])
  })

  it('supports maxSelectedValues prop', async () => {
    const spy = vi.fn()
    render(() =>
      h(CheckboxGroup, { ...defaultProps, maxSelectedValues: 2, onChange: spy }, children),
    )

    await userEvent.click(checkboxes()[0])
    expect(checkboxes()[0].checked).toBe(true)
    expect(checkboxes()[2].disabled).toBe(false)

    await userEvent.click(checkboxes()[1])
    expect(checkboxes()[1].checked).toBe(true)
    expect(checkboxes()[2].disabled).toBe(true)

    await userEvent.click(checkboxes()[2])
    expect(checkboxes()[2].checked).toBe(false)

    await userEvent.click(checkboxes()[0])
    expect(checkboxes()[0].checked).toBe(false)
    expect(checkboxes()[2].disabled).toBe(false)
  })

  it('links group to the label with aria-labelledby only when label is rendered', async () => {
    const { rerender } = render(() =>
      h(CheckboxGroup, { label: 'Group label' }, () => h(Checkbox, { value: 'a', label: 'A' })),
    )
    const labelId = getByRole('group').getAttribute('aria-labelledby')!
    expect(document.getElementById(labelId)!.textContent).toBe('Group label')

    await rerender(() => h(CheckboxGroup, null, () => h(Checkbox, { value: 'a', label: 'A' })))
    expect(getByRole('group').hasAttribute('aria-labelledby')).toBe(false)
  })

  it('uses control size over group size', () => {
    const { container } = render(() =>
      h(CheckboxGroup, { size: 'xl' }, () => h(Checkbox, { value: 'a', size: 'xs', label: 'A' })),
    )
    expect(container.querySelector('.mantine-Checkbox-root')!.getAttribute('data-size')).toBe('xs')
  })

  it('falls back to the group size', () => {
    const { container } = render(() =>
      h(CheckboxGroup, { size: 'xl' }, () => h(Checkbox, { value: 'a', label: 'A' })),
    )
    expect(container.querySelector('.mantine-Checkbox-root')!.getAttribute('data-size')).toBe('xl')
  })

  it('Checkbox.Group controls children, serializes hidden value and enforces maxSelectedValues', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(
        CheckboxGroup,
        { defaultValue: ['a'], name: 'checks', maxSelectedValues: 1, onChange },
        () => [h(Checkbox, { value: 'a', label: 'A' }), h(Checkbox, { value: 'b', label: 'B' })],
      ),
    )
    const inputs = wrapper.findAll('input[type="checkbox"]')

    expect(inputs[0].element.checked).toBe(true)
    expect(inputs[1].attributes('disabled')).toBeDefined()
    expect(wrapper.find('input[type="hidden"][name="checks"]').element.value).toBe('a')

    await inputs[0].setValue(false)

    expect(onChange).toHaveBeenLastCalledWith([])
    expect(wrapper.find('input[type="hidden"][name="checks"]').element.value).toBe('')
    expect(wrapper.findAll('input[type="checkbox"]')[1].attributes('disabled')).toBeUndefined()
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string[]>(['a'])
      const { container } = render(() =>
        h(
          CheckboxGroup,
          {
            modelValue: value.value,
            'onUpdate:modelValue': (next: string[]) => (value.value = next),
          },
          () => [h(Checkbox, { value: 'a', label: 'A' }), h(Checkbox, { value: 'b', label: 'B' })],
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
})
