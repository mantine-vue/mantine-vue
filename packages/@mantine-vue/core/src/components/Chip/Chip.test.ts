import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { getByRole, render, tests, userEvent } from '@mantine-vue-tests/core'
import { Chip, ChipGroup } from './index'

const defaultProps = {
  value: 'test-value',
  checked: true,
}

const defaultSlots = { default: () => 'test-chip' }

function withProvider(component: any) {
  return render(() => component()).wrapper
}

describe('@mantine-vue/core/Chip', () => {
  tests.itSupportsVModel({
    component: Chip,
    props: { value: 'control' },
    selector: 'input',
    kind: 'checked',
  })

  tests.itSupportsSystemProps({
    component: Chip,
    props: defaultProps,
    slots: defaultSlots,
    varsResolver: true,
    children: true,
    displayName: 'Chip',
    stylesApiSelectors: ['root', 'iconWrapper', 'checkIcon', 'input', 'label'],
  })

  tests.itSupportsFocusEvents({
    component: Chip,
    props: defaultProps,
    slots: defaultSlots,
    selector: 'input',
  })

  it('displays check icon when checked prop is true', async () => {
    const { container, rerender } = render(() =>
      h(Chip, { ...defaultProps, checked: true }, defaultSlots),
    )
    expect(container.querySelectorAll('.mantine-Chip-checkIcon')).toHaveLength(1)

    await rerender(() => h(Chip, { ...defaultProps, checked: false }, defaultSlots))
    expect(container.querySelectorAll('.mantine-Chip-checkIcon')).toHaveLength(0)
  })

  it('supports rootRef', () => {
    const rootRef = ref<HTMLElement | null>(null)
    render(() => h(Chip, { ...defaultProps, rootRef }, defaultSlots))
    expect(rootRef.value).toBeInstanceOf(HTMLDivElement)
  })

  it('does not toggle controlled chip on click when readOnly is set', async () => {
    const spy = vi.fn()
    render(() => h(Chip, { checked: false, readOnly: true, onChange: spy }, () => 'readonly'))
    const input = getByRole('checkbox') as HTMLInputElement
    expect(input.hasAttribute('readonly')).toBe(true)

    await userEvent.click(input)
    expect(input.checked).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not toggle uncontrolled chip on click when readOnly is set', async () => {
    const spy = vi.fn()
    render(() => h(Chip, { defaultChecked: true, readOnly: true, onChange: spy }, () => 'readonly'))
    const input = getByRole('checkbox') as HTMLInputElement

    await userEvent.click(input)
    expect(input.checked).toBe(true)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not change Chip.Group value when a readOnly chip is clicked', async () => {
    const spy = vi.fn()
    render(() =>
      h(ChipGroup, { multiple: true, modelValue: [], onChange: spy }, () =>
        h(Chip, { value: 'test-value', readOnly: true }, () => 'readonly'),
      ),
    )

    await userEvent.click(getByRole('checkbox'))
    expect(spy).not.toHaveBeenCalled()
    expect((getByRole('checkbox') as HTMLInputElement).checked).toBe(false)
  })

  it('exposes Group as a static component', () => {
    expect(Chip.Group).toBe(ChipGroup)
  })

  it('renders checked state, default icon and rootRef', () => {
    const rootRef = ref<HTMLElement | null>(null)
    const wrapper = withProvider(() =>
      h(Chip, { value: 'chip', checked: true, rootRef }, () => 'Chip label'),
    )

    expect(wrapper.find('input[type="checkbox"]').element.checked).toBe(true)
    expect(wrapper.find('.mantine-Chip-checkIcon').exists()).toBe(true)
    expect(wrapper.text()).toContain('Chip label')
    expect(rootRef.value?.className).toContain('mantine-Chip-root')
  })

  it('supports uncontrolled standalone state and custom icon', async () => {
    const onChange = vi.fn()
    const wrapper = withProvider(() =>
      h(
        Chip,
        {
          value: 'chip',
          onChange,
          icon: (attrs: any) =>
            h('span', { ...attrs, class: ['custom-chip-icon', attrs.class] }, 'ok'),
        },
        () => 'Standalone chip',
      ),
    )
    const input = wrapper.find('input[type="checkbox"]')

    expect(input.element.checked).toBe(false)
    expect(wrapper.find('.custom-chip-icon').exists()).toBe(false)

    await input.setValue(true)

    expect(onChange).toHaveBeenLastCalledWith(true)
    expect(input.element.checked).toBe(true)
    expect(wrapper.find('.custom-chip-icon').text()).toBe('ok')
  })
})
