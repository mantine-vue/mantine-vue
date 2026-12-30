import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { getAllByRole, render, userEvent, flush } from '@mantine-vue-tests/core'
import { Chip } from '../index'
import { ChipGroup } from './ChipGroup'

const children = () => [
  h(Chip, { value: 'test-1' }, () => 'test-1'),
  h(Chip, { value: 'test-2' }, () => 'test-2'),
  h(Chip, { value: 'test-3' }, () => 'test-3'),
]

const getChip = (index: number, type: 'radio' | 'checkbox') =>
  getAllByRole(type)[index] as HTMLInputElement

const clickChip = (index: number, type: 'radio' | 'checkbox') =>
  userEvent.click(getChip(index, type))

function withProvider(component: any) {
  return render(() => component()).wrapper
}

describe('@mantine-vue/core/ChipGroup', () => {
  it('sets chip type based on multiple prop', () => {
    const { container: multiple } = render(() =>
      h(ChipGroup, { multiple: true, modelValue: ['1'] }, children),
    )
    const { container: single } = render(() => h(ChipGroup, { multiple: false }, children))
    expect(multiple.querySelector('input')!.getAttribute('type')).toBe('checkbox')
    expect(single.querySelector('input')!.getAttribute('type')).toBe('radio')
  })

  it('supports uncontrolled state when multiple prop is false', async () => {
    render(() => h(ChipGroup, null, children))
    expect(getAllByRole('radio').every((chip) => !(chip as HTMLInputElement).checked)).toBe(true)

    await clickChip(0, 'radio')
    expect(getChip(0, 'radio').checked).toBe(true)

    await clickChip(1, 'radio')
    expect(getChip(1, 'radio').checked).toBe(true)
    expect(getChip(0, 'radio').checked).toBe(false)
  })

  it('supports uncontrolled state when multiple prop is true', async () => {
    render(() => h(ChipGroup, { multiple: true }, children))
    expect(getAllByRole('checkbox').every((chip) => !(chip as HTMLInputElement).checked)).toBe(true)

    await clickChip(0, 'checkbox')
    expect(getChip(0, 'checkbox').checked).toBe(true)

    await clickChip(1, 'checkbox')
    expect(getChip(1, 'checkbox').checked).toBe(true)
    expect(getChip(0, 'checkbox').checked).toBe(true)

    await clickChip(1, 'checkbox')
    expect(getChip(1, 'checkbox').checked).toBe(false)
    expect(getChip(0, 'checkbox').checked).toBe(true)
  })

  it('supports controlled state when multiple prop is false', async () => {
    const spy = vi.fn()
    render(() => h(ChipGroup, { modelValue: 'test-1', onChange: spy }, children))
    await clickChip(1, 'radio')
    expect(spy).toHaveBeenLastCalledWith('test-2')
    await clickChip(2, 'radio')
    expect(spy).toHaveBeenLastCalledWith('test-3')
  })

  it('supports controlled state when multiple prop is true', async () => {
    const spy = vi.fn()
    render(() => h(ChipGroup, { multiple: true, modelValue: ['test-2'], onChange: spy }, children))
    await clickChip(1, 'checkbox')
    expect(spy).toHaveBeenLastCalledWith([])
    await clickChip(2, 'checkbox')
    expect(spy).toHaveBeenLastCalledWith(['test-2', 'test-3'])
  })

  it('Chip.Group uses radio inputs by default and controls single selection', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(ChipGroup, { defaultValue: 'first', onChange }, () => [
        h(Chip, { value: 'first' }, () => 'First'),
        h(Chip, { value: 'second' }, () => 'Second'),
      ]),
    )
    const chips = wrapper.findAll('input[type="radio"]')

    expect(chips).toHaveLength(2)
    expect(chips[0].element.checked).toBe(true)

    await chips[1].setValue(true)

    expect(onChange).toHaveBeenLastCalledWith('second')
    expect(wrapper.findAll('input[type="radio"]')[1].element.checked).toBe(true)
  })

  it('Chip.Group supports multiple values with checkbox inputs', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(ChipGroup, { multiple: true, defaultValue: ['first'], onChange }, () => [
        h(Chip, { value: 'first' }, () => 'First'),
        h(Chip, { value: 'second' }, () => 'Second'),
      ]),
    )
    const chips = wrapper.findAll('input[type="checkbox"]')

    expect(chips).toHaveLength(2)
    expect(chips[0].element.checked).toBe(true)

    await chips[1].setValue(true)

    expect(onChange).toHaveBeenLastCalledWith(['first', 'second'])
    expect(wrapper.findAll('input[type="checkbox"]')[1].element.checked).toBe(true)

    await wrapper.findAll('input[type="checkbox"]')[0].setValue(false)

    expect(onChange).toHaveBeenLastCalledWith(['second'])
  })

  describe('Vue-specific behavior (v-model)', () => {
    it('supports v-model in both directions', async () => {
      const value = ref<string | null>('a')
      const { container } = render(() =>
        h(
          ChipGroup,
          {
            modelValue: value.value,
            'onUpdate:modelValue': (next: string | null) => (value.value = next),
          },
          () => [h(Chip, { value: 'a' }, () => 'A'), h(Chip, { value: 'b' }, () => 'B')],
        ),
      )
      const inputs = container.querySelectorAll<HTMLInputElement>('.mantine-Chip-input')

      await userEvent.click(inputs[1])
      expect(value.value).toEqual('b')

      value.value = 'a'
      await flush()
      expect(Array.from(inputs).map((input) => input.checked)).toEqual([true, false])
    })
  })

  const entries = (container: Element) =>
    Array.from(new FormData(container.querySelector('form')!).entries())

  it('submits one value per single-select group under its own name', () => {
    const { container } = render(() =>
      h('form', [
        h(ChipGroup, { defaultValue: 'test-2' }, children),
        h(ChipGroup, { defaultValue: 'test-3' }, children),
        h(ChipGroup, { name: 'size', defaultValue: 'test-1' }, children),
      ]),
    )
    const [first, second] = [getChip(0, 'radio').name, getChip(3, 'radio').name]
    expect(first).toBeTruthy()
    expect(second).toBeTruthy()
    expect(first).not.toBe(second)
    expect(entries(container)).toEqual([
      [first, 'test-2'],
      [second, 'test-3'],
      ['size', 'test-1'],
    ])
  })

  it('keeps individual checkbox names in multiple groups', () => {
    const { container } = render(() =>
      h('form', [
        h(ChipGroup, { multiple: true, name: 'group', defaultValue: ['a', 'b'] }, () => [
          h(Chip, { value: 'a' }, () => 'A'),
          h(Chip, { value: 'b', name: 'choice' } as any, () => 'B'),
        ]),
      ]),
    )
    expect(entries(container)).toEqual([['choice', 'b']])
  })

  it('preserves numeric values in single and multiple groups', async () => {
    const onChange = vi.fn()
    render(() => [
      h(ChipGroup, { onChange }, () => h(Chip, { value: 2 }, () => 'Two')),
      h(ChipGroup, { multiple: true, defaultValue: [1], onChange }, () =>
        h(Chip, { value: 0 }, () => 'Zero'),
      ),
    ])
    await clickChip(0, 'radio')
    expect(onChange).toHaveBeenLastCalledWith(2)
    expect(getChip(0, 'radio').checked).toBe(true)
    await clickChip(0, 'checkbox')
    expect(onChange).toHaveBeenLastCalledWith([1, 0])
    expect(getChip(0, 'checkbox').checked).toBe(true)
    await clickChip(0, 'checkbox')
    expect(onChange).toHaveBeenLastCalledWith([1])
  })
})
