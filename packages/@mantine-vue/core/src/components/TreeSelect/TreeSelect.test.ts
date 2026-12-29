import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import {
  externalInputFill,
  fireEvent,
  getByLabelText,
  getByRole,
  getByText,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByRole,
  render,
  tests,
  userEvent,
  renderToHtml,
} from '@mantine-vue-tests/core'
import { DirectionProvider } from '../../core'
import { Pill } from '../Pill'
import type { TreeNodeData } from '../Tree/Tree.types'
import { TreeSelect } from './TreeSelect'
import type { TreeSelectRenderPillPayload } from './TreeSelect.types'

const treeData: TreeNodeData[] = [
  {
    value: 'fruits',
    label: 'Fruits',
    children: [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana' },
    ],
  },
  {
    value: 'vegetables',
    label: 'Vegetables',
    children: [
      { value: 'carrot', label: 'Carrot' },
      { value: 'broccoli', label: 'Broccoli' },
    ],
  },
  { value: 'milk', label: 'Milk' },
]

const deepData: TreeNodeData[] = [
  {
    value: 'root',
    label: 'Root',
    children: [
      {
        value: 'branch',
        label: 'Branch',
        children: [{ value: 'leaf', label: 'Leaf' }],
      },
    ],
  },
]

const defaultProps = {
  ...inputDefaultProps,
  data: treeData,
}

const renderTreeSelect = (props: Record<string, any> = {}) =>
  render(() => h(TreeSelect, { ...defaultProps, ...props }))

const combobox = () => getByRole('combobox') as HTMLInputElement
const option = (name: string) => getByRole('option', { name })
const hasOption = (name: string) => queryAllByRole('option', { name }).length > 0
const listboxOpened = () => queryAllByRole('listbox').length > 0
const hiddenInput = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
/** Whether a pill with the given label is rendered. */
const hasPill = (text: string) =>
  Array.from(document.querySelectorAll('.mantine-Pill-label')).some(
    (label) => label.textContent === text,
  )
const getAllByLabel = (label: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(`[aria-label="${label}"]`))
const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

/** Presses a key on the focused element. */
const press = (key: string) => userEvent.keyboard(document.activeElement ?? document.body, key)

describe('@mantine-vue/core/TreeSelect', () => {
  tests.itSupportsSystemProps({
    component: TreeSelect,
    props: defaultProps,
    displayName: 'TreeSelect',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: TreeSelect,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: TreeSelect,
    props: defaultProps,
    componentName: 'TreeSelect',
  })

  it('opens/closes dropdown on input click', async () => {
    renderTreeSelect()
    expect(listboxOpened()).toBe(false)
    await userEvent.click(combobox())
    expect(listboxOpened()).toBe(true)
    await userEvent.click(combobox())
    expect(listboxOpened()).toBe(false)
  })

  it('does not open the dropdown when readOnly is set', async () => {
    const onDropdownOpen = vi.fn()
    renderTreeSelect({ searchable: true, readOnly: true, onDropdownOpen })
    await userEvent.click(combobox())
    expect(listboxOpened()).toBe(false)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('allows controlling dropdown state with dropdownOpened prop', async () => {
    const { rerender } = renderTreeSelect({ dropdownOpened: true })
    expect(listboxOpened()).toBe(true)
    await userEvent.click(combobox())
    expect(listboxOpened()).toBe(true)

    await rerender(() => h(TreeSelect, { ...defaultProps, dropdownOpened: false }))
    expect(listboxOpened()).toBe(false)
    await userEvent.click(combobox())
    expect(listboxOpened()).toBe(false)
  })

  it('renders tree nodes when dropdown is opened', async () => {
    renderTreeSelect()
    await userEvent.click(combobox())
    expect(option('Fruits')).toBeTruthy()
    expect(option('Vegetables')).toBeTruthy()
    expect(option('Milk')).toBeTruthy()
  })

  it('shows children when parent is expanded', async () => {
    renderTreeSelect({ defaultExpandedValues: ['fruits'] })
    await userEvent.click(combobox())
    expect(option('Apple')).toBeTruthy()
    expect(option('Banana')).toBeTruthy()
    expect(hasOption('Carrot')).toBe(false)
  })

  it('expands all nodes when defaultExpandAll is true', async () => {
    renderTreeSelect({ defaultExpandAll: true })
    await userEvent.click(combobox())
    expect(option('Apple')).toBeTruthy()
    expect(option('Banana')).toBeTruthy()
    expect(option('Carrot')).toBeTruthy()
    expect(option('Broccoli')).toBeTruthy()
  })

  it('does not show children when parent is collapsed', async () => {
    renderTreeSelect()
    await userEvent.click(combobox())
    expect(hasOption('Apple')).toBe(false)
    expect(hasOption('Banana')).toBe(false)
  })

  describe('single mode', () => {
    it('supports uncontrolled state', async () => {
      renderTreeSelect()
      await userEvent.click(combobox())
      await userEvent.click(option('Milk'))
      expect(combobox().value).toBe('Milk')
    })

    it('supports controlled state', async () => {
      const spy = vi.fn()
      renderTreeSelect({ modelValue: 'milk', onChange: spy })
      expect(combobox().value).toBe('Milk')
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(combobox().value).toBe('Milk')
      expect(spy).toHaveBeenCalledWith('fruits')
    })

    it('allows deselecting option by default', async () => {
      renderTreeSelect({ defaultValue: 'milk' })
      await userEvent.click(combobox())
      await userEvent.click(option('Milk'))
      expect(combobox().value).toBe('')
    })

    it('does not allow to deselect option if allowDeselect is false', async () => {
      renderTreeSelect({ defaultValue: 'milk', allowDeselect: false })
      await userEvent.click(combobox())
      await userEvent.click(option('Milk'))
      expect(combobox().value).toBe('Milk')
    })

    it('selects nested child nodes', async () => {
      renderTreeSelect({ defaultExpandedValues: ['fruits'] })
      await userEvent.click(combobox())
      await userEvent.click(option('Apple'))
      expect(combobox().value).toBe('Apple')
    })

    it('sets hidden input value', async () => {
      renderTreeSelect({ name: 'test-tree-select' })
      await userEvent.click(combobox())
      await userEvent.click(option('Milk'))
      expect(hiddenInput('test-tree-select').value).toBe('milk')
    })
  })

  describe('multiple mode', () => {
    it('supports uncontrolled state', async () => {
      renderTreeSelect({ mode: 'multiple', defaultExpandAll: true, name: 'test-multi' })
      await userEvent.click(combobox())
      await userEvent.click(option('Apple'))
      expect(hiddenInput('test-multi').value).toBe('apple')

      await userEvent.click(option('Banana'))
      expect(hiddenInput('test-multi').value).toBe('apple,banana')
    })

    it('supports controlled state', async () => {
      const spy = vi.fn()
      renderTreeSelect({
        mode: 'multiple',
        defaultExpandAll: true,
        modelValue: ['apple'],
        onChange: spy,
        name: 'test-multi',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Banana'))
      expect(hiddenInput('test-multi').value).toBe('apple')
      expect(spy).toHaveBeenCalledWith(['apple', 'banana'])
    })

    it('deselects value on second click', async () => {
      renderTreeSelect({
        mode: 'multiple',
        defaultExpandAll: true,
        defaultValue: ['apple', 'banana'],
        name: 'test-multi',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Apple'))
      expect(hiddenInput('test-multi').value).toBe('banana')
    })

    it('calls onRemove when pill remove button is clicked', async () => {
      const spy = vi.fn()
      renderTreeSelect({ mode: 'multiple', defaultValue: ['milk'], onRemove: spy })
      await userEvent.click(document.querySelector('.mantine-Pill-remove')!)
      expect(spy).toHaveBeenCalledWith('milk')
    })

    it('removes last value when backspace is pressed with empty search', async () => {
      renderTreeSelect({ mode: 'multiple', defaultValue: ['apple', 'milk'], searchable: true })
      await userEvent.click(combobox())
      await press('Backspace')
      expect(hasPill('Milk')).toBe(false)
      expect(hasPill('Apple')).toBe(true)
    })

    it('does not remove last value when backspace is pressed and readOnly is set', async () => {
      renderTreeSelect({
        mode: 'multiple',
        defaultValue: ['apple', 'milk'],
        searchable: true,
        readOnly: true,
      })
      await userEvent.click(combobox())
      await press('Backspace')
      expect(hasPill('Apple')).toBe(true)
      expect(hasPill('Milk')).toBe(true)
    })

    it('does not remove last value when backspace is pressed during IME composition', async () => {
      renderTreeSelect({ mode: 'multiple', defaultValue: ['apple', 'milk'], searchable: true })
      await fireEvent.keyDown(combobox(), { key: 'Backspace', isComposing: true })
      expect(hasPill('Apple')).toBe(true)
      expect(hasPill('Milk')).toBe(true)
    })

    it('does not open the dropdown when readOnly is set', async () => {
      const onDropdownOpen = vi.fn()
      renderTreeSelect({ mode: 'multiple', searchable: true, readOnly: true, onDropdownOpen })
      await userEvent.click(combobox())
      expect(listboxOpened()).toBe(false)
      expect(onDropdownOpen).not.toHaveBeenCalled()
    })

    it('does not toggle the dropdown with Space when readOnly is set', async () => {
      const onDropdownOpen = vi.fn()
      renderTreeSelect({ mode: 'multiple', placeholder: 'Pick', readOnly: true, onDropdownOpen })
      await fireEvent.keyDown(combobox(), { key: ' ' })
      expect(listboxOpened()).toBe(false)
      expect(onDropdownOpen).not.toHaveBeenCalled()
    })

    it('does not open the dropdown when disabled', async () => {
      const onDropdownOpen = vi.fn()
      const { container } = renderTreeSelect({ mode: 'multiple', disabled: true, onDropdownOpen })
      await userEvent.click(container.querySelector('.mantine-TreeSelect-input')!)
      expect(listboxOpened()).toBe(false)
      expect(onDropdownOpen).not.toHaveBeenCalled()
    })

    it('renders pills for selected values', () => {
      renderTreeSelect({
        mode: 'multiple',
        defaultExpandAll: true,
        defaultValue: ['apple', 'milk'],
      })
      expect(hasPill('Apple')).toBe(true)
      expect(hasPill('Milk')).toBe(true)
    })
  })

  describe('renderPill', () => {
    const customPill = ({ value, onRemove }: TreeSelectRenderPillPayload) =>
      h('button', { type: 'button', onClick: onRemove, 'data-testid': `custom-${value}` }, [
        `custom-${value}`,
      ])

    it('calls renderPill with node, value, onRemove, disabled and readOnly', () => {
      const renderPill = vi.fn(customPill)
      renderTreeSelect({
        mode: 'multiple',
        defaultValue: ['apple', 'milk'],
        disabled: true,
        readOnly: true,
        renderPill,
      })

      expect(renderPill).toHaveBeenCalledWith(
        expect.objectContaining({
          node: expect.objectContaining({ value: 'apple', label: 'Apple' }),
          value: 'apple',
          onRemove: expect.any(Function),
          disabled: true,
          readOnly: true,
        }),
      )
      expect(renderPill).toHaveBeenCalledWith(
        expect.objectContaining({
          node: expect.objectContaining({ value: 'milk', label: 'Milk' }),
          value: 'milk',
        }),
      )
    })

    it('renders renderPill output instead of the default pill', () => {
      renderTreeSelect({
        mode: 'multiple',
        defaultValue: ['apple', 'milk'],
        renderPill: customPill,
      })

      expect(byTestId('custom-apple')).not.toBe(null)
      expect(byTestId('custom-milk')).not.toBe(null)
      expect(document.querySelector('.mantine-Pill-root')).toBe(null)
    })

    it('removes the value when onRemove from the payload is called in multiple mode', async () => {
      const spy = vi.fn()
      renderTreeSelect({
        mode: 'multiple',
        defaultValue: ['apple', 'milk'],
        name: 'test-multiple',
        onRemove: spy,
        renderPill: customPill,
      })

      await userEvent.click(byTestId('custom-apple')!)

      expect(hiddenInput('test-multiple').value).toBe('milk')
      expect(spy).toHaveBeenCalledWith('apple')
      expect(byTestId('custom-apple')).toBe(null)
    })

    it('unchecks the whole subtree when onRemove is called for a parent pill in checkbox mode', async () => {
      const spy = vi.fn()
      renderTreeSelect({
        mode: 'checkbox',
        checkedStrategy: 'parent',
        defaultValue: ['fruits'],
        name: 'test-checkbox',
        onRemove: spy,
        renderPill: customPill,
      })

      await userEvent.click(byTestId('custom-fruits')!)

      expect(hiddenInput('test-checkbox').value).toBe('')
      expect(spy).toHaveBeenCalledWith('fruits')
    })

    it('unchecks only the node itself when checkStrictly is set', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        checkStrictly: true,
        defaultValue: ['fruits', 'apple'],
        name: 'test-checkbox',
        renderPill: customPill,
      })

      await userEvent.click(byTestId('custom-fruits')!)

      expect(hiddenInput('test-checkbox').value).toBe('apple')
    })

    it('passes a placeholder node when the value is not present in data', () => {
      const renderPill = vi.fn(customPill)
      renderTreeSelect({ mode: 'multiple', defaultValue: ['unknown'], renderPill })

      expect(renderPill).toHaveBeenCalledWith(
        expect.objectContaining({ node: { value: 'unknown', label: 'unknown' }, value: 'unknown' }),
      )
    })

    it('does not call renderPill for the overflow pill', () => {
      const renderPill = vi.fn(customPill)
      renderTreeSelect({
        mode: 'multiple',
        defaultValue: ['apple', 'milk'],
        maxDisplayedValues: 1,
        renderPill,
      })

      expect(renderPill).toHaveBeenCalledWith(expect.objectContaining({ value: 'apple' }))
      expect(renderPill).not.toHaveBeenCalledWith(expect.objectContaining({ value: 'milk' }))
      expect(hasPill('+1 more')).toBe(true)
    })
  })

  describe('checkbox mode', () => {
    it('supports uncontrolled state', async () => {
      renderTreeSelect({ mode: 'checkbox', defaultExpandAll: true, name: 'test-checkbox' })
      await userEvent.click(combobox())
      await userEvent.click(option('Apple'))
      expect(hiddenInput('test-checkbox').value).toBe('apple')
    })

    it('cascades check to children when parent is clicked', async () => {
      renderTreeSelect({ mode: 'checkbox', defaultExpandAll: true, name: 'test-checkbox' })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(hiddenInput('test-checkbox').value).toBe('apple,banana')
    })

    it('does not cascade when checkStrictly is true', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        checkStrictly: true,
        defaultExpandAll: true,
        name: 'test-checkbox',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(hiddenInput('test-checkbox').value).toBe('fruits')
    })

    it('unchecks all children when parent is unchecked', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        defaultExpandAll: true,
        defaultValue: ['apple', 'banana'],
        name: 'test-checkbox',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(hiddenInput('test-checkbox').value).toBe('')
    })

    it('supports checkedStrategy="all"', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        checkedStrategy: 'all',
        defaultExpandAll: true,
        name: 'test-checkbox',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      const hiddenValue = hiddenInput('test-checkbox').getAttribute('value')!
      expect(hiddenValue.split(',').sort()).toEqual(['apple', 'banana', 'fruits'])
    })

    it('supports checkedStrategy="parent"', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        checkedStrategy: 'parent',
        defaultExpandAll: true,
        name: 'test-checkbox',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(hiddenInput('test-checkbox').value).toBe('fruits')
    })

    it('renders pills for checked values', () => {
      renderTreeSelect({ mode: 'checkbox', defaultValue: ['apple'] })
      expect(hasPill('Apple')).toBe(true)
    })
  })

  describe('expand/collapse', () => {
    it('expands collapsed parent via chevron click', async () => {
      renderTreeSelect({ dropdownOpened: true })

      expect(hasOption('Apple')).toBe(false)

      const expandButtons = getAllByLabel('Expand')
      await userEvent.click(expandButtons[0])

      expect(option('Apple')).toBeTruthy()
    })

    it('expands parent on click when expandOnClick is true', async () => {
      renderTreeSelect({ expandOnClick: true, dropdownOpened: true })

      expect(hasOption('Apple')).toBe(false)

      await userEvent.click(option('Fruits'))

      expect(option('Apple')).toBeTruthy()
    })

    it('calls onExpandedChange when expand state changes', async () => {
      const spy = vi.fn()
      renderTreeSelect({ dropdownOpened: true, onExpandedChange: spy })

      const expandButtons = getAllByLabel('Expand')
      await userEvent.click(expandButtons[0])
      expect(spy).toHaveBeenCalled()
      expect(spy.mock.calls[0][0]).toContain('fruits')
    })

    it('exposes expand handler in renderNode payload to toggle expanded state', async () => {
      renderTreeSelect({
        dropdownOpened: true,
        renderNode: ({ node, hasChildren, expand }: any) =>
          h('span', [
            hasChildren
              ? h('button', {
                  type: 'button',
                  'aria-label': `toggle-${node.value}`,
                  onClick: expand,
                })
              : null,
            node.label,
          ]),
      })

      expect(hasOption('Apple')).toBe(false)

      await userEvent.click(getByLabelText('toggle-fruits'))
      expect(option('Apple')).toBeTruthy()

      await userEvent.click(getByLabelText('toggle-fruits'))
      expect(hasOption('Apple')).toBe(false)
    })

    it('renderNode expand handler is a no-op without side effects for leaf nodes', async () => {
      const onExpandedChange = vi.fn()
      const onChange = vi.fn()
      renderTreeSelect({
        dropdownOpened: true,
        onExpandedChange,
        onChange,
        renderNode: ({ node, expand }: any) =>
          h(
            'button',
            { type: 'button', 'aria-label': `toggle-${node.value}`, onClick: expand },
            node.label,
          ),
      })

      await userEvent.click(getByLabelText('toggle-milk'))
      expect(onExpandedChange).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('search', () => {
    it('filters options with searchable prop', async () => {
      renderTreeSelect({ searchable: true, defaultExpandAll: true })
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'Apple')
      expect(option('Apple')).toBeTruthy()
      expect(hasOption('Milk')).toBe(false)
    })

    it('displays nothing found message when no options match', async () => {
      renderTreeSelect({ searchable: true, nothingFoundMessage: 'Nothing found' })
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'xyz')
      expect(getByText('Nothing found')).toBeTruthy()
    })

    it('calls onSearchChange when search value changes', async () => {
      const spy = vi.fn()
      renderTreeSelect({ searchable: true, 'onUpdate:searchValue': spy })
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'test')
      expect(spy).toHaveBeenCalledWith('test')
    })

    it('clears search on selection when clearSearchOnChange is true', async () => {
      renderTreeSelect({ searchable: true })
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'Mil')
      await userEvent.click(option('Milk'))
      expect(combobox().value).toBe('Milk')
    })

    it('auto-expands parent branches in filtered results', async () => {
      renderTreeSelect({ searchable: true })
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'Apple')
      expect(option('Apple')).toBeTruthy()
    })
  })

  describe('keyboard navigation', () => {
    it('expands node on ArrowRight key', async () => {
      renderTreeSelect()
      await userEvent.click(combobox())

      expect(hasOption('Apple')).toBe(false)

      await press('ArrowDown')
      await press('ArrowRight')

      expect(option('Apple')).toBeTruthy()
    })

    it('collapses node on ArrowLeft key', async () => {
      renderTreeSelect({ defaultExpandedValues: ['fruits'] })
      await userEvent.click(combobox())

      expect(option('Apple')).toBeTruthy()

      await press('ArrowDown')
      await press('ArrowLeft')

      expect(hasOption('Apple')).toBe(false)
    })

    it('mirrors ArrowLeft and ArrowRight in rtl direction', async () => {
      render(() =>
        h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
          h(TreeSelect, defaultProps),
        ),
      )
      await userEvent.click(combobox())
      await press('ArrowDown')

      await press('ArrowRight')
      expect(hasOption('Apple')).toBe(false)

      await press('ArrowLeft')
      expect(option('Apple')).toBeTruthy()

      await press('ArrowRight')
      expect(hasOption('Apple')).toBe(false)
    })

    it('moves to the parent node on ArrowRight in rtl direction', async () => {
      render(() =>
        h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
          h(TreeSelect, { ...defaultProps, defaultExpandedValues: ['fruits'] }),
        ),
      )
      await userEvent.click(combobox())
      await press('ArrowDown')
      await press('ArrowDown')
      expect(option('Apple').hasAttribute('data-combobox-selected')).toBe(true)

      await press('ArrowRight')
      expect(option('Fruits').hasAttribute('data-combobox-selected')).toBe(true)
      expect(option('Apple')).toBeTruthy()
    })
  })

  describe('clearable', () => {
    it('clears value when clear button is clicked in single mode', async () => {
      renderTreeSelect({
        defaultValue: 'milk',
        clearable: true,
        clearButtonProps: { 'aria-label': 'Clear value' },
      })
      expect(combobox().value).toBe('Milk')
      await userEvent.click(getByLabelText('Clear value'))
      expect(combobox().value).toBe('')
    })

    it('calls onClear when clear button is clicked', async () => {
      const spy = vi.fn()
      renderTreeSelect({
        defaultValue: 'milk',
        clearable: true,
        onClear: spy,
        clearButtonProps: { 'aria-label': 'Clear value' },
      })
      await userEvent.click(getByLabelText('Clear value'))
      expect(spy).toHaveBeenCalled()
    })
  })

  it('displays nothing found message when data is empty', async () => {
    renderTreeSelect({ data: [], nothingFoundMessage: 'No data' })
    await userEvent.click(combobox())
    expect(getByText('No data')).toBeTruthy()
  })

  it('supports custom hidden input divider', () => {
    renderTreeSelect({
      mode: 'multiple',
      defaultValue: ['apple', 'milk'],
      hiddenInputValuesDivider: '|',
      name: 'test',
    })
    expect(hiddenInput('test').value).toBe('apple|milk')
  })

  it('supports dynamically changing data', async () => {
    const Wrapper = defineComponent({
      setup() {
        const data = ref<TreeNodeData[]>([{ value: 'a', label: 'Alpha' }])
        return () => [
          h(TreeSelect, { label: 'Test', data: data.value, modelValue: 'a' }),
          h(
            'button',
            { type: 'button', onClick: () => (data.value = [{ value: 'a', label: 'Updated' }]) },
            'Update',
          ),
        ]
      },
    })

    render(() => h(Wrapper))
    expect(combobox().value).toBe('Alpha')
    await userEvent.click(getByRole('button', { name: 'Update' }))
    expect(combobox().value).toBe('Updated')
  })

  it('renders tree lines with withLines prop', () => {
    const { container } = renderTreeSelect({
      dropdownOpened: true,
      defaultExpandAll: true,
      withLines: true,
    })
    expect(container.querySelector('[class*="branchVertical"]')).not.toBe(null)
  })

  it('does not render tree lines when withLines is false', () => {
    const { container } = renderTreeSelect({
      dropdownOpened: true,
      defaultExpandAll: true,
      withLines: false,
    })
    expect(container.querySelector('[class*="branchVertical"]')).toBe(null)
  })

  it('supports deep nesting', () => {
    render(() =>
      h(TreeSelect, {
        data: deepData,
        defaultExpandAll: true,
        dropdownOpened: true,
        'aria-label': 'test',
      }),
    )
    expect(option('Root')).toBeTruthy()
    expect(option('Branch')).toBeTruthy()
    expect(option('Leaf')).toBeTruthy()
  })

  describe('searchable single mode displays selection', () => {
    it('shows defaultValue label on mount', () => {
      renderTreeSelect({ searchable: true, defaultValue: 'milk' })
      expect(combobox().value).toBe('Milk')
    })

    it('shows controlled value label on mount', () => {
      renderTreeSelect({ searchable: true, modelValue: 'milk' })
      expect(combobox().value).toBe('Milk')
    })

    it('updates displayed label when controlled value changes', async () => {
      const { rerender } = renderTreeSelect({ searchable: true, modelValue: 'milk' })
      expect(combobox().value).toBe('Milk')

      await rerender(() =>
        h(TreeSelect, { ...defaultProps, searchable: true, modelValue: 'fruits' }),
      )
      expect(combobox().value).toBe('Fruits')
    })

    it('clears displayed label when controlled value becomes null', async () => {
      const { rerender } = renderTreeSelect({ searchable: true, modelValue: 'milk' })
      expect(combobox().value).toBe('Milk')

      await rerender(() => h(TreeSelect, { ...defaultProps, searchable: true, modelValue: null }))
      expect(combobox().value).toBe('')
    })
  })

  describe('expandOnClick expands parent nodes without selecting', () => {
    it('expands parent without selecting in single mode', async () => {
      renderTreeSelect({ expandOnClick: true, name: 'test' })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(hiddenInput('test').value).toBe('')
      expect(option('Apple')).toBeTruthy()
    })

    it('expands parent without selecting in multiple mode', async () => {
      renderTreeSelect({ mode: 'multiple', expandOnClick: true, name: 'test' })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(hiddenInput('test').value).toBe('')
      expect(option('Apple')).toBeTruthy()
    })

    it('selects leaf nodes normally in single mode with expandOnClick', async () => {
      renderTreeSelect({ expandOnClick: true, defaultExpandAll: true, name: 'test' })
      await userEvent.click(combobox())
      await userEvent.click(option('Apple'))
      expect(hiddenInput('test').value).toBe('apple')
    })
  })

  describe('maxValues in checkbox mode', () => {
    it('prevents exceeding maxValues when checking a leaf', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        maxValues: 1,
        defaultExpandAll: true,
        defaultValue: ['apple'],
        name: 'test',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Banana'))
      expect(hiddenInput('test').value).toBe('apple')
    })

    it('prevents exceeding maxValues when checking a parent that would cascade', async () => {
      renderTreeSelect({ mode: 'checkbox', maxValues: 1, defaultExpandAll: true, name: 'test' })
      await userEvent.click(combobox())
      await userEvent.click(option('Fruits'))
      expect(hiddenInput('test').value).toBe('')
    })

    it('allows unchecking even when at maxValues', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        maxValues: 1,
        defaultExpandAll: true,
        defaultValue: ['apple'],
        name: 'test',
      })
      await userEvent.click(combobox())
      await userEvent.click(option('Apple'))
      expect(hiddenInput('test').value).toBe('')
    })

    it('preserves search query when checkbox click is rejected by maxValues', async () => {
      renderTreeSelect({
        mode: 'checkbox',
        maxValues: 1,
        searchable: true,
        defaultExpandAll: true,
        defaultValue: ['apple'],
        name: 'test',
      })
      const input = combobox()
      await userEvent.click(input)
      await userEvent.type(input, 'Ban')
      await userEvent.click(option('Banana'))
      expect(hiddenInput('test').value).toBe('apple')
      expect(input.value).toBe('Ban')
    })
  })

  describe('maxValues in multiple mode', () => {
    it('preserves search query when click is rejected by maxValues', async () => {
      renderTreeSelect({
        mode: 'multiple',
        maxValues: 1,
        searchable: true,
        defaultExpandAll: true,
        defaultValue: ['apple'],
        name: 'test',
      })
      const input = combobox()
      await userEvent.click(input)
      await userEvent.type(input, 'Ban')
      await userEvent.click(option('Banana'))
      expect(hiddenInput('test').value).toBe('apple')
      expect(input.value).toBe('Ban')
    })

    it('clears search after a successful selection', async () => {
      renderTreeSelect({ mode: 'multiple', searchable: true, defaultExpandAll: true, name: 'test' })
      const input = combobox()
      await userEvent.click(input)
      await userEvent.type(input, 'App')
      await userEvent.click(option('Apple'))
      expect(hiddenInput('test').value).toBe('apple')
      expect(input.value).toBe('')
    })
  })

  describe('external input changes (autofill)', () => {
    const getHiddenInput = () => hiddenInput('test')

    it('does not display phantom text in single mode', async () => {
      renderTreeSelect({ searchable: true, name: 'test', defaultValue: 'apple', data: treeData })

      await externalInputFill(combobox(), 'Broccoli')
      expect(combobox().value).toBe('Apple')
      expect(getHiddenInput().value).toBe('apple')
    })

    it('does not display phantom text in multiple mode', async () => {
      renderTreeSelect({ searchable: true, mode: 'multiple', name: 'test', data: treeData })

      await externalInputFill(combobox(), 'Broccoli')
      expect(combobox().value).toBe('')
      expect(getHiddenInput().value).toBe('')
    })

    it('does not open the dropdown', async () => {
      renderTreeSelect({ searchable: true, name: 'test', data: treeData })
      await externalInputFill(combobox(), 'Broccoli')
      expect(queryAllByRole('option')).toHaveLength(0)
    })

    it('does not interfere with typing', async () => {
      renderTreeSelect({ searchable: true, name: 'test', data: treeData })
      await userEvent.click(combobox())
      await userEvent.type(combobox(), 'Broc')
      expect(combobox().value).toBe('Broc')
      expect(option('Broccoli')).toBeTruthy()
      expect(hasOption('Apple')).toBe(false)
    })
  })

  it('passes loaderProps to the Loader component in single and multiple modes', async () => {
    const { container, rerender } = render(() =>
      h(TreeSelect, { data: treeData, loading: true, loaderProps: { class: 'test-loader' } }),
    )
    expect(container.querySelector('.test-loader')).not.toBe(null)

    await rerender(() =>
      h(TreeSelect, {
        data: treeData,
        mode: 'multiple',
        loading: true,
        loaderProps: { class: 'test-loader' },
      }),
    )
    expect(container.querySelector('.test-loader')).not.toBe(null)
  })

  describe('Vue-specific behavior', () => {
    it('supports renderPill functions that return a single vnode', () => {
      const { container } = render(() =>
        h(TreeSelect, {
          mode: 'checkbox',
          data: [{ value: 'docs', label: 'Documents' }],
          defaultValue: ['docs'],
          renderPill: ({ node }: TreeSelectRenderPillPayload) =>
            h(Pill, null, () => node.label as string),
        }),
      )
      expect(container.textContent).toContain('Documents')
    })
  })

  describe('Vue-specific behavior (SSR)', () => {
    it('renders its default value during SSR', async () => {
      const html = await renderToHtml(() =>
        h(TreeSelect, {
          data: [{ value: 'node', label: 'Node' }],
          defaultValue: 'node',
          comboboxProps: { withinPortal: false },
        }),
      )
      expect(html).toContain('Node')
    })
  })

  it.each(['single', 'multiple', 'checkbox'] as const)(
    'links the %s input to the listbox when opened by default',
    async (mode) => {
      renderTreeSelect({ mode, defaultDropdownOpened: true })
      await nextTick()
      const listbox = getByRole('listbox')
      expect(listbox.id).toBeTruthy()
      expect(combobox().getAttribute('aria-expanded')).toBe('true')
      expect(combobox().getAttribute('aria-controls')).toBe(listbox.id)
    },
  )

  it('tracks the listbox when it is mounted on demand', async () => {
    renderTreeSelect({ comboboxProps: { keepMounted: false } })
    const input = combobox()
    expect(input.getAttribute('aria-expanded')).toBe('false')

    for (let i = 0; i < 2; i += 1) {
      await userEvent.click(input)
      expect(input.getAttribute('aria-expanded')).toBe('true')
      expect(input.getAttribute('aria-controls')).toBe(getByRole('listbox').id)

      await fireEvent.keyDown(input, { key: 'Escape' })
      expect(input.getAttribute('aria-expanded')).toBe('false')
      expect(input.hasAttribute('aria-controls')).toBe(false)
    }
  })

  it.each(['single', 'multiple', 'checkbox'] as const)(
    'renders options each time the dropdown is mounted on demand in server-rendered apps (%s)',
    async (mode) => {
      // Enables hydration: a vnode mounted twice would be hydrated instead of rendered.
      createSSRApp({ render: () => null })
      renderTreeSelect({ mode, comboboxProps: { keepMounted: false } })
      const input = combobox()

      for (let i = 0; i < 3; i += 1) {
        await userEvent.click(input)
        expect(queryAllByRole('option').map((option) => option.textContent)).toEqual([
          'Fruits',
          'Vegetables',
          'Milk',
        ])
        await fireEvent.keyDown(input, { key: 'Escape' })
        expect(queryAllByRole('option')).toHaveLength(0)
      }
    },
  )

  it.each([{ comboboxProps: { disabled: true } }, { readOnly: true }, { disabled: true }])(
    'does not announce an open listbox when the dropdown cannot be displayed: %j',
    async (props) => {
      renderTreeSelect({ ...props, dropdownOpened: true })
      await nextTick()
      const input = combobox()
      expect(input.getAttribute('aria-expanded')).toBe('false')
      expect(input.hasAttribute('aria-controls')).toBe(false)
    },
  )
})
