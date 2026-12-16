import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import {
  getAllByRole,
  getByPlaceholderText,
  getByRole,
  queryAllByRole,
  render as renderUi,
  tests,
  userEvent,
  wait,
  waitFor,
} from '@mantine-vue-tests/core'
import { Button } from '../Button'
import { ComboboxPopover } from './index'

const target = () => h(ComboboxPopover.Target, null, () => h(Button, null, () => 'Toggle'))

const defaultProps = {
  data: ['test-1', 'test-2'],
}

function render(props: Record<string, any> = {}, targetLabel = 'Toggle') {
  return renderUi(() =>
    h(ComboboxPopover, { comboboxProps: { withinPortal: false }, ...props }, () =>
      h(ComboboxPopover.Target, null, () => h(Button, null, () => targetLabel)),
    ),
  ).wrapper
}

async function openDropdown(wrapper: ReturnType<typeof render>) {
  await wrapper.find('[role="combobox"]').trigger('click')
  await flushPromises()
  await nextTick()
}

function options(wrapper: ReturnType<typeof render>) {
  return wrapper.findAll('[role="option"]')
}

function optionByName(wrapper: ReturnType<typeof render>, name: string) {
  return options(wrapper).find((option) => option.text() === name)!
}

const listbox = () => queryAllByRole('listbox')[0] ?? null
const combobox = () => getByRole('combobox')

function renderSlots(component: any, props: Record<string, any> = {}, slots?: any) {
  return renderUi(() => h(component, props, slots)).wrapper
}

describe('@mantine-vue/core/ComboboxPopover', () => {
  tests.itSupportsSystemProps({
    component: ComboboxPopover,
    props: defaultProps,
    slots: { default: target },
    displayName: 'ComboboxPopover',
    refType: null,
    variant: false,
    size: false,
    id: false,
    mod: false,
    styleProps: false,
    classes: false,
    extend: false,
    withProps: false,
    providerName: null,
  })

  it('opens/closes dropdown on target click', async () => {
    renderUi(() => h(ComboboxPopover, defaultProps, target))
    expect(listbox()).toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).toBe(null)
  })

  it('closes dropdown after selecting option in single mode', async () => {
    renderUi(() => h(ComboboxPopover, defaultProps, target))
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)
    await userEvent.click(getByRole('option', { name: 'test-1' }))
    expect(listbox()).toBe(null)
  })

  it('keeps dropdown open after selecting option in multiple mode', async () => {
    renderUi(() => h(ComboboxPopover, { data: ['test-1', 'test-2'], multiple: true }, target))
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)
    await userEvent.click(getByRole('option', { name: 'test-1' }))
    expect(listbox()).not.toBe(null)
  })

  it('allows controlling dropdown state with dropdownOpened prop', async () => {
    const { rerender } = renderUi(() =>
      h(ComboboxPopover, { ...defaultProps, dropdownOpened: true }, target),
    )
    expect(listbox()).not.toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).not.toBe(null)

    await rerender(() => h(ComboboxPopover, { ...defaultProps, dropdownOpened: false }, target))
    expect(listbox()).toBe(null)
    await userEvent.click(combobox())
    expect(listbox()).toBe(null)
  })

  it('clears search value after option selection in searchable mode', async () => {
    renderUi(() =>
      h(ComboboxPopover, { data: ['React', 'Angular', 'Vue'], searchable: true }, target),
    )
    await userEvent.click(combobox())
    await userEvent.type(getByPlaceholderText('Search...'), 'Rea')
    await userEvent.click(getByRole('option', { name: 'React' }))
    await userEvent.click(combobox())
    expect((getByPlaceholderText('Search...') as HTMLInputElement).value).toBe('')
    expect(getAllByRole('option')).toHaveLength(3)
  })

  it('supports search Styles API selector', async () => {
    renderUi(() =>
      h(
        ComboboxPopover,
        { data: ['React', 'Angular'], searchable: true, classNames: { search: 'test-search' } },
        target,
      ),
    )
    await userEvent.click(combobox())
    expect(getByPlaceholderText('Search...').classList.contains('test-search')).toBe(true)
  })

  it('returns focus to the target when searchable dropdown is closed with Escape', async () => {
    renderUi(() => h(ComboboxPopover, { data: ['React', 'Angular'], searchable: true }, target))
    await userEvent.click(combobox())
    await waitFor(() => expect(document.activeElement).toBe(getByPlaceholderText('Search...')))
    await userEvent.keyboard(document.activeElement!, 'Escape')
    await waitFor(() => expect(document.activeElement).toBe(combobox()))
  })

  it('returns focus to the target after option is selected in searchable mode', async () => {
    renderUi(() => h(ComboboxPopover, { data: ['React', 'Angular'], searchable: true }, target))
    await userEvent.click(combobox())
    await waitFor(() => expect(document.activeElement).toBe(getByPlaceholderText('Search...')))
    await userEvent.click(getByRole('option', { name: 'React' }))
    await waitFor(() => expect(document.activeElement).toBe(combobox()))
  })

  it('does not steal focus from an element clicked outside of searchable dropdown', async () => {
    renderUi(() => [
      h(ComboboxPopover, { data: ['React', 'Angular'], searchable: true }, target),
      h('input', { 'data-testid': 'outside' }),
    ])
    const outside = () => document.querySelector('[data-testid="outside"]')!
    await userEvent.click(combobox())
    await waitFor(() => expect(document.activeElement).toBe(getByPlaceholderText('Search...')))
    await userEvent.click(outside())
    await wait(50)
    expect(document.activeElement).toBe(outside())
  })

  it('does not move focus to the target on outside click when dropdownOpened is controlled', async () => {
    renderUi(() => [
      h(
        ComboboxPopover,
        { data: ['React', 'Angular'], searchable: true, dropdownOpened: true },
        target,
      ),
      h('input', { 'data-testid': 'outside' }),
    ])
    const outside = () => document.querySelector('[data-testid="outside"]')!
    await userEvent.click(outside())
    await wait(50)
    expect(document.activeElement).toBe(outside())
    expect(listbox()).not.toBe(null)
  })

  it('renders without errors with controlled component', () => {
    const Wrapper = defineComponent({
      setup() {
        const value = ref<string | null>(null)
        return () =>
          h(
            ComboboxPopover,
            {
              data: ['test-1', 'test-2'],
              modelValue: value.value,
              'onUpdate:modelValue': (next: string | null) => (value.value = next),
            },
            () =>
              h(ComboboxPopover.Target, null, () => h(Button, null, () => value.value || 'Select')),
          )
      },
    })

    renderUi(() => h(Wrapper))
    expect(combobox()).toBeTruthy()
  })

  it('exposes Target as a static property', () => {
    expect(ComboboxPopover.Target).toBeDefined()
  })

  it('renders a combobox target', () => {
    const wrapper = render({ data: ['test-1', 'test-2'] })
    expect(wrapper.find('[role="combobox"]').exists()).toBe(true)
  })

  it('supports uncontrolled single value state', async () => {
    const spy = vi.fn()
    const wrapper = render({ data: ['test-1', 'test-2'], onChange: spy })
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-1').trigger('click')
    expect(spy).toHaveBeenCalledWith('test-1')
  })

  it('supports controlled single value state', async () => {
    const spy = vi.fn()
    const wrapper = render({ data: ['test-1', 'test-2'], modelValue: 'test-1', onChange: spy })
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-2').trigger('click')
    expect(spy).toHaveBeenCalledWith('test-2')
  })

  it('allows deselecting the selected option in single mode', async () => {
    const spy = vi.fn()
    const wrapper = render({ data: ['test-1', 'test-2'], defaultValue: 'test-1', onChange: spy })
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-1').trigger('click')
    expect(spy).toHaveBeenCalledWith(null)
  })

  it('does not allow deselecting when allowDeselect is false', async () => {
    const spy = vi.fn()
    const wrapper = render({
      data: ['test-1', 'test-2'],
      defaultValue: 'test-1',
      allowDeselect: false,
      onChange: spy,
    })
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-1').trigger('click')
    expect(spy).toHaveBeenCalledWith('test-1')
  })

  it('supports uncontrolled multiple value state', async () => {
    const spy = vi.fn()
    const wrapper = render({ data: ['test-1', 'test-2'], multiple: true, onChange: spy })
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-1').trigger('click')
    expect(spy).toHaveBeenCalledWith(['test-1'])
  })

  it('supports controlled multiple value state', async () => {
    const spy = vi.fn()
    const wrapper = render({
      data: ['test-1', 'test-2'],
      multiple: true,
      modelValue: ['test-1'],
      onChange: spy,
    })
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-2').trigger('click')
    expect(spy).toHaveBeenCalledWith(['test-1', 'test-2'])
  })

  it('allows deselecting in multiple mode', async () => {
    const spy = vi.fn()
    const wrapper = render({
      data: ['test-1', 'test-2'],
      multiple: true,
      defaultValue: ['test-1'],
      onChange: spy,
    })
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-1').trigger('click')
    expect(spy).toHaveBeenCalledWith([])
  })

  it('displays nothing found message when there is no data', async () => {
    const wrapper = render({ data: [], nothingFoundMessage: 'No data' })
    await openDropdown(wrapper)
    expect(wrapper.text()).toContain('No data')
  })

  it('displays check icon for selected option', async () => {
    const wrapper = render({
      data: ['test-1', 'test-2'],
      defaultValue: 'test-1',
      withCheckIcon: true,
    })
    await openDropdown(wrapper)
    expect(optionByName(wrapper, 'test-1').find('svg').exists()).toBe(true)
  })

  it('sets input value on the hidden input', async () => {
    const wrapper = render({ data: ['test-1', 'test-2'], name: 'test-combobox-popover' })
    const input = () =>
      wrapper.find('input[name="test-combobox-popover"]').element as HTMLInputElement
    expect(input().value).toBe('')
    await openDropdown(wrapper)
    await optionByName(wrapper, 'test-1').trigger('click')
    expect(input().value).toBe('test-1')
  })

  it('calls onDropdownOpen and onDropdownClose', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    const wrapper = render({
      data: ['test-1', 'test-2'],
      onDropdownOpen: onOpen,
      onDropdownClose: onClose,
    })
    await openDropdown(wrapper)
    expect(onOpen).toHaveBeenCalledTimes(1)
    await openDropdown(wrapper)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('supports data with groups', async () => {
    const wrapper = render({
      data: [
        { group: 'Frontend', items: ['React', 'Vue'] },
        { group: 'Backend', items: ['Node', 'Python'] },
      ],
    })
    await openDropdown(wrapper)
    expect(wrapper.text()).toContain('Frontend')
    expect(wrapper.text()).toContain('Backend')
    expect(options(wrapper)).toHaveLength(4)
  })

  it('renders search input in dropdown when searchable', async () => {
    const wrapper = render({ data: ['React', 'Angular', 'Vue'], searchable: true })
    await openDropdown(wrapper)
    expect(wrapper.find('input[placeholder="Search..."]').exists()).toBe(true)
  })

  it('filters options when typing in search input', async () => {
    const wrapper = render({ data: ['React', 'Angular', 'Vue'], searchable: true })
    await openDropdown(wrapper)
    expect(options(wrapper)).toHaveLength(3)
    await wrapper.find('input[placeholder="Search..."]').setValue('Rea')
    await nextTick()
    expect(options(wrapper)).toHaveLength(1)
    expect(options(wrapper)[0].text()).toBe('React')
  })

  it('displays nothing found message when search has no matches', async () => {
    const wrapper = render({
      data: ['React', 'Angular', 'Vue'],
      searchable: true,
      nothingFoundMessage: 'Nothing found',
    })
    await openDropdown(wrapper)
    await wrapper.find('input[placeholder="Search..."]').setValue('xyz')
    await nextTick()
    expect(wrapper.text()).toContain('Nothing found')
  })

  it('ComboboxPopover: renders custom option content from the #option slot', () => {
    const wrapper = renderSlots(
      ComboboxPopover,
      { data: ['React', 'Vue'], dropdownOpened: true, comboboxProps: { withinPortal: false } },
      {
        default: () => h(ComboboxPopover.Target, null, () => h(Button, null, () => 'Open')),
        option: ({ option }: { option: { value: string; label: string } }) =>
          h('span', { class: 'custom-option' }, `★ ${option.label}`),
      },
    )
    expect(wrapper.findAll('.custom-option').length).toBeGreaterThan(0)
    expect(wrapper.text()).toContain('★ React')
  })

  it('ComboboxPopover: renders #nothingFound slot and it wins over the nothingFoundMessage prop', () => {
    const fromSlot = renderSlots(
      ComboboxPopover,
      { data: [], dropdownOpened: true, comboboxProps: { withinPortal: false } },
      {
        default: () => h(ComboboxPopover.Target, null, () => h(Button, null, () => 'Open')),
        nothingFound: () => h('span', { class: 'slot-nf' }, 'No data'),
      },
    )
    expect(fromSlot.find('.slot-nf').exists()).toBe(true)

    const both = renderSlots(
      ComboboxPopover,
      {
        data: [],
        dropdownOpened: true,
        nothingFoundMessage: 'Prop message',
        comboboxProps: { withinPortal: false },
      },
      {
        default: () => h(ComboboxPopover.Target, null, () => h(Button, null, () => 'Open')),
        nothingFound: () => h('span', { class: 'slot-nf' }, 'Slot wins'),
      },
    )
    expect(both.text()).toContain('Slot wins')
    expect(both.find('.slot-nf').exists()).toBe(true)
  })
})
