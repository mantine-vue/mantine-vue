import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import {
  externalInputFill,
  fireEvent,
  flush,
  getByLabelText,
  getByRole,
  getByText,
  inputDefaultProps,
  inputStylesApiSelectors,
  queryAllByLabelText,
  queryAllByRole,
  render as renderUi,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { DirectionProvider } from '../../core'
import { Cascader } from './index'
import type { CascaderOption } from './Cascader.types'

const data: CascaderOption[] = [
  {
    value: 'asia',
    label: 'Asia',
    children: [
      {
        value: 'jp',
        label: 'Japan',
        children: [
          { value: 'tokyo', label: 'Tokyo' },
          { value: 'osaka', label: 'Osaka' },
        ],
      },
      {
        value: 'kr',
        label: 'South Korea',
        children: [{ value: 'seoul', label: 'Seoul' }],
      },
    ],
  },
  {
    value: 'europe',
    label: 'Europe',
    children: [
      {
        value: 'fr',
        label: 'France',
        children: [
          { value: 'paris', label: 'Paris' },
          { value: 'lyon', label: 'Lyon' },
        ],
      },
      {
        value: 'de',
        label: 'Germany',
        disabled: true,
        children: [{ value: 'berlin', label: 'Berlin' }],
      },
    ],
  },
]

const defaultProps = {
  ...inputDefaultProps,
  data,
}

const frameworksData = [
  {
    value: 'frameworks',
    label: 'Frameworks',
    children: [
      {
        value: 'vue',
        label: 'Vue',
        children: [{ value: 'vue-3', label: 'Vue 3' }],
      },
      { value: 'react', label: 'React' },
    ],
  },
]

/** Renders the frameworks data with an open inline dropdown. */
function render(
  props: Record<string, unknown> = {},
  slots: Record<string, (...args: any[]) => any> = {},
) {
  return renderUi(() =>
    h(
      Cascader,
      {
        data: frameworksData,
        defaultDropdownOpened: true,
        comboboxProps: { withinPortal: false },
        ...props,
      },
      slots,
    ),
  ).wrapper
}

const option = (name: string | RegExp) => getByRole('option', { name })
const queryOption = (name: string | RegExp) => queryAllByRole('option', { name })[0] ?? null
const textbox = () => getByRole('textbox') as HTMLInputElement

function mockRect(
  element: Element,
  rect: { left: number; top: number; right: number; bottom: number },
) {
  element.getBoundingClientRect = () =>
    ({
      ...rect,
      x: rect.left,
      y: rect.top,
      width: rect.right - rect.left,
      height: rect.bottom - rect.top,
      toJSON: () => ({}),
    }) as DOMRect
}

function getColumns() {
  return Array.from(document.querySelectorAll<HTMLElement>('.mantine-Cascader-column'))
}

function getColumnsList() {
  return document.querySelector<HTMLElement>('.mantine-Cascader-columnsList')!
}

/** Dispatches a mouse event; Cascader options listen to `mouseenter` / `mouseleave`. */
function mouse(target: EventTarget, type: string, init: MouseEventInit = {}) {
  return fireEvent.dispatch(
    target as Element,
    new MouseEvent(type, {
      bubbles: type !== 'mouseenter' && type !== 'mouseleave',
      cancelable: true,
      ...init,
    }),
  )
}

function leaveOption(name: string, coords?: { clientX: number; clientY: number }) {
  return mouse(option(name), 'mouseleave', { ...coords, relatedTarget: getColumnsList() })
}

async function armSafeArea() {
  mockRect(option('Asia'), { left: 0, top: 0, right: 200, bottom: 30 })
  mockRect(getColumns()[1], { left: 200, top: 0, right: 400, bottom: 300 })
  await leaveOption('Asia', { clientX: 195, clientY: 15 })
}

async function keyboard(key: string, init: KeyboardEventInit = {}) {
  await userEvent.keyboard(document.activeElement!, key, init)
}

describe('@mantine-vue/core/Cascader', () => {
  tests.itSupportsSystemProps({
    component: Cascader,
    props: defaultProps,
    displayName: 'Cascader',
    stylesApiSelectors: [...inputStylesApiSelectors],
  })

  tests.itSupportsInputProps({
    component: Cascader,
    props: defaultProps,
    selector: 'input',
  })

  tests.itSupportsSharedInputDefaults({
    component: Cascader,
    props: defaultProps,
    componentName: 'Cascader',
  })

  it('opens/closes dropdown on input click', async () => {
    renderUi(() => h(Cascader, defaultProps))
    expect(queryOption('Asia')).toBe(null)
    await userEvent.click(textbox())
    expect(option('Asia')).toBeTruthy()
    await userEvent.click(textbox())
    expect(queryOption('Asia')).toBe(null)
  })

  it('controls dropdown state with dropdownOpened prop', async () => {
    const { rerender } = renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true }))
    expect(option('Asia')).toBeTruthy()
    await rerender(() => h(Cascader, { ...defaultProps, dropdownOpened: false }))
    expect(queryOption('Asia')).toBe(null)
  })

  it('reveals the next column when a parent option is clicked', async () => {
    renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true }))
    expect(queryOption('Japan')).toBe(null)
    await userEvent.click(option('Asia'))
    expect(option('Japan')).toBeTruthy()
    expect(option('South Korea')).toBeTruthy()
  })

  it('commits the path and calls onChange when a leaf is selected', async () => {
    const spy = vi.fn()
    renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true, onChange: spy }))
    await userEvent.click(option('Asia'))
    await userEvent.click(option('Japan'))
    await userEvent.click(option('Tokyo'))
    expect(spy).toHaveBeenCalledTimes(1)
    const [pathArg, optionsArg] = spy.mock.calls[0]
    expect(pathArg).toStrictEqual(['asia', 'jp', 'tokyo'])
    expect(optionsArg.map((item: CascaderOption) => item.value)).toStrictEqual([
      'asia',
      'jp',
      'tokyo',
    ])
  })

  it('does not call onChange for a parent option unless changeOnSelect is set', async () => {
    const spy = vi.fn()
    renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true, onChange: spy }))
    await userEvent.click(option('Asia'))
    expect(spy).not.toHaveBeenCalled()
  })

  it('commits intermediate paths when changeOnSelect is set', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, { ...defaultProps, changeOnSelect: true, dropdownOpened: true, onChange: spy }),
    )
    await userEvent.click(option('Asia'))
    expect(spy).toHaveBeenCalledWith(['asia'], expect.any(Array))
  })

  it('displays the selected path in the input using the separator', () => {
    renderUi(() => h(Cascader, { ...defaultProps, defaultValue: ['asia', 'jp', 'tokyo'] }))
    expect(textbox().value).toBe('Asia / Japan / Tokyo')
  })

  it('supports custom formatValue', () => {
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        defaultValue: ['asia', 'jp', 'tokyo'],
        formatValue: ({ options }: { options: CascaderOption[] }) =>
          options.map((item) => item.label).join(' > '),
      }),
    )
    expect(textbox().value).toBe('Asia > Japan > Tokyo')
  })

  it('does not expand or select disabled options', async () => {
    const spy = vi.fn()
    renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true, onChange: spy }))
    await userEvent.click(option('Europe'))
    await userEvent.click(option('Germany'))
    expect(queryOption('Berlin')).toBe(null)
    expect(spy).not.toHaveBeenCalled()
  })

  it('clears the value with the clear button', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        clearable: true,
        defaultValue: ['asia', 'jp', 'tokyo'],
        onChange: spy,
        clearButtonProps: { 'aria-label': 'Clear value' },
      }),
    )
    expect(textbox().value).toBe('Asia / Japan / Tokyo')
    await userEvent.click(getByLabelText('Clear value'))
    expect(spy).toHaveBeenCalledWith(null, [])
    expect(textbox().value).toBe('')
  })

  it('flattens paths into a searchable list and commits the picked path', async () => {
    const spy = vi.fn()
    renderUi(() => h(Cascader, { ...defaultProps, searchable: true, onChange: spy }))
    await userEvent.type(textbox(), 'Paris')
    await userEvent.click(option(/Paris/))
    expect(spy).toHaveBeenCalledWith(['europe', 'fr', 'paris'], expect.any(Array))
  })

  it('shows nothingFoundMessage when no search result matches', async () => {
    renderUi(() =>
      h(Cascader, { ...defaultProps, searchable: true, nothingFoundMessage: 'Nothing found' }),
    )
    await userEvent.type(textbox(), 'zzzzz')
    expect(getByText('Nothing found')).toBeTruthy()
  })

  it('collapses an expanded column with ArrowLeft', async () => {
    renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true }))
    await userEvent.click(option('Asia'))
    expect(option('Japan')).toBeTruthy()
    textbox().focus()
    await keyboard('ArrowLeft')
    expect(queryOption('Japan')).toBe(null)
  })

  it('limits the number of displayed columns with maxDisplayedLevels', async () => {
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        maxDisplayedLevels: 2,
        defaultValue: ['asia', 'jp', 'tokyo'],
        dropdownOpened: true,
      }),
    )
    expect(queryOption('Europe')).toBe(null)
    expect(option('Japan')).toBeTruthy()
    expect(option('Tokyo')).toBeTruthy()

    await userEvent.click(getByLabelText('Show previous levels'))
    expect(option('Europe')).toBeTruthy()
    expect(queryAllByLabelText('Show next levels')).toHaveLength(1)
  })

  it('supports custom overflow control labels', () => {
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        maxDisplayedLevels: 2,
        defaultValue: ['asia', 'jp', 'tokyo'],
        dropdownOpened: true,
        previousLevelsControlLabel: 'Niveaux précédents',
      }),
    )
    expect(queryAllByLabelText('Niveaux précédents')).toHaveLength(1)
  })

  it('does not open the dropdown when readOnly is set', async () => {
    const onDropdownOpen = vi.fn()
    renderUi(() =>
      h(Cascader, { ...defaultProps, searchable: true, readOnly: true, onDropdownOpen }),
    )
    await userEvent.click(textbox())
    expect(queryOption('Asia')).toBe(null)
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('opens the dropdown and highlights the first option on ArrowDown', async () => {
    renderUi(() => h(Cascader, defaultProps))
    textbox().focus()
    await keyboard('ArrowDown')
    expect(option('Asia').getAttribute('data-active')).toBe('true')
  })

  it('keeps the parent highlighted when collapsing back to the first column', async () => {
    renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true }))
    textbox().focus()

    await keyboard('ArrowDown')
    await keyboard('ArrowRight')
    expect(option('Japan').getAttribute('data-active')).toBe('true')

    await keyboard('ArrowLeft')
    expect(queryOption('Japan')).toBe(null)
    expect(option('Asia').getAttribute('data-active')).toBe('true')
  })

  it('mirrors ArrowLeft and ArrowRight in rtl direction', async () => {
    renderUi(() =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        h(Cascader, { ...defaultProps, dropdownOpened: true }),
      ),
    )
    textbox().focus()

    await keyboard('ArrowDown')
    await keyboard('ArrowLeft')
    expect(option('Japan').getAttribute('data-active')).toBe('true')

    await keyboard('ArrowRight')
    expect(queryOption('Japan')).toBe(null)
    expect(option('Asia').getAttribute('data-active')).toBe('true')
  })

  it('opens the dropdown with ArrowLeft in rtl direction', async () => {
    renderUi(() =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        h(Cascader, defaultProps),
      ),
    )
    textbox().focus()

    await keyboard('ArrowRight')
    expect(queryOption('Asia')).toBe(null)

    await keyboard('ArrowLeft')
    expect(option('Asia')).toBeTruthy()
  })

  it('keeps the dropdown open on select when closeOnSelect is false', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, { ...defaultProps, closeOnSelect: false, dropdownOpened: true, onChange: spy }),
    )
    await userEvent.click(option('Asia'))
    await userEvent.click(option('Japan'))
    await userEvent.click(option('Tokyo'))
    expect(spy).toHaveBeenCalledWith(['asia', 'jp', 'tokyo'], expect.any(Array))
    expect(option('Asia')).toBeTruthy()
  })

  it('renders a flat list of paths when withColumns is false', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, { ...defaultProps, withColumns: false, dropdownOpened: true, onChange: spy }),
    )
    await userEvent.click(option(/Tokyo/))
    expect(spy).toHaveBeenCalledWith(['asia', 'jp', 'tokyo'], expect.any(Array))
  })

  it('closes the dropdown on a changeOnSelect parent selection when closeOnSelect is set', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        changeOnSelect: true,
        closeOnSelect: true,
        defaultDropdownOpened: true,
        onChange: spy,
      }),
    )
    await userEvent.click(option('Asia'))
    expect(spy).toHaveBeenCalledWith(['asia'], expect.any(Array))
    expect(queryOption('Asia')).toBe(null)
  })

  it('deselects the current value with the keyboard when allowDeselect is set', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        defaultValue: ['asia', 'jp', 'tokyo'],
        dropdownOpened: true,
        onChange: spy,
      }),
    )
    textbox().focus()
    await keyboard('Enter')
    expect(spy).toHaveBeenCalledWith(null, [])
  })

  it('ignores keyboard navigation during IME composition', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        defaultValue: ['asia', 'jp', 'tokyo'],
        searchable: true,
        dropdownOpened: true,
        onChange: spy,
      }),
    )
    textbox().focus()
    await fireEvent.keyDown(textbox(), { key: 'Enter', isComposing: true })
    await fireEvent.keyDown(textbox(), { key: 'Enter', keyCode: 229 } as KeyboardEventInit)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not open the dropdown on Enter during IME composition', async () => {
    const onDropdownOpen = vi.fn()
    renderUi(() => h(Cascader, { ...defaultProps, onDropdownOpen }))
    await fireEvent.keyDown(textbox(), { key: 'Enter', isComposing: true })
    expect(onDropdownOpen).not.toHaveBeenCalled()
  })

  it('deselects the current value in flat list mode', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        withColumns: false,
        defaultValue: ['asia', 'jp', 'tokyo'],
        dropdownOpened: true,
        onChange: spy,
      }),
    )
    await userEvent.click(option(/Tokyo/))
    expect(spy).toHaveBeenCalledWith(null, [])
  })

  it('keeps the expanded column while the cursor travels toward it inside the safe area', async () => {
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        dropdownOpened: true,
        expandTrigger: 'hover',
        safeAreaPolygon: { requireIntent: false },
      }),
    )

    await mouse(option('Asia'), 'mouseenter')
    expect(option('Japan')).toBeTruthy()

    await armSafeArea()
    await mouse(option('Europe'), 'mouseenter')
    // (198, 100) sits just inside the safe area spanned by the mocked rects
    await mouse(document, 'mousemove', { clientX: 198, clientY: 100 })

    expect(option('Japan')).toBeTruthy()
    expect(queryOption('France')).toBe(null)
  })

  it('keeps the expanded column with the default safeAreaPolygon config', async () => {
    vi.useFakeTimers()

    try {
      renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true, expandTrigger: 'hover' }))

      await mouse(option('Asia'), 'mouseenter')
      expect(option('Japan')).toBeTruthy()

      await armSafeArea()
      await mouse(option('Europe'), 'mouseenter')
      await mouse(document, 'mousemove', { clientX: 198, clientY: 100 })

      expect(option('Japan')).toBeTruthy()
      expect(queryOption('France')).toBe(null)
    } finally {
      vi.useRealTimers()
    }
  })

  it('applies the suppressed option once the cursor leaves the safe area', async () => {
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        dropdownOpened: true,
        expandTrigger: 'hover',
        safeAreaPolygon: { requireIntent: false },
      }),
    )

    await mouse(option('Asia'), 'mouseenter')
    await armSafeArea()
    await mouse(option('Europe'), 'mouseenter')
    await mouse(document, 'mousemove', { clientX: 20, clientY: 250 })

    expect(option('France')).toBeTruthy()
    expect(queryOption('Japan')).toBe(null)
  })

  it('does not apply a suppressed option the cursor has already left', async () => {
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        dropdownOpened: true,
        expandTrigger: 'hover',
        safeAreaPolygon: { requireIntent: false },
      }),
    )

    await mouse(option('Asia'), 'mouseenter')
    await armSafeArea()
    await mouse(option('Europe'), 'mouseenter')
    await leaveOption('Europe')
    await mouse(document, 'mousemove', { clientX: 20, clientY: 250 })

    expect(option('Japan')).toBeTruthy()
    expect(queryOption('France')).toBe(null)
  })

  it('expands immediately when safeAreaPolygon is false', async () => {
    renderUi(() =>
      h(Cascader, {
        ...defaultProps,
        dropdownOpened: true,
        expandTrigger: 'hover',
        safeAreaPolygon: false,
      }),
    )

    await mouse(option('Asia'), 'mouseenter')
    await armSafeArea()
    await mouse(option('Europe'), 'mouseenter')

    expect(option('France')).toBeTruthy()
    expect(queryOption('Japan')).toBe(null)
  })

  it('does not arm the safe area when expandTrigger is click', async () => {
    renderUi(() => h(Cascader, { ...defaultProps, dropdownOpened: true }))

    await userEvent.click(option('Asia'))
    expect(option('Japan')).toBeTruthy()

    const addEventListenerSpy = vi.spyOn(document, 'addEventListener')
    try {
      await armSafeArea()
      expect(addEventListenerSpy).not.toHaveBeenCalledWith('mousemove', expect.anything())
    } finally {
      addEventListenerSpy.mockRestore()
    }
  })

  describe('external input changes (autofill)', () => {
    it('does not display phantom text', async () => {
      renderUi(() =>
        h(Cascader, { ...defaultProps, searchable: true, defaultValue: ['asia', 'jp', 'tokyo'] }),
      )
      await externalInputFill(textbox(), 'Paris')
      expect(textbox().value).toBe('Asia / Japan / Tokyo')
    })

    it('does not open the dropdown', async () => {
      renderUi(() => h(Cascader, { ...defaultProps, searchable: true }))
      await externalInputFill(textbox(), 'Paris')
      expect(queryAllByRole('option')).toHaveLength(0)
    })

    it('does not interfere with typing', async () => {
      renderUi(() => h(Cascader, { ...defaultProps, searchable: true }))
      await userEvent.type(textbox(), 'Paris')
      expect(textbox().value).toBe('Paris')
      expect(option('Europe / France / Paris')).toBeTruthy()
    })
  })

  it('renders Mantine chevrons and keeps ancestor and selected states separate', async () => {
    const wrapper = render()
    await nextTick()

    const rootOption = wrapper.get('[role="option"]')
    expect(rootOption.find('svg').exists()).toBe(true)
    expect(rootOption.text()).toBe('Frameworks')

    await rootOption.trigger('click')
    await nextTick()

    const options = wrapper.findAll('[role="option"]')
    expect(options).toHaveLength(3)
    expect(options[0].attributes('data-in-path')).toBe('true')
    expect(options[0].attributes('data-active')).toBeUndefined()
    expect(options[2].attributes('data-selected')).toBeUndefined()

    await options[2].trigger('click')
    await nextTick()

    expect(wrapper.get('[role="option"][data-selected="true"]').text()).toBe('React')
  })

  it('uses the active state only for keyboard navigation', async () => {
    const wrapper = render()
    await nextTick()

    await wrapper.get('input:not([type="hidden"])').trigger('keydown', { key: 'ArrowDown' })
    await nextTick()

    expect(wrapper.get('[role="option"][data-active="true"]').text()).toBe('Frameworks')
  })

  it('selects parent options and keeps their child columns open with changeOnSelect', async () => {
    const changes: Array<string[] | null> = []
    const wrapper = render({
      changeOnSelect: true,
      onChange: (value: string[] | null) => changes.push(value),
    })
    await nextTick()

    await wrapper.get('[role="option"]').trigger('click')
    await nextTick()

    expect(changes).toEqual([['frameworks']])
    expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual([
      'Frameworks',
      'Vue',
      'React',
    ])

    await wrapper.findAll('[role="option"]')[1].trigger('click')
    await nextTick()

    expect(changes).toEqual([['frameworks'], ['frameworks', 'vue']])
    expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual([
      'Frameworks',
      'Vue',
      'React',
      'Vue 3',
    ])
  })

  it('serializes the selected path and forwards hidden input form state', async () => {
    const wrapper = render({
      defaultValue: ['frameworks', 'react'],
      name: 'technology',
      form: 'settings',
      disabled: true,
    })
    await nextTick()

    const input = wrapper.get('input[type="hidden"]')
    expect(input.attributes('name')).toBe('technology')
    expect(input.attributes('form')).toBe('settings')
    expect(input.attributes('disabled')).toBeDefined()
    expect(input.element.value).toBe('frameworks,react')
  })

  it('supports named slots for renderable content', async () => {
    const wrapper = render(
      { withColumns: false },
      {
        label: () => 'Technology slot',
        separator: () => h('strong', { class: 'separator-slot' }, '→'),
      },
    )
    await nextTick()

    expect(wrapper.text()).toContain('Technology slot')
    expect(wrapper.findAll('.separator-slot')).toHaveLength(3)

    const searchable = render(
      { searchable: true, searchValue: 'vue' },
      {
        renderSearchOption: ({ query }: any) =>
          h('span', { class: 'search-option-slot' }, `Search: ${query}`),
      },
    )
    await nextTick()

    expect(searchable.get('.search-option-slot').text()).toBe('Search: vue')

    const emptyColumns = render(
      { data: [] },
      {
        nothingFoundMessage: () => h('span', { class: 'nothing-found-slot' }, 'No paths'),
      },
    )
    await nextTick()

    expect(emptyColumns.get('.nothing-found-slot').text()).toBe('No paths')
  })

  it('keeps render props as the precedence-compatible API', async () => {
    const wrapper = render(
      {
        renderOption: (option: any) => `Prop: ${option.label}`,
      },
      {
        renderOption: ({ option }: any) => `Slot: ${option.label}`,
      },
    )
    await nextTick()

    expect(wrapper.get('[role="option"]').text()).toContain('Prop: Frameworks')
    expect(wrapper.get('[role="option"]').text()).not.toContain('Slot:')
  })

  it('keeps the active branch while the pointer crosses its safe area', async () => {
    const wrapper = render({ expandTrigger: 'hover', safeAreaPolygon: { requireIntent: false } })
    await nextTick()
    const root = wrapper.get('[role="option"]')
    await root.trigger('mouseenter')
    await nextTick()
    const vueOption = wrapper.findAll('[role="option"]')[1]
    await vueOption.trigger('mouseenter')
    await nextTick()
    const options = wrapper.findAll('[role="option"]')
    const childColumn = options[3].element.closest('[role="listbox"]')!.parentElement!
    Object.defineProperty(vueOption.element, 'getBoundingClientRect', {
      value: () => ({ left: 0, right: 200, top: 0, bottom: 30, width: 200, height: 30 }),
    })
    Object.defineProperty(childColumn, 'getBoundingClientRect', {
      value: () => ({ left: 200, right: 400, top: 0, bottom: 300, width: 200, height: 300 }),
    })
    await vueOption.trigger('mouseleave', { clientX: 195, clientY: 15 })
    await options[2].trigger('mouseenter')
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 198, clientY: 100 }))
    await nextTick()

    expect(wrapper.text()).toContain('Vue 3')
  })

  it('keeps content width when selecting consecutive leaves in searchable columns mode', async () => {
    // The target width is measured when the dropdown opens, before the target can be queried.
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 400, 30))
    renderUi(() =>
      h(Cascader, {
        data: [
          { value: 'a', label: 'Apple' },
          { value: 'b', label: 'Banana' },
        ],
        searchable: true,
        dropdownOpened: true,
        w: 400,
      }),
    )
    await flush()
    const input = textbox()
    const dropdown = document.querySelector<HTMLElement>('.mantine-Cascader-dropdown')!

    await userEvent.click(option('Apple'))
    await userEvent.click(option('Banana'))
    await flush()
    expect(input.value).toBe('Banana')
    expect(dropdown.style.width).toBe('max-content')

    await userEvent.clear(input)
    await userEvent.type(input, 'App')
    await flush()
    expect(dropdown.style.width).toBe('400px')

    await userEvent.click(option('Apple'))
    await flush()
    expect(input.value).toBe('Apple')
    expect(dropdown.style.width).toBe('max-content')
    rect.mockRestore()
  })
})
