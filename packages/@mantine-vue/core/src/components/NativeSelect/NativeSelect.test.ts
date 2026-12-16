import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  fireEvent,
  inputDefaultProps,
  inputStylesApiSelectors,
  render,
  tests,
} from '@mantine-vue-tests/core'
import { getParsedNativeSelectData, NativeSelect } from './index'

const defaultProps = {
  ...inputDefaultProps,
  data: ['test-1', 'test-2'],
}

/** Renders inside `MantineProvider` and returns the Vue Test Utils wrapper. */
function withProvider(props: Record<string, any>, slots?: Record<string, any>) {
  return render(() => h(NativeSelect, props, slots)).wrapper
}

const selectOption = (select: HTMLSelectElement, value: string) => fireEvent.change(select, value)

describe('@mantine-vue/core/NativeSelect', () => {
  tests.itSupportsSystemProps({
    component: NativeSelect,
    props: defaultProps,
    displayName: 'NativeSelect',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: NativeSelect,
    props: defaultProps,
    selector: 'select',
  })

  tests.itSupportsSharedInputDefaults({
    component: NativeSelect,
    props: defaultProps,
    componentName: 'NativeSelect',
  })

  it('renders options from data prop', async () => {
    const { container, rerender } = render(() => h(NativeSelect, { data: ['test-1', 'test-2'] }))
    expect(container.querySelectorAll('option')).toHaveLength(2)

    await rerender(() =>
      h(NativeSelect, { data: ['test-1', { group: 'test-group', items: ['test-2', 'test-3'] }] }),
    )

    expect(container.querySelectorAll('option')).toHaveLength(3)
    expect(container.querySelectorAll('optgroup')).toHaveLength(1)
  })

  it('supports uncontrolled state', async () => {
    const { container } = render(() => h(NativeSelect, { data: ['test-1', 'test-2'] }))
    const select = container.querySelector('select')!
    await selectOption(select, 'test-2')
    expect(select.value).toBe('test-2')
  })

  it('supports controlled state', async () => {
    const onChange = vi.fn()
    const value = ref('test-1')
    const { container } = render(() =>
      h(NativeSelect, {
        data: ['test-1', 'test-2'],
        modelValue: value.value,
        // `change` is emitted with the selected value rather than the DOM event.
        onChange: (next: string) => onChange(next),
      }),
    )

    const select = container.querySelector('select')!
    await selectOption(select, 'test-2')
    await nextTick()
    expect(onChange).toHaveBeenCalledWith('test-2')
    expect(select.value).toBe('test-1')
  })

  it('parses native select data', () => {
    expect(getParsedNativeSelectData(undefined)).toEqual([])
    expect(
      getParsedNativeSelectData([
        'first',
        { value: 'second', disabled: true },
        { group: 'group', items: ['third', { value: 'fourth', label: 'Fourth' }] },
      ]),
    ).toEqual([
      { value: 'first', label: 'first' },
      { value: 'second', label: 'second', disabled: true },
      {
        group: 'group',
        items: [
          { value: 'third', label: 'third' },
          { value: 'fourth', label: 'Fourth' },
        ],
      },
    ])
  })

  it('supports v-model in both directions', async () => {
    const value = ref('test-1')
    const { wrapper } = render(() =>
      h(NativeSelect, {
        data: ['test-1', 'test-2'],
        modelValue: value.value,
        'onUpdate:modelValue': (next: string) => (value.value = next),
      }),
    )
    const select = wrapper.get('select')

    value.value = 'test-2'
    await nextTick()
    expect((select.element as HTMLSelectElement).value).toBe('test-2')

    await select.setValue('test-1')
    expect(value.value).toBe('test-1')
  })

  it('prefers children over data', () => {
    const wrapper = withProvider(
      { data: ['data-option'] },
      { default: () => h('option', { value: 'child-option' }, 'Child option') },
    )

    expect(wrapper.findAll('option')).toHaveLength(1)
    expect(wrapper.find('option').text()).toBe('Child option')
  })

  it('passes wrapper props to InputBase', () => {
    const wrapper = withProvider({
      id: 'native-select',
      label: 'Native label',
      description: 'Native description',
      error: true,
      disabled: true,
      data: ['value'],
    })

    const select = wrapper.find('select')

    expect(wrapper.text()).toContain('Native label')
    expect(wrapper.text()).toContain('Native description')
    expect(select.attributes('disabled')).toBeDefined()
    expect(select.attributes('aria-invalid')).toBe('true')
  })
})
