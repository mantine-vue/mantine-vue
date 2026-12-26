import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  externalInputFill,
  getByRole,
  getByText,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  queryAllByText,
  render,
  render as renderUi,
  tests,
  userEvent,
  renderToHtml,
} from '@mantine-vue-tests/core'
import { TagsInput } from './TagsInput'

const defaultProps = {
  ...inputDefaultProps,
  data: ['test-1', 'test-2'],
}

const combobox = () => getByRole('combobox') as HTMLInputElement
const hasText = (text: string) => queryAllByText(text).length > 0
const hiddenInput = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

/** Presses a key on the focused element. */
const press = (key: string) => userEvent.keyboard(document.activeElement ?? document.body, key)

/** Types `text` into the input, then presses Enter. */
async function typeAndEnter(input: HTMLElement, text: string) {
  await userEvent.type(input, text)
  await press('Enter')
}

/** Accessible name given by `aria-labelledby`. */
const labelledByName = (element: Element) =>
  document.getElementById(element.getAttribute('aria-labelledby')!)?.textContent

describe('@mantine-vue/core/TagsInput', () => {
  tests.itSupportsSystemProps({
    component: TagsInput,
    props: defaultProps,
    displayName: 'TagsInput',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: TagsInput,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: TagsInput,
    props: defaultProps,
    componentName: 'TagsInput',
  })

  it('correctly handles custom isDuplicate', async () => {
    render(() =>
      h(TagsInput, {
        data: ['test-1'],
        isDuplicate: (value: string) => value.startsWith('test'),
      }),
    )

    await userEvent.type(combobox(), 'test-2')
    await press('Enter')

    expect(document.querySelectorAll('.mantine-Pill-root')).toHaveLength(0)
  })

  it('calls onMaxTags when maxTags limit is reached', async () => {
    const onMaxTags = vi.fn()
    render(() => h(TagsInput, { maxTags: 2, onMaxTags }))

    await typeAndEnter(combobox(), 'test-1')
    await typeAndEnter(combobox(), 'test-2')
    expect(onMaxTags).not.toHaveBeenCalled()

    await typeAndEnter(combobox(), 'test-3')
    expect(onMaxTags).toHaveBeenCalledWith('test-3')
  })

  it('supports renderPill prop', () => {
    const { container } = render(() =>
      h(TagsInput, {
        defaultValue: ['React', 'Angular'],
        renderPill: ({ value }: any) => h('span', { class: 'test-pill' }, value),
      }),
    )

    const pills = container.querySelectorAll('.test-pill')
    expect(pills).toHaveLength(2)
    expect(pills[0].textContent).toBe('React')
    expect(pills[1].textContent).toBe('Angular')
  })

  it('handles default split chars (comma)', async () => {
    render(() => h(TagsInput))

    await userEvent.type(combobox(), 'React,')
    expect(getByText('React')).toBeTruthy()

    await userEvent.type(combobox(), 'Angular,')
    expect(getByText('Angular')).toBeTruthy()

    await typeAndEnter(combobox(), 'Vue')
    expect(getByText('Vue')).toBeTruthy()
  })

  it('handles custom split chars', async () => {
    render(() => h(TagsInput, { splitChars: [';', '|'] }))

    await userEvent.type(combobox(), 'React;')
    expect(getByText('React')).toBeTruthy()

    await userEvent.type(combobox(), 'Angular|')
    expect(getByText('Angular')).toBeTruthy()

    await typeAndEnter(combobox(), 'Vue')
    expect(getByText('Vue')).toBeTruthy()
  })

  it('treats split chars literally, including characters that are special in a regex', async () => {
    render(() => h(TagsInput, { splitChars: [' ', '-', ','] }))

    await userEvent.click(combobox())
    await userEvent.paste(combobox(), 'C++ AT&T-C#')

    expect(getByText('C++')).toBeTruthy()
    expect(getByText('AT&T')).toBeTruthy()
    expect(getByText('C#')).toBeTruthy()
  })

  it('does not throw when split chars form an out of order range', async () => {
    render(() => h(TagsInput, { splitChars: [',', '-', ' '] }))

    await userEvent.type(combobox(), 'React-')
    expect(getByText('React')).toBeTruthy()
  })

  it('handles paste with split chars', async () => {
    render(() => h(TagsInput))

    await userEvent.click(combobox())
    await userEvent.paste(combobox(), 'React,Angular,Vue')

    expect(getByText('React')).toBeTruthy()
    expect(getByText('Angular')).toBeTruthy()
    expect(getByText('Vue')).toBeTruthy()
  })

  it('removes an option from the dropdown after selecting it when its value differs from its label', async () => {
    const data = [
      { value: '1', label: 'Apple' },
      { group: 'Other', items: [{ value: '2', label: 'Banana' }, 'Cherry'] },
    ]
    const onChange = vi.fn()
    render(() => h(TagsInput, { 'aria-label': 'test-label', data, dropdownOpened: true, onChange }))
    const options = () =>
      Array.from(document.querySelectorAll('[role="option"]')).map((node) => node.textContent)

    await userEvent.click(getByRole('option', { name: 'Apple' }))
    expect(onChange).toHaveBeenLastCalledWith(['1'])
    expect(options()).toEqual(['Banana', 'Cherry'])

    await userEvent.click(getByRole('option', { name: 'Banana' }))
    expect(onChange).toHaveBeenLastCalledWith(['1', '2'])
    expect(options()).toEqual(['Cherry'])
  })

  it('removes last tag with Backspace', async () => {
    render(() => h(TagsInput, { defaultValue: ['React', 'Angular', 'Vue'] }))

    await userEvent.click(combobox())
    await press('Backspace')

    expect(getByText('React')).toBeTruthy()
    expect(getByText('Angular')).toBeTruthy()
    expect(hasText('Vue')).toBe(false)
  })

  it('accepts value on blur when acceptValueOnBlur is true', async () => {
    render(() => h(TagsInput, { acceptValueOnBlur: true }))

    await userEvent.type(combobox(), 'React')
    await userEvent.tab()

    expect(getByText('React')).toBeTruthy()
  })

  it('does not accept value on blur when acceptValueOnBlur is false', async () => {
    render(() => h(TagsInput, { acceptValueOnBlur: false }))

    await userEvent.type(combobox(), 'React')
    await userEvent.tab()

    expect(document.querySelectorAll('.mantine-Pill-root')).toHaveLength(0)
  })

  it('allows duplicate tags when allowDuplicates is true', async () => {
    render(() => h(TagsInput, { allowDuplicates: true }))

    await typeAndEnter(combobox(), 'React')
    await typeAndEnter(combobox(), 'React')

    expect(queryAllByText('React')).toHaveLength(2)
  })

  it('prevents duplicate tags by default', async () => {
    render(() => h(TagsInput))

    await typeAndEnter(combobox(), 'React')
    await typeAndEnter(combobox(), 'React')

    expect(queryAllByText('React')).toHaveLength(1)
  })

  it('calls onRemove when tag is removed', async () => {
    const onRemove = vi.fn()
    const { container } = render(() =>
      h(TagsInput, { defaultValue: ['React', 'Angular'], onRemove }),
    )

    await userEvent.click(container.querySelectorAll('.mantine-Pill-remove')[0])

    expect(onRemove).toHaveBeenCalledWith('React')
  })

  it('calls onClear when clear button is clicked', async () => {
    const onClear = vi.fn()
    const { container } = render(() =>
      h(TagsInput, { defaultValue: ['React', 'Angular'], clearable: true, onClear }),
    )

    await userEvent.click(container.querySelector('.mantine-InputClearButton-root')!)

    expect(onClear).toHaveBeenCalled()
  })

  it('adds tag on Enter key', async () => {
    render(() => h(TagsInput))

    await typeAndEnter(combobox(), 'React')

    expect(getByText('React')).toBeTruthy()
  })

  it('prevents changes when readOnly is true', async () => {
    render(() => h(TagsInput, { defaultValue: ['React'], readOnly: true }))

    await typeAndEnter(combobox(), 'Angular')

    expect(getByText('React')).toBeTruthy()
    expect(hasText('Angular')).toBe(false)
  })

  it('does not open the dropdown when readOnly is set', async () => {
    const onDropdownOpen = vi.fn()
    render(() => h(TagsInput, { ...defaultProps, readOnly: true, onDropdownOpen }))
    await userEvent.click(combobox())
    expect(queryAllByRole('listbox')).toHaveLength(0)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('prevents tag removal when readOnly is true', () => {
    const { container } = render(() =>
      h(TagsInput, { defaultValue: ['React', 'Angular'], readOnly: true }),
    )

    expect(container.querySelectorAll('.mantine-Pill-remove')).toHaveLength(0)
  })

  it('does not add tags on paste when readOnly is true', async () => {
    const onChange = vi.fn()
    render(() => h(TagsInput, { defaultValue: ['React'], readOnly: true, onChange }))

    await userEvent.click(combobox())
    await userEvent.paste(combobox(), 'Angular,Vue')

    expect(getByText('React')).toBeTruthy()
    expect(hasText('Angular')).toBe(false)
    expect(hasText('Vue')).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('prevents duplicate tags with case-insensitive check using default splitChars', async () => {
    const onDuplicate = vi.fn()
    render(() => h(TagsInput, { data: [], onDuplicate }))

    await userEvent.type(combobox(), 'One,')
    await userEvent.type(combobox(), 'one,')
    await userEvent.type(combobox(), 'ONE,')

    expect(getByText('One')).toBeTruthy()
    expect(queryAllByText('one')).toHaveLength(0)
    expect(queryAllByText('ONE')).toHaveLength(0)
    expect(onDuplicate).toHaveBeenCalledTimes(2)
    expect(onDuplicate).toHaveBeenCalledWith('one')
    expect(onDuplicate).toHaveBeenCalledWith('ONE')
  })

  it('prevents duplicate tags with case-insensitive check using custom splitChars', async () => {
    const onDuplicate = vi.fn()
    render(() => h(TagsInput, { data: [], splitChars: ['|'], onDuplicate }))

    await userEvent.type(combobox(), 'One|')
    await userEvent.type(combobox(), 'one|')
    await userEvent.type(combobox(), 'ONE|')

    expect(getByText('One')).toBeTruthy()
    expect(queryAllByText('one')).toHaveLength(0)
    expect(queryAllByText('ONE')).toHaveLength(0)
    expect(onDuplicate).toHaveBeenCalledTimes(2)
    expect(onDuplicate).toHaveBeenCalledWith('one')
    expect(onDuplicate).toHaveBeenCalledWith('ONE')
  })

  it('prevents duplicate tags when using Enter with custom splitChars', async () => {
    const onDuplicate = vi.fn()
    render(() => h(TagsInput, { data: [], splitChars: ['|'], onDuplicate }))

    await typeAndEnter(combobox(), 'One')
    expect(getByText('One')).toBeTruthy()

    await typeAndEnter(combobox(), 'one')
    expect(queryAllByText('one')).toHaveLength(0)

    await typeAndEnter(combobox(), 'TWO')
    expect(getByText('TWO')).toBeTruthy()

    expect(onDuplicate).toHaveBeenCalledTimes(1)
    expect(onDuplicate).toHaveBeenCalledWith('one')
  })

  it('correctly handles custom isDuplicate with splitChars', async () => {
    const onDuplicate = vi.fn()
    render(() =>
      h(TagsInput, {
        data: [],
        splitChars: ['|'],
        isDuplicate: (value: string) => value.startsWith('test'),
        onDuplicate,
      }),
    )

    await userEvent.type(combobox(), 'test-1|')
    await userEvent.type(combobox(), 'test-2|')
    await userEvent.type(combobox(), 'hello|')

    expect(hasText('test-1')).toBe(false)
    expect(hasText('test-2')).toBe(false)
    expect(getByText('hello')).toBeTruthy()
    expect(onDuplicate).toHaveBeenCalledTimes(2)
    expect(onDuplicate).toHaveBeenCalledWith('test-1')
    expect(onDuplicate).toHaveBeenCalledWith('test-2')
  })

  it('allows duplicate tags when allowDuplicates is true with splitChars', async () => {
    render(() => h(TagsInput, { data: [], splitChars: ['|'], allowDuplicates: true }))

    await userEvent.type(combobox(), 'One|')
    await userEvent.type(combobox(), 'one|')
    await userEvent.type(combobox(), 'ONE|')

    expect(queryAllByText(/^(One|one|ONE)$/)).toHaveLength(3)
  })

  describe('external input changes (autofill)', () => {
    it('does not display phantom text', async () => {
      render(() => h(TagsInput, { ...defaultProps, name: 'test' }))
      await externalInputFill(combobox(), 'test-1')
      expect(combobox().value).toBe('')
      expect(hiddenInput('test').value).toBe('')
    })

    it('does not turn an external fill into a tag on blur', async () => {
      render(() => h(TagsInput, { ...defaultProps, name: 'test', acceptValueOnBlur: true }))
      await externalInputFill(combobox(), 'test-1')
      await userEvent.click(combobox())
      await userEvent.tab()
      expect(hiddenInput('test').value).toBe('')
    })

    it('does not interfere with typing', async () => {
      render(() => h(TagsInput, { ...defaultProps, name: 'test' }))
      await typeAndEnter(combobox(), 'new-tag')
      expect(combobox().value).toBe('')
      expect(hiddenInput('test').value).toBe('new-tag')
    })
  })

  it('links listbox to the rendered label with aria-labelledby', async () => {
    const { rerender } = render(() =>
      h(TagsInput, { label: 'Test label', data: ['test-1', 'test-2'], dropdownOpened: true }),
    )
    expect(labelledByName(getByRole('listbox'))).toBe('Test label')

    await rerender(() =>
      h(TagsInput, {
        label: 'Test label',
        labelProps: { id: 'custom-label-id' },
        data: ['test-1', 'test-2'],
        dropdownOpened: true,
      }),
    )
    expect(getByRole('listbox').getAttribute('aria-labelledby')).toBe('custom-label-id')
    expect(labelledByName(getByRole('listbox'))).toBe('Test label')
  })

  it('does not reference label in aria-labelledby when label is excluded from inputWrapperOrder', () => {
    render(() =>
      h(TagsInput, {
        label: 'Test label',
        'aria-label': 'Test aria-label',
        inputWrapperOrder: ['input'],
        data: ['test-1', 'test-2'],
        dropdownOpened: true,
      }),
    )
    expect(getByRole('listbox').hasAttribute('aria-labelledby')).toBe(false)
    expect(getByRole('listbox').getAttribute('aria-label')).toBe('Test aria-label')
  })

  it('passes loaderProps to the Loader component', () => {
    const { container } = render(() =>
      h(TagsInput, { loading: true, loaderProps: { class: 'test-loader' } }),
    )
    expect(container.querySelector('.test-loader')).not.toBe(null)
  })

  describe('Vue-specific behavior', () => {
    function renderWithSlots(
      component: any,
      props: Record<string, any>,
      slots: Record<string, any> = {},
    ) {
      return renderUi(() =>
        h(
          component,
          { ...props, comboboxProps: { withinPortal: false, ...props.comboboxProps } },
          slots,
        ),
      ).wrapper
    }

    it('keeps renderPill slot precedence over its prop', () => {
      const wrapper = renderWithSlots(
        TagsInput,
        {
          defaultValue: ['Vue'],
          renderPill: ({ value }: any) => h('span', { class: 'prop-pill' }, value),
        },
        {
          renderPill: ({ value }: any) => h('span', { class: 'slot-pill' }, value),
        },
      )

      expect(wrapper.find('.slot-pill').exists()).toBe(true)
      expect(wrapper.find('.prop-pill').exists()).toBe(false)
    })

    function withProvider(component: any, props: Record<string, any>) {
      return render(() =>
        h(component, {
          ...props,
          comboboxProps: { withinPortal: false, ...props.comboboxProps },
        }),
      ).wrapper
    }

    it('forwards the paste listener once and ignores the paste when readOnly is set', async () => {
      const onPaste = vi.fn()
      render(() => h(TagsInput, { defaultValue: ['a'], readOnly: true, onPaste } as any))

      await userEvent.paste(combobox(), 'b,c')
      expect(document.querySelectorAll('.mantine-Pill-root')).toHaveLength(1)
      expect(onPaste).toHaveBeenCalledTimes(1)
    })

    it('treats TagsInput splitChars literally', async () => {
      const onChange = vi.fn()
      const wrapper = withProvider(TagsInput, { splitChars: ['a-z'], onChange })
      const input = wrapper.find('input:not([type="hidden"])')
      ;(input.element as HTMLInputElement).focus()
      await input.setValue('first a-z second')
      await input.trigger('keydown', { key: 'Enter' })
      expect(onChange).toHaveBeenLastCalledWith(['first', 'second'])
    })
    it('creates tags, prevents duplicates, and honors maxTags', async () => {
      const onDuplicate = vi.fn()
      const onMaxTags = vi.fn()
      const wrapper = withProvider(TagsInput, {
        defaultValue: ['Vue'],
        maxTags: 2,
        onDuplicate,
        onMaxTags,
      })
      const input = wrapper.find('input:not([type="hidden"])')
      ;(input.element as HTMLInputElement).focus()
      await input.setValue('vue')
      await input.trigger('keydown', { key: 'Enter' })
      expect(onDuplicate).toHaveBeenCalledWith('vue')
      await input.setValue('React')
      await input.trigger('keydown', { key: 'Enter' })
      await input.setValue('Svelte')
      await input.trigger('keydown', { key: 'Enter' })
      expect(onMaxTags).toHaveBeenCalledWith('Svelte')
      expect((wrapper.find('input[type="hidden"]').element as HTMLInputElement).value).toBe(
        'Vue,React',
      )
    })
  })

  describe('Vue-specific behavior (SSR)', () => {
    it('renders its default value during SSR', async () => {
      const html = await renderToHtml(() =>
        h(TagsInput, { defaultValue: ['tag'], comboboxProps: { withinPortal: false } }),
      )
      expect(html).toContain('tag')
    })
  })
})
