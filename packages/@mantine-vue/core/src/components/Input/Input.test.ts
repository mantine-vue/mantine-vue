import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { getByRole, getByText, queryAllByText, render, tests } from '@mantine-vue-tests/core'
import {
  Input,
  InputClearButton,
  InputDescription,
  InputError,
  InputLabel,
  InputPlaceholder,
  InputWrapper,
} from './index'

const defaultProps = {
  rightSection: 'right',
  leftSection: 'left',
}

function withProvider(component: any) {
  return render(() => component()).wrapper
}

const getInputWrapper = (element: HTMLElement) => element.querySelector('.mantine-Input-wrapper')!
const textbox = () => getByRole('textbox')

describe('@mantine-vue/core/Input', () => {
  tests.itSupportsVModel({ component: Input, selector: 'input', kind: 'text' })

  tests.itSupportsSystemProps({
    component: Input,
    props: defaultProps,
    varsResolver: true,
    polymorphic: true,
    polymorphicSelector: '.mantine-Input-input',
    displayName: 'Input',
    stylesApiSelectors: ['input', 'section', 'wrapper'],
  })

  tests.itSupportsFocusEvents({
    component: Input,
    props: defaultProps,
    selector: '.mantine-Input-input',
  })

  tests.itSupportsInputSections({
    component: Input,
    props: defaultProps,
  })

  it('sets data-error attribute based on error prop', async () => {
    const { rerender, container } = render(() => h(Input, { error: true }))
    expect(textbox().hasAttribute('data-error')).toBe(true)
    expect(getInputWrapper(container).hasAttribute('data-error')).toBe(true)

    await rerender(() => h(Input, { error: false }))
    expect(textbox().hasAttribute('data-error')).toBe(false)
    expect(getInputWrapper(container).hasAttribute('data-error')).toBe(false)
  })

  it('sets data-multiline attribute based on multiline prop', async () => {
    const { rerender, container } = render(() => h(Input, { multiline: true }))
    expect(getInputWrapper(container).hasAttribute('data-multiline')).toBe(true)

    await rerender(() => h(Input, { multiline: false }))
    expect(getInputWrapper(container).hasAttribute('data-multiline')).toBe(false)
  })

  it('sets data-with-left-section attribute based on leftSection prop', async () => {
    const { rerender, container } = render(() => h(Input, { leftSection: 'test' }))
    expect(getInputWrapper(container).hasAttribute('data-with-left-section')).toBe(true)

    await rerender(() => h(Input, { leftSection: null }))
    expect(getInputWrapper(container).hasAttribute('data-with-left-section')).toBe(false)
  })

  it('sets data-with-right-section attribute based on rightSection prop', async () => {
    const { rerender, container } = render(() => h(Input, { rightSection: 'test' }))
    expect(getInputWrapper(container).hasAttribute('data-with-right-section')).toBe(true)

    await rerender(() => h(Input, { rightSection: null }))
    expect(getInputWrapper(container).hasAttribute('data-with-right-section')).toBe(false)
  })

  it('sets data-with-bottom-section attribute based on __bottomSection prop', async () => {
    const { rerender, container } = render(() => h(Input, { __bottomSection: 'test' }))
    expect(getInputWrapper(container).hasAttribute('data-with-bottom-section')).toBe(true)

    await rerender(() => h(Input, { __bottomSection: null }))
    expect(getInputWrapper(container).hasAttribute('data-with-bottom-section')).toBe(false)
  })

  it('sets data-pointer attribute based on pointer prop', async () => {
    const { rerender, container } = render(() => h(Input, { pointer: true }))
    expect(getInputWrapper(container).hasAttribute('data-pointer')).toBe(true)

    await rerender(() => h(Input, { pointer: false }))
    expect(getInputWrapper(container).hasAttribute('data-pointer')).toBe(false)
  })

  it('sets data-disabled attribute based on disabled prop', async () => {
    const { rerender } = render(() => h(Input, { disabled: true }))
    expect(textbox().hasAttribute('data-disabled')).toBe(true)

    await rerender(() => h(Input, { disabled: false }))
    expect(textbox().hasAttribute('data-disabled')).toBe(false)
  })

  it('sets aria-invalid attribute based on error prop', async () => {
    const { rerender } = render(() => h(Input, { error: true }))
    expect(textbox().getAttribute('aria-invalid')).toBe('true')

    await rerender(() => h(Input, { error: false }))
    expect(textbox().hasAttribute('aria-invalid')).toBe(false)
  })

  it('sets data-variant attribute based on variant prop', async () => {
    const { rerender, container } = render(() => h(Input, { variant: 'filled' }))
    expect(getInputWrapper(container).getAttribute('data-variant')).toBe('filled')
    expect(textbox().getAttribute('data-variant')).toBe('filled')

    await rerender(() => h(Input, { variant: 'unstyled' }))
    expect(getInputWrapper(container).getAttribute('data-variant')).toBe('unstyled')
    expect(textbox().getAttribute('data-variant')).toBe('unstyled')
  })

  it('has aria-describedby attribute with id of description element', () => {
    render(() =>
      h(Input.Wrapper, { label: 'test', description: 'test-description', id: 'test-id' }, () =>
        h(Input, { id: 'test-id' }),
      ),
    )
    expect(textbox().getAttribute('aria-describedby')).toBe(getByText('test-description').id)
  })

  it('has aria-describedby attribute with id of error element', () => {
    render(() =>
      h(Input.Wrapper, { label: 'test', error: 'test-error', id: 'test-id' }, () =>
        h(Input, { id: 'test-id' }),
      ),
    )
    expect(textbox().getAttribute('aria-describedby')).toBe(getByText('test-error').id)
  })

  it('sets disabled attribute based on disabled prop', async () => {
    const { rerender } = render(() => h(Input, { disabled: true }))
    expect(textbox().hasAttribute('disabled')).toBe(true)

    await rerender(() => h(Input, { disabled: false }))
    expect(textbox().hasAttribute('disabled')).toBe(false)
  })

  it('allows setting size attribute on the input element', () => {
    render(() => h(Input, { inputSize: '5' }))
    expect(textbox().getAttribute('size')).toBe('5')
  })

  it('displays given __clearSection in right section if __clearable is true', async () => {
    const { rerender } = render(() => h(Input, { __clearable: true, __clearSection: 'clear' }))
    expect(getByText('clear')).toBeTruthy()

    await rerender(() => h(Input, { __clearable: false, __clearSection: 'clear' }))
    expect(queryAllByText('clear')).toHaveLength(0)
  })

  it('displays __clearSection next to rightSection', () => {
    render(() =>
      h(Input, {
        __clearable: true,
        __clearSection: h('span', 'clear'),
        rightSection: h('span', 'right'),
      }),
    )
    expect(getByText('clear')).toBeTruthy()
    expect(getByText('right')).toBeTruthy()
  })

  it('displays __defaultRightSection if __clearable is false and __clearSection is set', async () => {
    const defaultRight = () => h('span', 'default-right-section')
    const { rerender } = render(() =>
      h(Input, {
        __clearable: false,
        __clearSection: 'clear',
        __defaultRightSection: defaultRight(),
      }),
    )
    expect(getByText('default-right-section')).toBeTruthy()
    expect(queryAllByText('clear')).toHaveLength(0)

    await rerender(() =>
      h(Input, {
        __clearable: true,
        __clearSection: 'clear',
        __defaultRightSection: defaultRight(),
      }),
    )
    expect(getByText('default-right-section')).toBeTruthy()
    expect(getByText('clear')).toBeTruthy()

    await rerender(() =>
      h(Input, {
        rightSection: h('span', 'right-section'),
        __clearable: true,
        __clearSection: 'clear',
        __defaultRightSection: defaultRight(),
      }),
    )
    expect(queryAllByText('default-right-section')).toHaveLength(0)
    expect(getByText('clear')).toBeTruthy()
    expect(getByText('right-section')).toBeTruthy()
  })

  it('exposes compound components', () => {
    expect(Input.Wrapper).toBe(InputWrapper)
    expect(Input.Label).toBe(InputLabel)
    expect(Input.Description).toBe(InputDescription)
    expect(Input.Error).toBe(InputError)
    expect(Input.Placeholder).toBe(InputPlaceholder)
    expect(Input.ClearButton).toBe(InputClearButton)
  })

  it('passes loaderProps to the Loader component', () => {
    const { container } = render(() =>
      h(Input, { loading: true, loaderProps: { class: 'test-loader' } }),
    )
    expect(container.querySelector('.test-loader')).not.toBe(null)
  })

  // `rootRef` points at the input element; the wrapper is exposed as `wrapperElement`.
  it('assigns rootRef to the input element', () => {
    const rootRef = ref<HTMLElement | null>(null)

    withProvider(() => h(Input, { rootRef }))

    expect(rootRef.value?.tagName).toBe('INPUT')
    expect(rootRef.value?.className).toContain('mantine-Input-input')
  })

  it('follows the component prop with rootRef', () => {
    const rootRef = ref<HTMLElement | null>(null)

    withProvider(() => h(Input<'textarea'>, { component: 'textarea', rootRef }))

    expect(rootRef.value?.tagName).toBe('TEXTAREA')
  })

  it('exposes the wrapper separately as wrapperElement', async () => {
    const wrapper = withProvider(() => h(Input))
    await nextTick()

    const instance = wrapper.findComponent(Input as any)
    const { rootElement, wrapperElement } = instance.vm as any

    expect((rootElement as Element).tagName).toBe('INPUT')
    expect((wrapperElement as Element).className).toContain('mantine-Input-wrapper')
  })

  it('supports custom label element and standalone helper components', () => {
    const wrapper = withProvider(() =>
      h('div', [
        h(InputWrapper, { id: 'test-id', label: 'Label', labelElement: 'div' }, () => h(Input)),
        h(InputLabel, { required: true }, () => 'Standalone label'),
        h(InputDescription, null, () => 'Standalone description'),
        h(InputError, null, () => 'Standalone error'),
        h(InputPlaceholder, { error: true }, () => 'Placeholder'),
      ]),
    )

    expect(wrapper.find('.mantine-InputWrapper-label').element.tagName).toBe('DIV')
    expect(wrapper.text()).toContain('Standalone label *')
    expect(wrapper.text()).toContain('Standalone description')
    expect(wrapper.text()).toContain('Standalone error')
    expect(wrapper.text()).toContain('Placeholder')
  })

  it('renders clear sections and clear button', async () => {
    const onClick = vi.fn()
    const wrapper = withProvider(() =>
      h(Input, {
        __clearable: true,
        __clearSection: h(InputClearButton, { onClick, 'aria-label': 'clear value' }),
        rightSection: 'right',
      }),
    )

    expect(wrapper.find('[data-combined-clear-section]').exists()).toBe(true)
    expect(wrapper.text()).toContain('right')
    await wrapper.find('[aria-label="clear value"]').trigger('click')
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
