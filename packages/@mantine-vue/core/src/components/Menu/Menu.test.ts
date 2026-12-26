import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import {
  fireEvent,
  getByLabelText,
  getByRole,
  getByText,
  queryAllByRole,
  queryAllByText,
  render,
  tests,
  userEvent,
  waitFor,
} from '@mantine-vue-tests/core'
import { DirectionProvider } from '../../core'
import { Menu } from './Menu'

const TestContainer = (props: Record<string, any> = {}) =>
  h(
    Menu,
    {
      transitionProps: { duration: 0 },
      withinPortal: false,
      closeDelay: 0,
      openDelay: 0,
      ...props,
    },
    {
      default: () => [
        h(Menu.Target, null, () => h('button', { type: 'button' }, 'test-target')),
        h(Menu.Dropdown, null, () => [
          h(Menu.Item, null, () => 'test-item-1'),
          h(Menu.Item, { closeMenuOnClick: false }, () => 'test-item-2'),
          h(Menu.Item, { closeMenuOnClick: true }, () => 'test-item-3'),
        ]),
      ],
    },
  )

/** A default-opened menu with the given dropdown content. */
const OpenedMenu = (dropdown: () => any, props: Record<string, any> = {}) =>
  h(
    Menu,
    { transitionProps: { duration: 0 }, withinPortal: false, defaultOpened: true, ...props },
    {
      default: () => [
        h(Menu.Target, null, () => h('button', { type: 'button' }, 'test-target')),
        h(Menu.Dropdown, null, dropdown),
      ],
    },
  )

const expectClosed = () => expect(queryAllByRole('menu')).toHaveLength(0)
const expectOpened = () => expect(getByRole('menu')).toBeTruthy()
const getControl = () => getByRole('button', { name: 'test-target' })
const itemButton = (text: string) => getByText(text).closest('button')!

/** Waits for an element with the given text. */
async function findByText(text: string) {
  await waitFor(() => expect(queryAllByText(text).length).toBeGreaterThan(0))
  return getByText(text)
}

/** Presses a key on the focused element. */
const press = (key: string, init: KeyboardEventInit = {}) =>
  userEvent.keyboard(document.activeElement ?? document.body, key, init)

/** Waits for the menu to settle: focus management runs in timeouts and promise callbacks. */
async function settle(ms = 10) {
  await new Promise((resolve) => setTimeout(resolve, ms))
  await flushPromises()
  await nextTick()
}

/** Fires a `contextmenu` event. */
async function contextMenu(element: Element, init: MouseEventInit = {}) {
  const event = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    button: 2,
    ...init,
  })
  await fireEvent.dispatch(element, event)
  return event
}

/** Fires a touch event with one touch point; returns it so `defaultPrevented` can be read. */
async function touch(
  element: Element,
  type: 'touchstart' | 'touchmove' | 'touchend',
  point: { clientX: number; clientY: number },
) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const touches = type === 'touchend' ? [] : [point]
  Object.defineProperty(event, 'touches', { value: touches })
  Object.defineProperty(event, 'changedTouches', { value: [point] })
  await fireEvent.dispatch(element, event)
  return event
}

/** Renders a menu with a `.target` button and the given dropdown. */
function renderMenu(
  props: Record<string, any> = {},
  dropdown: () => any[] = () => [
    h(Menu.Item, null, () => 'First'),
    h(Menu.Item, null, () => 'Second'),
  ],
) {
  return render(() =>
    h(
      Menu,
      { withinPortal: false, ...props },
      {
        default: () => [
          h(Menu.Target, null, () => h('button', { class: 'target' }, 'Target')),
          h(Menu.Dropdown, null, dropdown),
        ],
      },
    ),
  ).wrapper
}

afterEach(() => {
  vi.useRealTimers()
})

describe('@mantine-vue/core/Menu', () => {
  tests.itHasExtend({ component: Menu })
  tests.itHasClasses({ component: Menu })
  tests.itRendersChildren({ component: Menu, props: {} })

  it('calls onOpen and onClose functions when dropdown state changes', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    render(() => TestContainer({ onOpen, onClose }))

    await userEvent.click(getControl())
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(0)

    await userEvent.click(getControl())
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('supports controlled state', async () => {
    const spy = vi.fn()
    render(() => TestContainer({ opened: true, 'onUpdate:opened': spy }))
    await userEvent.click(getControl())

    expect(spy).toHaveBeenCalledWith(false)
    expectOpened()
  })

  it('toggles menu when target is clicked when trigger="click"', async () => {
    render(() => TestContainer())
    expectClosed()
    await userEvent.click(getControl())
    expectOpened()
    await userEvent.click(getControl())
    expectClosed()
  })

  it('toggles menu when target is hovered when trigger="hover"', async () => {
    render(() => TestContainer({ trigger: 'hover' }))
    expectClosed()
    await fireEvent.mouseEnter(getControl())
    await settle()
    expectOpened()
    await fireEvent.mouseLeave(getControl())
    await settle()
    expectClosed()
  })

  it('toggles menu when target is hovered when trigger="click-hover"', async () => {
    render(() => TestContainer({ trigger: 'click-hover' }))
    expectClosed()
    await fireEvent.mouseEnter(getControl())
    await settle()
    expectOpened()
    await fireEvent.mouseLeave(getControl())
    await settle()
    expectClosed()
  })

  it('menu always stays open when target is clicked when trigger="click-hover"', async () => {
    render(() => TestContainer({ trigger: 'click-hover' }))
    expectClosed()
    await userEvent.click(getControl())
    expectOpened()
    await userEvent.click(getControl())
    expectOpened()
    await fireEvent.mouseEnter(getControl())
    await settle()
    expectOpened()
    await fireEvent.mouseLeave(getControl())
    await settle()
    expectOpened()
  })

  it('supports defaultOpened prop', () => {
    render(() => TestContainer({ defaultOpened: true }))
    expectOpened()
  })

  it('closes menu on click outside', async () => {
    render(() => TestContainer({ defaultOpened: true }))
    await userEvent.click(document.body)
    expectClosed()
  })

  it('does not close menu on click outside if closeOnClickOutside={false}', async () => {
    render(() => TestContainer({ defaultOpened: true, closeOnClickOutside: false }))
    await userEvent.click(document.body)
    expectOpened()
  })

  it('closes menu when outside element stops propagation and clickOutsideCapture is set', async () => {
    const outside = () =>
      h(
        'button',
        { type: 'button', onMousedown: (event: Event) => event.stopPropagation() },
        'outside',
      )
    const { rerender } = render(() => h('div', [TestContainer({ defaultOpened: true }), outside()]))
    await userEvent.click(getByRole('button', { name: 'outside' }))
    expectOpened()

    await rerender(() =>
      h('div', [TestContainer({ defaultOpened: true, clickOutsideCapture: true }), outside()]),
    )
    await userEvent.click(getByRole('button', { name: 'outside' }))
    expectClosed()
  })

  it('closes menu when item is clicked', async () => {
    render(() => TestContainer({ defaultOpened: true }))
    await userEvent.click(getByText('test-item-1'))
    expectClosed()
  })

  it('does not close menu when item is clicked and closeOnItemClick={false}', async () => {
    render(() => TestContainer({ defaultOpened: true, closeOnItemClick: false }))
    await userEvent.click(getByText('test-item-1'))
    expectOpened()
  })

  it('closes menu when item is clicked and closeOnItemClick={false} but item has closeMenuOnClick={true} prop', async () => {
    render(() => TestContainer({ defaultOpened: true, closeOnItemClick: false }))
    await userEvent.click(getByText('test-item-3'))
    expectClosed()
  })

  it('does not close menu when item with closeMenuOnClick={false} prop is clicked', async () => {
    render(() => TestContainer({ defaultOpened: true, closeOnItemClick: true }))
    await userEvent.click(getByText('test-item-2'))
    expectOpened()
  })

  it('sets dropdown z-index based on zIndex prop', () => {
    render(() => TestContainer({ defaultOpened: true, zIndex: 452 }))
    expect(getByRole('menu').style.zIndex).toBe('452')
  })

  it('renders the arrow as a presentational element (issue #8971)', () => {
    render(() => TestContainer({ defaultOpened: true, withArrow: true }))
    const arrow = getByRole('menu').querySelector('.mantine-Menu-arrow')
    expect(arrow!.getAttribute('role')).toBe('presentation')
  })

  it('correctly handles withArrow={false}', () => {
    render(() => TestContainer({ defaultOpened: true, withArrow: false }))
    expect(document.querySelectorAll('.mantine-Menu-arrow')).toHaveLength(0)
  })

  it('focuses the dropdown until the first item is focused with ArrowDown (issue #9623)', async () => {
    render(() => TestContainer())
    await userEvent.click(getControl())
    await waitFor(() => expect(document.activeElement).toBe(getByRole('menu')))

    await press('ArrowDown')
    expect(document.activeElement).toBe(itemButton('test-item-1'))
  })

  it('focuses the first item with ArrowUp when no item is focused', async () => {
    render(() => TestContainer())
    await userEvent.click(getControl())
    await waitFor(() => expect(document.activeElement).toBe(getByRole('menu')))
    await press('ArrowUp')
    expect(document.activeElement).toBe(itemButton('test-item-1'))
  })

  it('focuses the first item when withInitialFocusPlaceholder is false', async () => {
    render(() => TestContainer({ defaultOpened: true, withInitialFocusPlaceholder: false }))
    await waitFor(() => expect(document.activeElement).toBe(itemButton('test-item-1')))
  })

  it('lets arrow keys return to a data-disabled item and skips items with the disabled prop', async () => {
    render(() =>
      OpenedMenu(
        () => [
          h(Menu.Item, { 'data-disabled': true }, () => 'First'),
          h(Menu.Item, { disabled: true }, () => 'Unavailable'),
          h(
            Menu.Item,
            { component: 'a', href: '#unavailable', disabled: true } as any,
            () => 'Unavailable link',
          ),
          h(Menu.Item, { component: 'a', href: '#second' } as any, () => 'Second'),
        ],
        { trapFocus: false },
      ),
    )
    const first = getByRole('menuitem', { name: 'First' })
    const second = getByRole('menuitem', { name: 'Second' })
    await fireEvent.keyDown(getByRole('menu'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(first)
    await press('ArrowDown')
    expect(document.activeElement).toBe(second)
    await press('ArrowUp')
    expect(document.activeElement).toBe(first)
  })

  it('keeps data-disabled items focusable without activating them from the keyboard', async () => {
    const onClick = vi.fn()
    const onRadioChange = vi.fn()
    render(() =>
      OpenedMenu(
        () => [
          h(Menu.Item, { 'data-disabled': true, onClick }, () => 'Edit'),
          h(Menu.CheckboxItem, { 'data-disabled': true }, () => 'Show grid'),
          h(Menu.RadioGroup, { onChange: onRadioChange } as any, () =>
            h(Menu.RadioItem, { value: 'a', 'data-disabled': true }, () => 'Ascending'),
          ),
          h(Menu.Sub, null, () => [
            h(Menu.Sub.Target, null, () =>
              h(Menu.Sub.Item, { 'data-disabled': true }, () => 'More'),
            ),
            h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Child')),
          ]),
          h(Menu.Item, null, () => 'Last'),
        ],
        { loop: false, trapFocus: false },
      ),
    )

    getByRole('menuitem', { name: 'Edit' }).focus()
    for (const key of ['Enter', ' ']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      document.activeElement!.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
    expect(onClick).not.toHaveBeenCalled()

    await press('ArrowDown')
    const checkboxItem = getByRole('menuitemcheckbox')
    expect(document.activeElement).toBe(checkboxItem)
    await userEvent.click(checkboxItem)
    expect(checkboxItem.getAttribute('aria-checked')).toBe('false')

    await press('ArrowDown')
    expect(document.activeElement).toBe(getByRole('menuitemradio'))
    await userEvent.click(getByRole('menuitemradio'))
    expect(onRadioChange).not.toHaveBeenCalled()

    await press('ArrowDown')
    await press('ArrowRight')
    await settle(30)
    expect(document.activeElement).toBe(getByRole('menuitem', { name: 'More' }))
    expect(queryAllByText('Child')).toHaveLength(0)
    await press('ArrowDown')
    expect(document.activeElement).toBe(getByRole('menuitem', { name: 'Last' }))
  })

  it('exposes related components as static properties', async () => {
    const { MenuItem, MenuDropdown, MenuTarget, MenuLabel, MenuDivider } = await import('./Menu')
    expect(Menu.Item).toBe(MenuItem)
    expect(Menu.Dropdown).toBe(MenuDropdown)
    expect(Menu.Target).toBe(MenuTarget)
    expect(Menu.Label).toBe(MenuLabel)
    expect(Menu.Divider).toBe(MenuDivider)
  })

  it('has correct displayName', () => {
    expect(Menu.name).toBe('Menu')
  })

  describe('Menu.Search', () => {
    const items = ['Apple', 'Banana', 'Cherry', 'Date']

    function SearchMenu({
      onItemClick,
      itemsList = items,
    }: {
      onItemClick?: (value: string) => void
      itemsList?: string[]
    } = {}) {
      const query = ref('')

      return () =>
        OpenedMenu(() => [
          h(Menu.Search, {
            'aria-label': 'search',
            modelValue: query.value,
            'onUpdate:modelValue': (value: string) => (query.value = value),
          }),
          ...itemsList
            .filter((item) => item.toLowerCase().includes(query.value.toLowerCase()))
            .map((item) =>
              h(Menu.Item, { key: item, onClick: () => onItemClick?.(item) }, () => item),
            ),
        ])
    }

    it('focuses search input when menu opens', async () => {
      render(SearchMenu())
      await settle()
      expect(document.activeElement).toBe(getByLabelText('search'))
    })

    it('filters items via user-controlled state', async () => {
      render(SearchMenu())
      await userEvent.type(getByLabelText('search'), 'an')
      expect(getByText('Banana')).toBeTruthy()
      expect(queryAllByText('Apple')).toHaveLength(0)
      expect(queryAllByText('Cherry')).toHaveLength(0)
    })

    it('moves data-menu-active highlight with ArrowDown/ArrowUp', async () => {
      render(SearchMenu())
      getByLabelText('search').focus()

      await press('ArrowDown')
      expect(itemButton('Apple').hasAttribute('data-menu-active')).toBe(true)

      await press('ArrowDown')
      expect(itemButton('Banana').hasAttribute('data-menu-active')).toBe(true)
      expect(itemButton('Apple').hasAttribute('data-menu-active')).toBe(false)

      await press('ArrowUp')
      expect(itemButton('Apple').hasAttribute('data-menu-active')).toBe(true)
    })

    it('loops with ArrowDown from last to first item', async () => {
      render(SearchMenu())
      getByLabelText('search').focus()

      await press('End')
      expect(itemButton('Date').hasAttribute('data-menu-active')).toBe(true)

      await press('ArrowDown')
      expect(itemButton('Apple').hasAttribute('data-menu-active')).toBe(true)
    })

    it('Home/End jump to first/last item', async () => {
      render(SearchMenu())
      getByLabelText('search').focus()

      await press('End')
      expect(itemButton('Date').hasAttribute('data-menu-active')).toBe(true)

      await press('Home')
      expect(itemButton('Apple').hasAttribute('data-menu-active')).toBe(true)
    })

    it('Enter triggers click on active item and closes menu', async () => {
      const handleClick = vi.fn()
      render(SearchMenu({ onItemClick: handleClick }))
      getByLabelText('search').focus()

      await press('ArrowDown')
      await press('ArrowDown')
      await press('Enter')
      expect(handleClick).toHaveBeenCalledWith('Banana')
      expect(queryAllByRole('menu')).toHaveLength(0)
    })

    it('Enter does nothing when no item is active', async () => {
      const handleClick = vi.fn()
      render(SearchMenu({ onItemClick: handleClick }))
      getByLabelText('search').focus()

      await press('Enter')
      expect(handleClick).not.toHaveBeenCalled()
    })

    it('clears active highlight when query changes', async () => {
      render(SearchMenu())
      const search = getByLabelText('search')
      search.focus()

      await press('ArrowDown')
      expect(itemButton('Apple').hasAttribute('data-menu-active')).toBe(true)

      await userEvent.type(search, 'an')
      expect(document.querySelector('[data-menu-active]')).toBe(null)
    })

    it('Escape closes the menu', async () => {
      render(SearchMenu())
      getByLabelText('search').focus()

      await press('Escape')
      expect(queryAllByRole('menu')).toHaveLength(0)
    })

    function ClearOnCloseMenu({ clearSearchOnClose }: { clearSearchOnClose?: boolean } = {}) {
      const opened = ref(true)
      const query = ref('initial')

      return () =>
        h('div', [
          h('button', { type: 'button', onClick: () => (opened.value = !opened.value) }, 'toggle'),
          h('span', { 'data-testid': 'query' }, query.value),
          h(
            Menu,
            {
              opened: opened.value,
              'onUpdate:opened': (value: boolean) => (opened.value = value),
              transitionProps: { duration: 0, exitDuration: 0 },
              withinPortal: false,
            },
            {
              default: () => [
                h(Menu.Target, null, () => h('button', { type: 'button' }, 'test-target')),
                h(Menu.Dropdown, null, () => [
                  h(Menu.Search, {
                    'aria-label': 'search',
                    modelValue: query.value,
                    'onUpdate:modelValue': (value: string) => (query.value = value),
                    clearSearchOnClose,
                  }),
                  h(Menu.Item, null, () => 'Item'),
                ]),
              ],
            },
          ),
        ])
    }

    const queryText = () => document.querySelector('[data-testid="query"]')!.textContent

    it('clears search value after close transition by default', async () => {
      render(ClearOnCloseMenu())
      expect(queryText()).toBe('initial')

      await userEvent.click(getByText('toggle'))
      await settle(20)
      expect(queryText()).toBe('')
    })

    it('keeps search value on close when clearSearchOnClose={false}', async () => {
      render(ClearOnCloseMenu({ clearSearchOnClose: false }))
      expect(queryText()).toBe('initial')

      await userEvent.click(getByText('toggle'))
      await settle(20)
      expect(queryText()).toBe('initial')
    })
  })

  describe('Menu.CheckboxItem', () => {
    const CheckboxItemMenu = (props: Record<string, any> = {}) =>
      OpenedMenu(() => h(Menu.CheckboxItem, props, () => 'Show grid'))

    const checkbox = (name: string) => getByRole('menuitemcheckbox', { name })

    it('renders with role="menuitemcheckbox"', () => {
      render(() => CheckboxItemMenu())
      expect(checkbox('Show grid').getAttribute('aria-checked')).toBe('false')
    })

    it('sets aria-disabled when data-disabled is set', () => {
      render(() =>
        OpenedMenu(() => [
          h(Menu.CheckboxItem, { 'data-disabled': true }, () => 'Show grid'),
          h(Menu.CheckboxItem, null, () => 'Show rulers'),
        ]),
      )
      expect(checkbox('Show grid').getAttribute('aria-disabled')).toBe('true')
      expect(checkbox('Show rulers').hasAttribute('aria-disabled')).toBe(false)
    })

    it('keeps explicit aria-disabled prop', () => {
      render(() =>
        OpenedMenu(() => [
          h(Menu.CheckboxItem, { 'aria-disabled': true }, () => 'Show grid'),
          h(Menu.CheckboxItem, { 'aria-disabled': false }, () => 'Show rulers'),
        ]),
      )
      expect(checkbox('Show grid').getAttribute('aria-disabled')).toBe('true')
      expect(checkbox('Show rulers').getAttribute('aria-disabled')).toBe('false')
    })

    it('toggles checked state and reports it via onChange', async () => {
      const handleChange = vi.fn()
      render(() => CheckboxItemMenu({ onChange: handleChange }))
      await userEvent.click(checkbox('Show grid'))
      expect(handleChange).toHaveBeenLastCalledWith(true)
      expect(checkbox('Show grid').getAttribute('aria-checked')).toBe('true')
      await userEvent.click(checkbox('Show grid'))
      expect(handleChange).toHaveBeenLastCalledWith(false)
      expect(checkbox('Show grid').getAttribute('aria-checked')).toBe('false')
    })

    it('starts as checked when defaultChecked is set', () => {
      render(() => CheckboxItemMenu({ defaultChecked: true }))
      expect(checkbox('Show grid').getAttribute('aria-checked')).toBe('true')
    })

    it('does not close menu on click by default', async () => {
      render(() => CheckboxItemMenu())
      await userEvent.click(checkbox('Show grid'))
      expectOpened()
    })

    it('closes menu on click when closeMenuOnClick is set', async () => {
      render(() => CheckboxItemMenu({ closeMenuOnClick: true }))
      await userEvent.click(checkbox('Show grid'))
      expectClosed()
    })
  })

  describe('Menu.CheckboxGroup', () => {
    const CheckboxGroupMenu = (props: Record<string, any> = {}) =>
      OpenedMenu(() =>
        h(Menu.CheckboxGroup, props, () => [
          h(Menu.CheckboxItem, { value: 'name' }, () => 'Name'),
          h(Menu.CheckboxItem, { value: 'email' }, () => 'Email'),
          h(Menu.CheckboxItem, { value: 'role' }, () => 'Role'),
        ]),
      )

    const checked = (name: string) =>
      getByRole('menuitemcheckbox', { name }).getAttribute('aria-checked')

    it('marks items as checked when their value is in the group value', () => {
      render(() => CheckboxGroupMenu({ defaultValue: ['name', 'role'] }))
      expect(checked('Name')).toBe('true')
      expect(checked('Email')).toBe('false')
      expect(checked('Role')).toBe('true')
    })

    it('adds value when an unchecked item is clicked', async () => {
      const onChange = vi.fn()
      render(() => CheckboxGroupMenu({ defaultValue: ['name'], onChange }))
      await userEvent.click(getByRole('menuitemcheckbox', { name: 'Email' }))
      expect(onChange).toHaveBeenLastCalledWith(['name', 'email'])
      expect(checked('Email')).toBe('true')
    })

    it('removes value when a checked item is clicked', async () => {
      const onChange = vi.fn()
      render(() => CheckboxGroupMenu({ defaultValue: ['name', 'email'], onChange }))
      await userEvent.click(getByRole('menuitemcheckbox', { name: 'Name' }))
      expect(onChange).toHaveBeenLastCalledWith(['email'])
      expect(checked('Name')).toBe('false')
    })

    it('supports controlled mode', async () => {
      const onChange = vi.fn()
      const { rerender } = render(() => CheckboxGroupMenu({ modelValue: ['name'], onChange }))
      await userEvent.click(getByRole('menuitemcheckbox', { name: 'Email' }))
      expect(onChange).toHaveBeenLastCalledWith(['name', 'email'])
      expect(checked('Email')).toBe('false')

      await rerender(() => CheckboxGroupMenu({ modelValue: ['name', 'email'], onChange }))
      expect(checked('Email')).toBe('true')
    })

    it('does not close the menu on click by default', async () => {
      render(() => CheckboxGroupMenu({ defaultValue: [] }))
      await userEvent.click(getByRole('menuitemcheckbox', { name: 'Name' }))
      expectOpened()
    })

    it('item-level checked overrides group state', () => {
      render(() =>
        OpenedMenu(() =>
          h(Menu.CheckboxGroup, { defaultValue: [] }, () =>
            h(Menu.CheckboxItem, { value: 'name', checked: true }, () => 'Name'),
          ),
        ),
      )
      expect(checked('Name')).toBe('true')
    })

    it('item-level onChange overrides group onChange', async () => {
      const groupOnChange = vi.fn()
      const itemOnChange = vi.fn()
      render(() =>
        OpenedMenu(() =>
          h(Menu.CheckboxGroup, { defaultValue: [], onChange: groupOnChange }, () =>
            h(Menu.CheckboxItem, { value: 'name', onChange: itemOnChange }, () => 'Name'),
          ),
        ),
      )
      await userEvent.click(getByRole('menuitemcheckbox', { name: 'Name' }))
      expect(itemOnChange).toHaveBeenCalledWith(true)
      expect(groupOnChange).not.toHaveBeenCalled()
    })
  })

  describe('Menu.RadioGroup and Menu.RadioItem', () => {
    const RadioMenu = (props: Record<string, any> = {}) =>
      OpenedMenu(() =>
        h(Menu.RadioGroup, props, () => [
          h(Menu.RadioItem, { value: 'ascending' }, () => 'Ascending'),
          h(Menu.RadioItem, { value: 'descending' }, () => 'Descending'),
        ]),
      )

    const radio = (name: string) => getByRole('menuitemradio', { name })

    it('renders items with role="menuitemradio"', () => {
      render(() => RadioMenu())
      expect(radio('Ascending')).toBeTruthy()
      expect(radio('Descending')).toBeTruthy()
    })

    it('sets aria-disabled when data-disabled is set', () => {
      render(() =>
        OpenedMenu(() =>
          h(Menu.RadioGroup, null, () => [
            h(Menu.RadioItem, { value: 'ascending', 'data-disabled': true }, () => 'Ascending'),
            h(Menu.RadioItem, { value: 'descending' }, () => 'Descending'),
          ]),
        ),
      )
      expect(radio('Ascending').getAttribute('aria-disabled')).toBe('true')
      expect(radio('Descending').hasAttribute('aria-disabled')).toBe(false)
    })

    it('marks the matching item as checked from group context', () => {
      render(() => RadioMenu({ defaultValue: 'descending' }))
      expect(radio('Ascending').getAttribute('aria-checked')).toBe('false')
      expect(radio('Descending').getAttribute('aria-checked')).toBe('true')
    })

    it('updates selected value when an item is clicked', async () => {
      const handleChange = vi.fn()
      render(() => RadioMenu({ onChange: handleChange }))
      await userEvent.click(radio('Ascending'))
      expect(handleChange).toHaveBeenLastCalledWith('ascending')
      expect(radio('Ascending').getAttribute('aria-checked')).toBe('true')

      await userEvent.click(radio('Descending'))
      expect(handleChange).toHaveBeenLastCalledWith('descending')
      expect(radio('Ascending').getAttribute('aria-checked')).toBe('false')
    })

    it('does not close menu on click by default', async () => {
      render(() => RadioMenu())
      await userEvent.click(radio('Ascending'))
      expectOpened()
    })
  })

  describe('type-ahead navigation', () => {
    const TypeAheadMenu = ({ withSearch = false }: { withSearch?: boolean } = {}) =>
      OpenedMenu(() => [
        withSearch ? h(Menu.Search, { 'aria-label': 'search' }) : null,
        h(Menu.Item, null, () => 'Apple'),
        h(Menu.Item, null, () => 'Apricot'),
        h(Menu.Item, { disabled: true }, () => 'Avocado'),
        h(Menu.Item, null, () => 'Banana'),
        h(Menu.Item, null, () => 'Cherry'),
      ])

    const getDropdown = () => getByRole('menu')
    const hasFocus = (text: string) => document.activeElement === itemButton(text)

    it('focuses first matching item when a letter is pressed', async () => {
      render(() => TypeAheadMenu())
      getDropdown().focus()
      await fireEvent.keyDown(getDropdown(), { key: 'b' })
      expect(hasFocus('Banana')).toBe(true)
    })

    it('cycles to next match when the same letter is pressed again', async () => {
      render(() => TypeAheadMenu())
      getDropdown().focus()
      await fireEvent.keyDown(getDropdown(), { key: 'a' })
      expect(hasFocus('Apple')).toBe(true)
      await fireEvent.keyDown(itemButton('Apple'), { key: 'a' })
      expect(hasFocus('Apricot')).toBe(true)
    })

    it('matches multi-character prefix typed in quick succession', async () => {
      render(() => TypeAheadMenu())
      getDropdown().focus()
      await fireEvent.keyDown(getDropdown(), { key: 'a' })
      await fireEvent.keyDown(itemButton('Apple'), { key: 'p' })
      await fireEvent.keyDown(itemButton('Apple'), { key: 'r' })
      expect(hasFocus('Apricot')).toBe(true)
    })

    it('skips disabled items', async () => {
      render(() => TypeAheadMenu())
      getDropdown().focus()
      await fireEvent.keyDown(getDropdown(), { key: 'a' })
      expect(hasFocus('Apple')).toBe(true)
      await fireEvent.keyDown(itemButton('Apple'), { key: 'a' })
      expect(hasFocus('Apricot')).toBe(true)
      await fireEvent.keyDown(itemButton('Apricot'), { key: 'a' })
      expect(hasFocus('Apple')).toBe(true)
    })

    it('does not move focus when Menu.Search is rendered', async () => {
      render(() => TypeAheadMenu({ withSearch: true }))
      const search = getByLabelText('search')
      search.focus()
      await fireEvent.keyDown(search, { key: 'b' })
      expect(hasFocus('Banana')).toBe(false)
    })

    it('ignores modifier-key combinations', async () => {
      render(() => TypeAheadMenu())
      const initialActive = document.activeElement
      await fireEvent.keyDown(getDropdown(), { key: 'b', ctrlKey: true })
      expect(document.activeElement).toBe(initialActive)
      await fireEvent.keyDown(getDropdown(), { key: 'b', metaKey: true })
      expect(document.activeElement).toBe(initialActive)
    })

    it('resets the buffer after the timeout so a new letter starts fresh', async () => {
      render(() => TypeAheadMenu())
      // The dropdown moves the focus in timers when it opens: let those run first.
      await settle()
      vi.useFakeTimers()
      getDropdown().focus()
      await fireEvent.keyDown(getDropdown(), { key: 'a' })
      expect(hasFocus('Apple')).toBe(true)
      vi.advanceTimersByTime(600)
      await fireEvent.keyDown(itemButton('Apple'), { key: 'c' })
      expect(hasFocus('Cherry')).toBe(true)
    })

    it('matches against the item label, ignoring leftSection text', async () => {
      render(() =>
        OpenedMenu(() => [
          h(Menu.Item, { leftSection: '1.' }, () => 'Apple'),
          h(Menu.Item, { leftSection: '2.' }, () => 'Banana'),
        ]),
      )

      getDropdown().focus()
      await fireEvent.keyDown(getDropdown(), { key: 'b' })
      expect(hasFocus('Banana')).toBe(true)
    })

    it('does not fire when keydown originates in a custom input inside the dropdown', async () => {
      render(() =>
        OpenedMenu(() => [
          h('input', { 'aria-label': 'custom-input' }),
          h(Menu.Item, null, () => 'Apple'),
          h(Menu.Item, null, () => 'Banana'),
        ]),
      )

      const input = getByLabelText('custom-input')
      input.focus()
      await fireEvent.keyDown(input, { key: 'b' })
      expect(hasFocus('Banana')).toBe(false)
      expect(document.activeElement).toBe(input)
    })

    it('resets the buffer when the menu is closed and reopened', async () => {
      const opened = ref(true)
      render(() =>
        h('div', [
          h('button', { type: 'button', onClick: () => (opened.value = !opened.value) }, 'toggle'),
          h(
            Menu,
            {
              opened: opened.value,
              transitionProps: { duration: 0 },
              withinPortal: false,
              keepMounted: true,
            },
            {
              default: () => [
                h(Menu.Target, null, () => h('button', { type: 'button' }, 'test-target')),
                h(Menu.Dropdown, null, () => [
                  h(Menu.Item, null, () => 'Apple'),
                  h(Menu.Item, null, () => 'Banana'),
                  h(Menu.Item, null, () => 'Cherry'),
                ]),
              ],
            },
          ),
        ]),
      )
      getDropdown().focus()
      await fireEvent.keyDown(getDropdown(), { key: 'a' })
      expect(hasFocus('Apple')).toBe(true)

      await fireEvent.click(getByText('toggle'))
      await fireEvent.click(getByText('toggle'))

      const reopened = getDropdown()
      reopened.focus()
      await fireEvent.keyDown(reopened, { key: 'c' })
      expect(hasFocus('Cherry')).toBe(true)
    })

    it('does not leak from submenu to parent dropdown', async () => {
      render(() =>
        OpenedMenu(() => [
          h(Menu.Item, null, () => 'Banana'),
          h(Menu.Sub, { transitionProps: { duration: 0 } }, () => [
            h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'More')),
            h(Menu.Sub.Dropdown, null, () => [
              h(Menu.Item, null, () => 'Cherry'),
              h(Menu.Item, null, () => 'Strawberry'),
            ]),
          ]),
        ]),
      )

      const subTarget = itemButton('More')
      subTarget.focus()
      await fireEvent.keyDown(subTarget, { key: 'ArrowRight' })

      const subItem = (await findByText('Cherry')).closest('button')!
      subItem.focus()
      await fireEvent.keyDown(subItem, { key: 'b' })
      expect(hasFocus('Banana')).toBe(false)
    })

    it('keeps the sub-dropdown inside the parent dropdown even if withinPortal is passed', async () => {
      render(
        () =>
          OpenedMenu(() => [
            h(Menu.Item, null, () => 'Banana'),
            // withinPortal is not part of the public Menu.Sub props: portaling the sub-dropdown
            // detaches it from the menu, which breaks hover tracking and outside clicks
            h(
              Menu.Sub,
              { transitionProps: { duration: 0 }, opened: true, withinPortal: true } as any,
              () => [
                h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'More')),
                h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Cherry')),
              ],
            ),
          ]),
        undefined,
        // portals are disabled in the test env, this assertion is meaningless without real ones
        { env: 'default' },
      )

      const parentDropdown = getByText('Banana').closest('[data-menu-dropdown]')!
      const subDropdown = (await findByText('Cherry')).closest('[data-menu-dropdown]')!

      expect(subDropdown).not.toBe(parentDropdown)
      expect(parentDropdown.contains(subDropdown)).toBe(true)
    })
  })

  describe('Menu.Sub controlled opened', () => {
    const SubMenuContainer = (subProps: Record<string, any> = {}) =>
      OpenedMenu(() => [
        h(Menu.Item, null, () => 'Banana'),
        h(Menu.Sub, { transitionProps: { duration: 0 }, ...subProps }, () => [
          h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'More')),
          h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Cherry')),
        ]),
      ])

    async function openSub() {
      const subTarget = itemButton('More')
      subTarget.focus()
      await fireEvent.keyDown(subTarget, { key: 'ArrowRight' })
      return subTarget
    }

    it('renders the sub-dropdown when opened={true} is controlled', async () => {
      render(() => SubMenuContainer({ opened: true }))
      expect(await findByText('Cherry')).toBeTruthy()
    })

    it('keeps the sub-dropdown closed when opened={false} is controlled', () => {
      render(() => SubMenuContainer({ opened: false }))
      expect(queryAllByText('Cherry')).toHaveLength(0)
    })

    it('calls onChange with true when the submenu is opened via keyboard', async () => {
      const onChange = vi.fn()
      render(() => SubMenuContainer({ 'onUpdate:opened': onChange }))

      await openSub()

      await findByText('Cherry')
      expect(onChange).toHaveBeenCalledWith(true)
    })

    it('calls onChange with false when the submenu is closed via keyboard', async () => {
      const onChange = vi.fn()
      render(() => SubMenuContainer({ 'onUpdate:opened': onChange }))

      await openSub()

      const childItem = (await findByText('Cherry')).closest('button')!
      childItem.focus()
      await fireEvent.keyDown(childItem, { key: 'ArrowLeft' })

      expect(onChange).toHaveBeenLastCalledWith(false)
    })

    it('returns focus to the submenu target when the submenu is closed via keyboard', async () => {
      render(() => SubMenuContainer())

      const subTarget = await openSub()

      const childItem = (await findByText('Cherry')).closest('button')!
      childItem.focus()
      await fireEvent.keyDown(childItem, { key: 'ArrowLeft' })

      await waitFor(() => expect(document.activeElement).toBe(subTarget))
    })

    it('calls onChange with false when the open submenu is dismissed with Escape', async () => {
      const onChange = vi.fn()
      render(() => SubMenuContainer({ 'onUpdate:opened': onChange }))

      await openSub()

      const subDropdown = (await findByText('Cherry')).closest('[role="menu"]')!
      await fireEvent.keyDown(subDropdown, { key: 'Escape' })

      expect(onChange).toHaveBeenLastCalledWith(false)
    })

    it('still opens an uncontrolled submenu via keyboard (no regression)', async () => {
      render(() => SubMenuContainer())

      await openSub()

      expect(await findByText('Cherry')).toBeTruthy()
    })

    it('does not call onChange after the submenu is unmounted while open', async () => {
      const onChange = vi.fn()
      const Container = ({ showFirst }: { showFirst: boolean }) =>
        OpenedMenu(() => [
          showFirst
            ? h(Menu.Sub, { transitionProps: { duration: 0 }, 'onUpdate:opened': onChange }, () => [
                h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'First')),
                h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'First child')),
              ])
            : null,
          h(Menu.Sub, { transitionProps: { duration: 0 } }, () => [
            h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'Second')),
            h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Second child')),
          ]),
        ])

      const { rerender } = render(() => Container({ showFirst: true }))

      const firstTarget = itemButton('First')
      firstTarget.focus()
      await fireEvent.keyDown(firstTarget, { key: 'ArrowRight' })
      await findByText('First child')

      onChange.mockClear()
      await rerender(() => Container({ showFirst: false }))

      const secondTarget = itemButton('Second')
      secondTarget.focus()
      await fireEvent.keyDown(secondTarget, { key: 'ArrowRight' })
      await findByText('Second child')

      expect(onChange).not.toHaveBeenCalled()
    })

    it('auto-closes a previously open sibling submenu when another opens', async () => {
      render(() =>
        OpenedMenu(() => [
          h(Menu.Sub, { transitionProps: { duration: 0 } }, () => [
            h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'First')),
            h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'First child')),
          ]),
          h(Menu.Sub, { transitionProps: { duration: 0 } }, () => [
            h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'Second')),
            h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Second child')),
          ]),
        ]),
      )

      const firstTarget = itemButton('First')
      firstTarget.focus()
      await fireEvent.keyDown(firstTarget, { key: 'ArrowRight' })
      await findByText('First child')

      const secondTarget = itemButton('Second')
      secondTarget.focus()
      await fireEvent.keyDown(secondTarget, { key: 'ArrowRight' })
      await findByText('Second child')

      await waitFor(() => expect(queryAllByText('First child')).toHaveLength(0))
    })
  })

  describe('Menu.Sub RTL keyboard navigation', () => {
    const RtlSubMenu = ({ withSearch = false }: { withSearch?: boolean } = {}) =>
      h(DirectionProvider, { initialDirection: 'rtl', detectDirection: false }, () =>
        OpenedMenu(() => [
          withSearch ? h(Menu.Search, { 'aria-label': 'search' }) : null,
          h(Menu.Sub, { transitionProps: { duration: 0 } }, () => [
            h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'More')),
            h(Menu.Sub.Dropdown, null, () => [
              h(Menu.Item, null, () => 'Cherry'),
              h(Menu.Sub, { transitionProps: { duration: 0 } }, () => [
                h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, null, () => 'Nested')),
                h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Nested child')),
              ]),
            ]),
          ]),
        ]),
      )

    const subTarget = () => itemButton('More')

    async function openSubMenu() {
      subTarget().focus()
      await fireEvent.keyDown(subTarget(), { key: 'ArrowLeft' })
      return (await findByText('Cherry')).closest('button')!
    }

    it('opens the submenu with ArrowLeft and ignores ArrowRight', async () => {
      render(() => RtlSubMenu())
      subTarget().focus()
      await fireEvent.keyDown(subTarget(), { key: 'ArrowRight' })
      await settle()
      expect(queryAllByText('Cherry')).toHaveLength(0)

      expect(await openSubMenu()).toBeTruthy()
    })

    it('closes the submenu with ArrowRight on an item and ignores ArrowLeft', async () => {
      render(() => RtlSubMenu())
      const cherry = await openSubMenu()
      cherry.focus()

      await fireEvent.keyDown(cherry, { key: 'ArrowLeft' })
      expect(getByText('Cherry')).toBeTruthy()

      await fireEvent.keyDown(cherry, { key: 'ArrowRight' })
      await waitFor(() => expect(queryAllByText('Cherry')).toHaveLength(0))
    })

    it('closes the submenu with ArrowRight on a nested submenu target', async () => {
      render(() => RtlSubMenu())
      await openSubMenu()
      const nested = itemButton('Nested')
      nested.focus()

      await fireEvent.keyDown(nested, { key: 'ArrowRight' })
      await waitFor(() => expect(queryAllByText('Cherry')).toHaveLength(0))
    })

    it('opens the submenu with Enter from Menu.Search', async () => {
      render(() => RtlSubMenu({ withSearch: true }))
      await userEvent.click(getByLabelText('search'))
      await press('ArrowDown')
      await press('Enter')

      expect(await findByText('Cherry')).toBeTruthy()
    })
  })

  describe('Menu.ContextMenu', () => {
    const ContextMenuContainer = ({ disabled }: { disabled?: boolean } = {}) =>
      h(
        Menu,
        { transitionProps: { duration: 0 }, withinPortal: false },
        {
          default: () => [
            h(Menu.ContextMenu, { disabled }, () =>
              h('div', { 'data-testid': 'context-area' }, 'Right-click me'),
            ),
            h(Menu.Dropdown, null, () => [
              h(Menu.Item, null, () => 'Copy'),
              h(Menu.Item, null, () => 'Paste'),
            ]),
          ],
        },
      )

    const area = () => document.querySelector<HTMLElement>('[data-testid="context-area"]')!

    it('opens the menu on contextmenu event', async () => {
      render(() => ContextMenuContainer())
      expectClosed()

      await contextMenu(area(), { clientX: 100, clientY: 200 })

      expectOpened()
    })

    it('prevents default browser context menu', async () => {
      render(() => ContextMenuContainer())
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      await fireEvent.dispatch(area(), event)
      expect(event.defaultPrevented).toBe(true)
    })

    it('does not open and does not prevent default when disabled', async () => {
      render(() => ContextMenuContainer({ disabled: true }))
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      await fireEvent.dispatch(area(), event)
      expect(event.defaultPrevented).toBe(false)
      expectClosed()
    })

    it('does not open and does not prevent default when the parent Menu is disabled', async () => {
      render(() =>
        h(
          Menu,
          { transitionProps: { duration: 0 }, withinPortal: false, disabled: true },
          {
            default: () => [
              h(Menu.ContextMenu, null, () =>
                h('div', { 'data-testid': 'context-area' }, 'Right-click me'),
              ),
              h(Menu.Dropdown, null, () => h(Menu.Item, null, () => 'Copy')),
            ],
          },
        ),
      )
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      await fireEvent.dispatch(area(), event)
      expect(event.defaultPrevented).toBe(false)
      expectClosed()
    })

    it('preserves custom onContextMenu handler on the wrapped child', async () => {
      const handler = vi.fn()
      render(() =>
        h(
          Menu,
          { transitionProps: { duration: 0 }, withinPortal: false },
          {
            default: () => [
              h(Menu.ContextMenu, null, () =>
                h(
                  'div',
                  { 'data-testid': 'context-area', onContextmenu: handler },
                  'Right-click me',
                ),
              ),
              h(Menu.Dropdown, null, () => h(Menu.Item, null, () => 'Copy')),
            ],
          },
        ),
      )

      await contextMenu(area(), { clientX: 10, clientY: 10 })
      expect(handler).toHaveBeenCalledTimes(1)
      expectOpened()
    })

    it('sets data-expanded on the wrapped child when menu is open', async () => {
      render(() => ContextMenuContainer())
      expect(area().hasAttribute('data-expanded')).toBe(false)

      await contextMenu(area(), { clientX: 10, clientY: 10 })

      expect(area().getAttribute('data-expanded')).toBe('true')
    })

    it('closes when an item is clicked', async () => {
      render(() => ContextMenuContainer())
      await contextMenu(area(), { clientX: 10, clientY: 10 })
      expectOpened()

      await userEvent.click(getByText('Copy'))
      expectClosed()
    })

    it('closes when the trigger is left-clicked while open', async () => {
      render(() => ContextMenuContainer())
      await contextMenu(area(), { clientX: 10, clientY: 10 })
      expectOpened()

      await userEvent.click(area())
      expectClosed()
    })

    it('does not close on the mousedown that precedes a right-click', async () => {
      render(() => ContextMenuContainer())

      await contextMenu(area(), { clientX: 10, clientY: 10 })
      expectOpened()

      await fireEvent.mouseDown(area(), { button: 2, clientX: 50, clientY: 50 })
      expectOpened()

      await contextMenu(area(), { clientX: 50, clientY: 50 })
      expectOpened()
    })

    it('reopens via contextmenu after closing when no mousedown precedes the event', async () => {
      render(() => ContextMenuContainer())

      await contextMenu(area(), { clientX: 10, clientY: 10 })
      expectOpened()

      await userEvent.click(getByText('Copy'))
      expectClosed()

      await contextMenu(area(), { clientX: 20, clientY: 20 })
      expectOpened()
    })

    it('disables text selection on the trigger only when enabled', async () => {
      const { rerender } = render(() => ContextMenuContainer())
      expect(area().style.userSelect).toBe('none')

      await rerender(() => ContextMenuContainer({ disabled: true }))
      expect(area().style.userSelect).not.toBe('none')
    })
  })

  describe('Menu.ContextMenu touch support', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    const TouchContainer = ({
      disabled,
      longPressDelay,
    }: { disabled?: boolean; longPressDelay?: number } = {}) =>
      h(
        Menu,
        { transitionProps: { duration: 0 }, withinPortal: false },
        {
          default: () => [
            h(Menu.ContextMenu, { disabled, longPressDelay }, () =>
              h('div', { 'data-testid': 'context-area' }, 'Long-press me'),
            ),
            h(Menu.Dropdown, null, () => [
              h(Menu.Item, null, () => 'Copy'),
              h(Menu.Item, null, () => 'Paste'),
            ]),
          ],
        },
      )

    const area = () => document.querySelector<HTMLElement>('[data-testid="context-area"]')!

    /** Advances the fake timers and lets Vue render the result. */
    async function advance(ms: number) {
      vi.advanceTimersByTime(ms)
      await flushPromises()
      await nextTick()
    }

    it('opens the menu on touch long-press', async () => {
      render(() => TouchContainer())

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      expectClosed()

      await advance(500)

      expectOpened()
    })

    it('does not open on a short tap', async () => {
      render(() => TouchContainer())

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(200)
      await touch(area(), 'touchend', { clientX: 30, clientY: 40 })
      await advance(500)

      expectClosed()
    })

    it('cancels the long-press when the finger moves beyond the threshold', async () => {
      render(() => TouchContainer())

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await touch(area(), 'touchmove', { clientX: 30, clientY: 120 })
      await advance(500)

      expectClosed()
    })

    it('prevents default on touchend after a long-press to suppress synthetic mouse events', async () => {
      render(() => TouchContainer())

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(500)
      expectOpened()

      const endEvent = await touch(area(), 'touchend', { clientX: 30, clientY: 40 })

      expect(endEvent.defaultPrevented).toBe(true)
    })

    it('does not open via touch when disabled', async () => {
      render(() => TouchContainer({ disabled: true }))

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(500)

      expectClosed()
    })

    it('respects a custom longPressDelay', async () => {
      render(() => TouchContainer({ longPressDelay: 1000 }))

      await touch(area(), 'touchstart', { clientX: 0, clientY: 0 })
      await advance(500)
      expectClosed()

      await advance(500)
      expectOpened()
    })

    it('keeps the menu open when a native contextmenu follows a touch long-press', async () => {
      render(() => TouchContainer())

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(500)
      expectOpened()

      await contextMenu(area(), { clientX: 30, clientY: 40 })
      expectOpened()
    })

    it('allows a mouse contextmenu to reopen after a completed touch long-press', async () => {
      render(() => TouchContainer())

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(500)
      await touch(area(), 'touchend', { clientX: 30, clientY: 40 })
      expectOpened()

      await fireEvent.click(getByText('Copy'))
      expectClosed()

      await contextMenu(area(), { clientX: 10, clientY: 10 })
      expectOpened()
    })

    it('does not prevent default on touchend when disabled', async () => {
      render(() => TouchContainer({ disabled: true }))

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(500)

      const endEvent = await touch(area(), 'touchend', { clientX: 30, clientY: 40 })

      expect(endEvent.defaultPrevented).toBe(false)
    })

    it('does not open if disabled becomes true during the press', async () => {
      const { rerender } = render(() => TouchContainer())

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(200)

      await rerender(() => TouchContainer({ disabled: true }))
      await advance(300)

      expectClosed()
    })

    it('does not open if the press started while disabled', async () => {
      const { rerender } = render(() => TouchContainer({ disabled: true }))

      await touch(area(), 'touchstart', { clientX: 30, clientY: 40 })
      await advance(200)

      await rerender(() => TouchContainer())
      await advance(300)

      expectClosed()
    })
  })

  describe('alignItemsLabels', () => {
    const MixedMenu = ({ alignItemsLabels }: { alignItemsLabels?: string } = {}) =>
      OpenedMenu(
        () => [h(Menu.Item, null, () => 'Plain'), h(Menu.CheckboxItem, null, () => 'Toggle')],
        { alignItemsLabels },
      )

    const indicatorClass = '.mantine-Menu-itemIndicator'
    const plain = () => getByRole('menuitem', { name: 'Plain' })
    const toggle = () => getByRole('menuitemcheckbox', { name: 'Toggle' })

    it('with-indicators (default) reserves slot only on checkbox/radio items', () => {
      render(() => MixedMenu())
      expect(plain().querySelector(indicatorClass)).toBe(null)
      expect(toggle().querySelector(indicatorClass)).not.toBe(null)
    })

    it('all reserves slot on every Menu.Item', () => {
      render(() => MixedMenu({ alignItemsLabels: 'all' }))
      expect(plain().querySelector(indicatorClass)).not.toBe(null)
      expect(toggle().querySelector(indicatorClass)).not.toBe(null)
    })

    it('none renders the slot only when the indicator is visible', () => {
      render(() => MixedMenu({ alignItemsLabels: 'none' }))
      expect(plain().querySelector(indicatorClass)).toBe(null)
      expect(toggle().querySelector(indicatorClass)).toBe(null)
    })
  })

  it('correctly calls callbacks when opening and closing the uncontrolled menu via target click', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    const onChange = vi.fn()

    render(() => TestContainer({ 'onUpdate:opened': onChange, onOpen, onClose }))
    expectClosed()

    await userEvent.click(getControl())
    expectOpened()

    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith(true)

    onOpen.mockReset()
    onClose.mockReset()
    onChange.mockReset()
    await userEvent.click(getControl())
    expectClosed()

    expect(onOpen).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it('correctly calls callbacks when opening and closing the controlled menu only via prop', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    const onChange = vi.fn()
    const callbacks = { 'onUpdate:opened': onChange, onOpen, onClose }

    const { rerender } = render(() => TestContainer({ ...callbacks, opened: false }))
    expectClosed()

    expect(onOpen).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()

    await rerender(() => TestContainer({ ...callbacks, opened: true }))
    expectOpened()

    expect(onOpen).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()

    await rerender(() => TestContainer({ ...callbacks, opened: false }))

    expect(onOpen).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('correctly calls callbacks when opening and closing the controlled menu via target click', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    const onChange = vi.fn()
    const callbacks = { 'onUpdate:opened': onChange, onOpen, onClose }

    const { rerender } = render(() => TestContainer({ ...callbacks, opened: false }))

    await userEvent.click(getControl())

    expectClosed()
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith(true)

    onOpen.mockReset()
    onClose.mockReset()
    onChange.mockReset()
    await rerender(() => TestContainer({ ...callbacks, opened: true }))

    expectOpened()
    await userEvent.click(getControl())

    expectOpened()
    expect(onOpen).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it('positions context menu at the cursor virtual reference', async () => {
    render(() =>
      h(
        Menu,
        { withinPortal: false, transitionProps: { duration: 0 } },
        {
          default: () => [
            h(Menu.ContextMenu, null, () => h('div', { class: 'context' }, 'Context')),
            h(Menu.Dropdown, null, () => h(Menu.Item, null, () => 'Copy')),
          ],
        },
      ),
    )

    await contextMenu(document.querySelector('.context')!, { clientX: 120, clientY: 80 })
    await settle(0)

    const dropdown = getByRole('menu')
    expect(dropdown.style.left).not.toBe('0px')
    expect(dropdown.style.top).not.toBe('0px')
  })

  it('navigates enabled items with arrow, Home, and End keys', async () => {
    const wrapper = renderMenu({ defaultOpened: true }, () => [
      h(Menu.Item, null, () => 'First'),
      h(Menu.Item, { disabled: true }, () => 'Disabled'),
      h(Menu.Item, null, () => 'Last'),
    ])
    const root = wrapper.find('[role="menu"]')
    const items = wrapper.findAll('[data-menu-item]')
    ;(items[0].element as HTMLElement).focus()
    await root.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[2].element)
    await root.trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(items[0].element)
    await root.trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(items[2].element)
  })
  it('renders labels, dividers, sections, and Menu styles API selectors', () => {
    const wrapper = renderMenu({ defaultOpened: true }, () => [
      h(Menu.Label, null, () => 'Actions'),
      h(Menu.Divider),
      h(Menu.Item, { leftSection: 'L', rightSection: 'R' }, () => 'Item'),
    ])
    expect(wrapper.find('.mantine-Menu-label').text()).toBe('Actions')
    expect(wrapper.find('[role="separator"]').exists()).toBe(true)
    expect(wrapper.findAll('.mantine-Menu-itemSection')).toHaveLength(2)
  })
  it('opens with hover trigger and configured delay', async () => {
    vi.useFakeTimers()
    const wrapper = renderMenu({ trigger: 'hover', openDelay: 50 })
    await wrapper.find('.target').trigger('mouseenter')
    vi.advanceTimersByTime(49)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    vi.advanceTimersByTime(1)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
  })
  it('opens nested submenus on hover', async () => {
    const wrapper = renderMenu({ defaultOpened: true }, () => [
      h(Menu.Sub, { withinPortal: false, openDelay: 0 }, () => [
        h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, { class: 'sub-target' }, () => 'More')),
        h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Nested action')),
      ]),
    ])
    await wrapper.find('.sub-target').trigger('mouseenter')
    expect(wrapper.text()).toContain('Nested action')
    expect(wrapper.findAll('[role="menu"]')).toHaveLength(2)
    expect(wrapper.findAll('[role="menu"]')[1].attributes('data-position')).toBe('right-start')
    expect(wrapper.find('.sub-target svg').exists()).toBe(true)
  })
  it('does not open a submenu on ArrowDown from its parent item', async () => {
    const wrapper = renderMenu({ defaultOpened: true }, () => [
      h(Menu.Item, null, () => 'Regular'),
      h(Menu.Sub, { withinPortal: false, openDelay: 0 }, () => [
        h(Menu.Sub.Target, null, () => h(Menu.Sub.Item, { class: 'sub-target' }, () => 'More')),
        h(Menu.Sub.Dropdown, null, () => h(Menu.Item, null, () => 'Nested action')),
      ]),
    ])

    await wrapper.find('.sub-target').trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    await nextTick()
    expect(wrapper.text()).not.toContain('Nested action')
    expect(wrapper.findAll('[role="menu"]')).toHaveLength(1)
  })
})
