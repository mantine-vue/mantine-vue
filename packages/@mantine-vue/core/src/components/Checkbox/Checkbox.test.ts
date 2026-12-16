import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { getByRole, getByText, render, tests, userEvent } from '@mantine-vue-tests/core'
import { DEFAULT_THEME } from '../../core'
import { Checkbox, CheckboxCard, CheckboxGroup, CheckboxIndicator } from './index'

const defaultProps = {
  defaultChecked: true,
  label: 'test-label',
  description: 'test-description',
  error: 'test-error',
}

function withProvider(component: any) {
  return render(() => component()).wrapper
}

const checkbox = () => getByRole('checkbox') as HTMLInputElement

function renderSlots(component: any, props: Record<string, any> = {}, slots?: any) {
  return render(() => h(component, props, slots)).wrapper
}

describe('@mantine-vue/core/Checkbox', () => {
  tests.itSupportsVModel({
    component: Checkbox,
    props: { label: 'Control', value: 'control' },
    selector: 'input[type="checkbox"]',
    kind: 'checked',
  })

  tests.itSupportsSystemProps({
    component: Checkbox,
    props: defaultProps,
    varsResolver: true,
    displayName: 'Checkbox',
    stylesApiSelectors: [
      'root',
      'body',
      'description',
      'error',
      'icon',
      'inner',
      'input',
      'label',
      'labelWrapper',
    ],
  })

  it('renders given label', () => {
    render(() => h(Checkbox, { label: 'test-label' }))
    expect(getByText('test-label')).toBeTruthy()
  })

  it('renders given description', () => {
    render(() => h(Checkbox, { description: 'test-description' }))
    expect(getByText('test-description')).toBeTruthy()
  })

  it('renders given error', () => {
    render(() => h(Checkbox, { error: 'test-error' }))
    expect(getByText('test-error')).toBeTruthy()
  })

  it('sets data-checked attribute on the root element if checked prop is true', async () => {
    const { container, rerender } = render(() => h(Checkbox, { checked: true }))
    expect(container.querySelector('.mantine-Checkbox-root')!.hasAttribute('data-checked')).toBe(
      true,
    )

    await rerender(() => h(Checkbox, { checked: false }))
    expect(container.querySelector('.mantine-Checkbox-root')!.hasAttribute('data-checked')).toBe(
      false,
    )
  })

  it('sets data-checked attribute on the root element if checkbox is checked within Checkbox.Group', async () => {
    const { container, rerender } = render(() =>
      h(Checkbox.Group, { modelValue: [] }, () => h(Checkbox, { value: 'test-value' })),
    )
    expect(container.querySelector('.mantine-Checkbox-root')!.hasAttribute('data-checked')).toBe(
      false,
    )

    await rerender(() =>
      h(Checkbox.Group, { modelValue: ['test-value'] }, () => h(Checkbox, { value: 'test-value' })),
    )
    expect(container.querySelector('.mantine-Checkbox-root')!.hasAttribute('data-checked')).toBe(
      true,
    )
  })

  it('sets checked attribute on input if checkbox is checked within Checkbox.Group', async () => {
    const { rerender } = render(() =>
      h(Checkbox.Group, { modelValue: [] }, () => h(Checkbox, { value: 'test-value' })),
    )
    expect(checkbox().checked).toBe(false)

    await rerender(() =>
      h(Checkbox.Group, { modelValue: ['test-value'] }, () => h(Checkbox, { value: 'test-value' })),
    )
    expect(checkbox().checked).toBe(true)
  })

  it('sets data-indeterminate and indeterminate property based on indeterminate prop', async () => {
    const { rerender } = render(() => h(Checkbox, { indeterminate: true }))
    expect(checkbox().hasAttribute('data-indeterminate')).toBe(true)
    expect(checkbox().indeterminate).toBe(true)

    await rerender(() => h(Checkbox, { indeterminate: false }))
    expect(checkbox().hasAttribute('data-indeterminate')).toBe(false)
    expect(checkbox().indeterminate).toBe(false)
  })

  it('sets data-error attribute based on error prop', async () => {
    const { rerender } = render(() => h(Checkbox, { error: 'test-error' }))
    expect(checkbox().hasAttribute('data-error')).toBe(true)

    await rerender(() => h(Checkbox, { error: false }))
    expect(checkbox().hasAttribute('data-error')).toBe(false)
  })

  it('sets data-label-position attribute on inner element based on labelPosition prop', async () => {
    const { container, rerender } = render(() => h(Checkbox, { labelPosition: 'left' }))
    const inner = () => container.querySelector('.mantine-Checkbox-inner')!
    expect(inner().getAttribute('data-label-position')).toBe('left')

    await rerender(() => h(Checkbox, { labelPosition: 'right' }))
    expect(inner().getAttribute('data-label-position')).toBe('right')
  })

  it('has aria-describedby attribute with id of description element', () => {
    render(() => h(Checkbox, { description: 'test-description' }))
    expect(checkbox().getAttribute('aria-describedby')).toBe(getByText('test-description').id)
  })

  it('has aria-describedby attribute with id of error element', () => {
    render(() => h(Checkbox, { error: 'test-error' }))
    expect(checkbox().getAttribute('aria-describedby')).toBe(getByText('test-error').id)
  })

  it('has aria-describedby attribute with description and error ids', () => {
    render(() => h(Checkbox, { description: 'test-description', error: 'test-error' }))
    expect(checkbox().getAttribute('aria-describedby')).toBe(
      `${getByText('test-description').id} ${getByText('test-error').id}`,
    )
  })

  it('merges user-supplied aria-describedby with description and error ids', () => {
    render(() =>
      h(Checkbox, {
        description: 'test-description',
        error: 'test-error',
        'aria-describedby': 'extra-id',
      }),
    )
    expect(checkbox().getAttribute('aria-describedby')).toBe(
      `${getByText('test-description').id} ${getByText('test-error').id} extra-id`,
    )
  })

  it('preserves user-supplied aria-describedby when description and error are not set', () => {
    render(() => h(Checkbox, { 'aria-describedby': 'extra-id' }))
    expect(checkbox().getAttribute('aria-describedby')).toBe('extra-id')
  })

  it('does not set aria-describedby when there is no description, error or user value', () => {
    render(() => h(Checkbox))
    expect(checkbox().hasAttribute('aria-describedby')).toBe(false)
  })

  it('does not link aria-describedby to error when error is a boolean', () => {
    render(() => h(Checkbox, { error: true }))
    expect(checkbox().hasAttribute('aria-describedby')).toBe(false)
  })

  it('sets disabled attribute on input based on disabled prop', async () => {
    const { rerender } = render(() => h(Checkbox, { disabled: true }))
    expect(checkbox().disabled).toBe(true)

    await rerender(() => h(Checkbox, { disabled: false }))
    expect(checkbox().disabled).toBe(false)
  })

  it('forwards readonly to the Checkbox input', () => {
    render(() => h(Checkbox, { readOnly: true }))
    expect(checkbox().hasAttribute('readonly')).toBe(true)
  })

  it('does not toggle controlled checkbox on click when readOnly is set', async () => {
    const spy = vi.fn()
    render(() =>
      h(Checkbox, { checked: false, readOnly: true, onChange: spy, 'aria-label': 'readonly' }),
    )
    const input = checkbox()
    expect(input.hasAttribute('readonly')).toBe(true)

    await userEvent.click(input)
    expect(input.checked).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not toggle uncontrolled checkbox on click when readOnly is set', async () => {
    render(() => h(Checkbox, { defaultChecked: true, readOnly: true, 'aria-label': 'readonly' }))
    const input = checkbox()

    await userEvent.click(input)
    expect(input.checked).toBe(true)
  })

  it('keeps controlled readOnly checkbox in sync with external value changes after a click', async () => {
    const checked = ref(false)
    render(() => [
      h(Checkbox, { checked: checked.value, readOnly: true, 'aria-label': 'readonly' }),
      h('button', { type: 'button', onClick: () => (checked.value = !checked.value) }, 'toggle'),
    ])
    const input = checkbox()

    await userEvent.click(input)
    expect(input.checked).toBe(false)

    await userEvent.click(getByText('toggle'))
    expect(input.checked).toBe(true)

    await userEvent.click(input)
    expect(input.checked).toBe(true)

    await userEvent.click(getByText('toggle'))
    expect(input.checked).toBe(false)
  })

  it('does not change Checkbox.Group value when a readOnly checkbox is clicked', async () => {
    const spy = vi.fn()
    render(() =>
      h(Checkbox.Group, { modelValue: [], onChange: spy }, () =>
        h(Checkbox, { value: 'test-value', readOnly: true, 'aria-label': 'readonly' }),
      ),
    )

    await userEvent.click(checkbox())
    expect(spy).not.toHaveBeenCalled()
    expect(checkbox().checked).toBe(false)
  })

  it('resolves light variant colors for theme colors', () => {
    const { container } = render(() => h(Checkbox, { variant: 'light', color: 'blue' }))
    const root = container.querySelector('.mantine-Checkbox-root') as HTMLElement
    expect(root.getAttribute('data-variant')).toBe('light')
    expect(root.style.getPropertyValue('--checkbox-bg')).toBe('var(--mantine-color-blue-light)')
    expect(root.style.getPropertyValue('--checkbox-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
    expect(root.style.getPropertyValue('--checkbox-icon-color')).toBe(
      'var(--mantine-color-blue-light-color)',
    )
  })

  it('resolves light variant colors for css colors', () => {
    const { container } = render(() => h(Checkbox, { variant: 'light', color: '#e64980' }))
    const root = container.querySelector('.mantine-Checkbox-root') as HTMLElement
    const background = root.style.getPropertyValue('--checkbox-bg')
    expect(background).toContain('rgba(')
    expect(background).not.toBe(root.style.getPropertyValue('--checkbox-icon-color'))
    expect(root.style.getPropertyValue('--checkbox-icon-color')).toBe('#e64980')
  })

  it('resolves light variant colors for theme colors with shade', () => {
    const { container } = render(() => h(Checkbox, { variant: 'light', color: 'grape.7' }))
    const root = container.querySelector('.mantine-Checkbox-root') as HTMLElement
    const background = root.style.getPropertyValue('--checkbox-bg')
    expect(background).not.toBe('grape')
    expect(background).toBe(DEFAULT_THEME.colors.grape[7])
    expect(root.style.getPropertyValue('--checkbox-icon-color')).toBe(
      'var(--mantine-color-grape-light-color)',
    )
  })

  it('prefers iconColor over light variant icon color', () => {
    const { container } = render(() =>
      h(Checkbox, { variant: 'light', color: '#e64980', iconColor: 'red' }),
    )
    const root = container.querySelector('.mantine-Checkbox-root') as HTMLElement
    expect(root.style.getPropertyValue('--checkbox-icon-color')).toBe(
      'var(--mantine-color-red-filled)',
    )
  })

  it('exposes Group, Indicator and Card as static components', () => {
    expect(Checkbox.Group).toBe(CheckboxGroup)
    expect(Checkbox.Indicator).toBe(CheckboxIndicator)
    expect(Checkbox.Card).toBe(CheckboxCard)
  })

  it('renders Checkbox with label, description, error and indeterminate state', () => {
    const rootRef = ref<HTMLElement | null>(null)
    const wrapper = withProvider(() =>
      h(Checkbox, {
        id: 'checkbox',
        label: 'Accept',
        description: 'Checkbox description',
        error: 'Checkbox error',
        indeterminate: true,
        rootRef,
      }),
    )
    const input = wrapper.find('input[type="checkbox"]')

    expect(wrapper.text()).toContain('Accept')
    expect(wrapper.text()).toContain('Checkbox description')
    expect(wrapper.text()).toContain('Checkbox error')
    expect(input.attributes('data-indeterminate')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe('checkbox-description checkbox-error')
    expect(rootRef.value?.className).toContain('mantine-Checkbox-root')
  })

  it('does not set Checkbox data-error for empty error attribute', () => {
    const wrapper = render(() => [
      h(Checkbox, { id: 'empty-error', label: 'Empty error', error: '' }),
      h(Checkbox, { id: 'boolean-error', label: 'Boolean error', error: true }),
    ]).wrapper

    const emptyErrorInput = wrapper.find('#empty-error')
    const booleanErrorInput = wrapper.find('#boolean-error')

    expect(emptyErrorInput.attributes('data-error')).toBeUndefined()
    expect(emptyErrorInput.attributes('aria-describedby')).toBeUndefined()
    expect(booleanErrorInput.attributes('data-error')).toBeDefined()
  })

  it('Checkbox: renders label and description from named slots', () => {
    const wrapper = renderSlots(
      Checkbox,
      {},
      {
        label: () => h('span', { class: 'slot-label' }, 'Accept'),
        description: () => h('span', { class: 'slot-desc' }, 'Terms'),
      },
    )
    expect(wrapper.find('.slot-label').exists()).toBe(true)
    expect(wrapper.find('.slot-desc').exists()).toBe(true)
  })

  it('Checkbox: renders custom icon via scoped slot', () => {
    const wrapper = renderSlots(
      Checkbox,
      { indeterminate: true },
      {
        icon: ({ indeterminate }: { indeterminate?: boolean }) =>
          h('span', { class: 'slot-icon' }, indeterminate ? 'minus' : 'check'),
      },
    )
    expect(wrapper.find('.slot-icon').text()).toBe('minus')
  })
})
