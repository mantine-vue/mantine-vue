import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  createContextContainer,
  fireEvent,
  getByRole,
  render,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { Combobox, ComboboxOption } from './Combobox'

const TestContainer = createContextContainer(ComboboxOption, Combobox, { withinPortal: false })

const defaultProps = {
  value: 'test',
}

const option = () => getByRole('option')

describe('@mantine-vue/core/ComboboxOption', () => {
  tests.itSupportsSystemProps({
    component: TestContainer,
    props: defaultProps,
    children: true,
    displayName: 'ComboboxOption',
    stylesApiSelectors: ['option'],
    stylesApiName: 'Combobox',
    selector: '.mantine-Combobox-option',
    compound: true,
    providerStylesApi: false,
  })

  tests.itThrowsContextError({
    component: ComboboxOption,
    props: defaultProps,
    error: 'Combobox component was not found in tree',
  })

  it('sets data-combobox-active attribute based on active prop', async () => {
    const { rerender } = render(() => h(TestContainer, { ...defaultProps, active: true }))
    expect(option().hasAttribute('data-combobox-active')).toBe(true)

    await rerender(() => h(TestContainer, { ...defaultProps, active: false }))
    expect(option().hasAttribute('data-combobox-active')).toBe(false)
  })

  it('sets data-combobox-selected attribute based on selected prop', async () => {
    const { rerender } = render(() => h(TestContainer, { ...defaultProps, selected: true }))
    expect(option().hasAttribute('data-combobox-selected')).toBe(true)

    await rerender(() => h(TestContainer, { ...defaultProps, selected: false }))
    expect(option().hasAttribute('data-combobox-selected')).toBe(false)
  })

  it('sets data-combobox-disabled attribute based on disabled prop', async () => {
    const { rerender } = render(() => h(TestContainer, { ...defaultProps, disabled: true }))
    expect(option().hasAttribute('data-combobox-disabled')).toBe(true)

    await rerender(() => h(TestContainer, { ...defaultProps, disabled: false }))
    expect(option().hasAttribute('data-combobox-disabled')).toBe(false)
  })

  it('sets aria-disabled attribute based on disabled prop', async () => {
    const { rerender } = render(() => h(TestContainer, { ...defaultProps, disabled: true }))
    expect(option().getAttribute('aria-disabled')).toBe('true')

    await rerender(() => h(TestContainer, { ...defaultProps, disabled: false }))
    expect(option().hasAttribute('aria-disabled')).toBe(false)
  })

  it('allows overriding aria-disabled attribute', async () => {
    const { rerender } = render(() => h(TestContainer, { ...defaultProps, 'aria-disabled': true }))
    expect(option().getAttribute('aria-disabled')).toBe('true')

    await rerender(() =>
      h(TestContainer, { ...defaultProps, disabled: true, 'aria-disabled': false }),
    )
    expect(option().getAttribute('aria-disabled')).toBe('false')
  })

  it('calls onClick when the option is clicked', async () => {
    const spy = vi.fn()
    render(() => h(TestContainer, { ...defaultProps, onClick: spy }))

    await userEvent.click(option())
    expect(spy).toHaveBeenCalled()
  })

  it('calls onMousedown when the option is clicked', async () => {
    const spy = vi.fn()
    render(() => h(TestContainer, { ...defaultProps, onMousedown: spy }))

    await userEvent.click(option())
    expect(spy).toHaveBeenCalled()
  })

  it('calls onMouseover when the option is hovered', async () => {
    const spy = vi.fn()
    render(() => h(TestContainer, { ...defaultProps, onMouseover: spy }))

    await fireEvent.dispatch(option(), new MouseEvent('mouseover', { bubbles: true }))
    expect(spy).toHaveBeenCalled()
  })
})
