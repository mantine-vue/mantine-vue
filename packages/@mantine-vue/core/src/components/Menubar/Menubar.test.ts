import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import {
  fireEvent,
  getByRole,
  getByText,
  queryAllByRole,
  queryAllByText,
  render as renderUi,
  tests,
  userEvent,
  waitFor,
} from '@mantine-vue-tests/core'
import { Menu } from '../Menu'
import { Modal } from '../Modal'
import { Menubar, MenubarDropdown, MenubarMenu, MenubarTarget } from './index'

const defaultProps = {}
const defaultSlots = {
  default: () =>
    h(Menubar.Menu, { withinPortal: false }, () => [
      h(Menubar.Target, null, () => 'File'),
      h(Menubar.Dropdown, null, () => h(Menu.Item, null, () => 'New file')),
    ]),
}

function menu(label: string, items: string[], targetProps: Record<string, any> = {}) {
  return h(Menubar.Menu, { withinPortal: false, transitionProps: { duration: 0 } }, () => [
    h(Menubar.Target, targetProps, () => label),
    h(Menubar.Dropdown, null, () => items.map((item) => h(Menu.Item, { key: item }, () => item))),
  ])
}

const TestContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    return () =>
      h(Menubar, attrs, () => [
        menu('File', ['New file', 'Open']),
        menu('Edit', ['Undo', 'Redo']),
        menu('View', ['Zoom in']),
      ])
  },
})

/** Menus register their index after mount, which takes a few ticks to settle. */
async function ready() {
  await flushPromises()
  await nextTick()
  await nextTick()
}

async function render(ui: () => any) {
  const result = renderUi(ui)
  await ready()
  return result
}

const getTarget = (name: string) => getByRole('menuitem', { name }) as HTMLElement
const focusElement = async (element: HTMLElement) => {
  element.focus()
  await nextTick()
}
const keyDown = async (element: Element, key: string) => {
  await fireEvent.keyDown(element, { key })
  await ready()
}
const click = async (element: Element) => {
  await userEvent.click(element)
  await ready()
}
const hover = async (element: Element) => {
  await fireEvent.mouseEnter(element)
  await ready()
}
const expectMenuOpen = (itemText: string) => expect(getByText(itemText)).toBeTruthy()
const expectAllClosed = () => expect(queryAllByRole('menu')).toHaveLength(0)

describe('@mantine-vue/core/Menubar', () => {
  tests.itSupportsSystemProps({
    component: Menubar,
    props: defaultProps,
    slots: defaultSlots,
    children: true,
    refType: HTMLDivElement,
    displayName: 'Menubar',
    stylesApiSelectors: ['root', 'target'],
  })

  it('exposes related components as static properties', () => {
    expect(Menubar.Menu).toBe(MenubarMenu)
    expect(Menubar.Target).toBe(MenubarTarget)
    expect(Menubar.Dropdown).toBe(MenubarDropdown)
  })

  it('has correct name', () => {
    expect(Menubar.name).toBe('Menubar')
  })

  it('renders root with role="menubar" and horizontal orientation', async () => {
    await render(() => h(TestContainer))
    const menubar = getByRole('menubar')
    expect(menubar.getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('renders targets with role="menuitem" and aria-haspopup="menu"', async () => {
    await render(() => h(TestContainer))
    expect(getTarget('File').getAttribute('aria-haspopup')).toBe('menu')
    expect(getTarget('Edit').getAttribute('aria-haspopup')).toBe('menu')
    expect(getTarget('View').getAttribute('aria-haspopup')).toBe('menu')
  })

  it('uses a single tab stop (roving tabindex)', async () => {
    await render(() => h(TestContainer))
    expect(getTarget('File').getAttribute('tabindex')).toBe('0')
    expect(getTarget('Edit').getAttribute('tabindex')).toBe('-1')
    expect(getTarget('View').getAttribute('tabindex')).toBe('-1')
  })

  it('opens and closes a menu on target click', async () => {
    await render(() => h(TestContainer))
    expectAllClosed()

    await click(getTarget('File'))
    expectMenuOpen('New file')
    expect(getTarget('File').getAttribute('aria-expanded')).toBe('true')
    expect(getTarget('File').getAttribute('data-expanded')).toBe('true')

    await click(getTarget('File'))
    expectAllClosed()
  })

  it('keeps only one menu open at a time and switches on click', async () => {
    await render(() => h(TestContainer))
    // A bare click without a preceding hover: keyboard/assistive technology activation
    await fireEvent.click(getTarget('File'))
    await ready()
    expectMenuOpen('New file')

    await fireEvent.click(getTarget('Edit'))
    await ready()
    expectMenuOpen('Undo')
    expect(queryAllByText('New file')).toHaveLength(0)
    expect(queryAllByRole('menu')).toHaveLength(1)
  })

  it('switches the opened menu on hover once a menu is open (trigger="click")', async () => {
    await render(() => h(TestContainer))
    await click(getTarget('File'))
    expectMenuOpen('New file')

    await hover(getTarget('Edit'))
    expectMenuOpen('Undo')
    expect(queryAllByText('New file')).toHaveLength(0)
  })

  it('closes the menu on the first target click after switching menus with hover (trigger="click")', async () => {
    await render(() => h(TestContainer))
    await click(getTarget('File'))
    expectMenuOpen('New file')

    await hover(getTarget('Edit'))
    expectMenuOpen('Undo')

    await click(getTarget('Edit'))
    expectAllClosed()
  })

  it('does not open a menu on hover when all menus are closed (trigger="click")', async () => {
    await render(() => h(TestContainer))
    await hover(getTarget('File'))
    expectAllClosed()
  })

  it('opens a menu on hover when trigger="hover"', async () => {
    await render(() => h(TestContainer, { trigger: 'hover' }))
    expectAllClosed()
    await hover(getTarget('File'))
    expectMenuOpen('New file')
  })

  it('closes a hover-opened menu when the pointer leaves (trigger="hover")', async () => {
    await render(() => h(TestContainer, { trigger: 'hover' }))
    await hover(getTarget('File'))
    expectMenuOpen('New file')

    await fireEvent.mouseLeave(getTarget('File'))
    await waitFor(() => expectAllClosed())
  })

  it('applies the style prop to the target', async () => {
    await render(() =>
      h(Menubar, null, () => menu('File', ['New file'], { style: { color: 'rgb(255, 0, 0)' } })),
    )
    expect(getTarget('File').style.color).toBe('rgb(255, 0, 0)')
  })

  it('moves the active target with ArrowRight/ArrowLeft', async () => {
    await render(() => h(TestContainer))
    await focusElement(getTarget('File'))

    await keyDown(getTarget('File'), 'ArrowRight')
    expect(document.activeElement).toBe(getTarget('Edit'))
    expect(getTarget('Edit').getAttribute('tabindex')).toBe('0')
    expect(getTarget('File').getAttribute('tabindex')).toBe('-1')

    await keyDown(getTarget('Edit'), 'ArrowLeft')
    expect(document.activeElement).toBe(getTarget('File'))
  })

  it('wraps with arrow navigation by default', async () => {
    await render(() => h(TestContainer))
    await focusElement(getTarget('File'))
    await keyDown(getTarget('File'), 'ArrowLeft')
    expect(document.activeElement).toBe(getTarget('View'))
  })

  it('does not wrap when loop={false}', async () => {
    await render(() => h(TestContainer, { loop: false }))
    await focusElement(getTarget('File'))
    await keyDown(getTarget('File'), 'ArrowLeft')
    expect(document.activeElement).toBe(getTarget('File'))
  })

  it('Home and End move to the first and last targets', async () => {
    await render(() => h(TestContainer))
    await focusElement(getTarget('Edit'))

    await keyDown(getTarget('Edit'), 'End')
    expect(document.activeElement).toBe(getTarget('View'))

    await keyDown(getTarget('View'), 'Home')
    expect(document.activeElement).toBe(getTarget('File'))
  })

  it('opens the menu with ArrowDown on a target', async () => {
    await render(() => h(TestContainer))
    await focusElement(getTarget('File'))
    await keyDown(getTarget('File'), 'ArrowDown')
    expectMenuOpen('New file')
  })

  it('opens the menu with Enter on a target', async () => {
    await render(() => h(TestContainer))
    await focusElement(getTarget('Edit'))
    await keyDown(getTarget('Edit'), 'Enter')
    expectMenuOpen('Undo')
  })

  it('closes the open menu on Escape', async () => {
    await render(() => h(TestContainer))
    await click(getTarget('File'))
    expectMenuOpen('New file')

    const item = getByText('New file').closest('button')!
    await focusElement(item)
    await keyDown(item, 'Escape')
    expectAllClosed()
  })

  it('closes the menu when Tab is pressed inside the dropdown', async () => {
    await render(() => h(TestContainer))
    await click(getTarget('File'))
    expectMenuOpen('New file')

    const item = getByText('New file').closest('button')!
    await focusElement(item)
    await keyDown(item, 'Tab')
    expectAllClosed()
  })

  it('closes the menu when Tab is pressed on an open target', async () => {
    await render(() => h(TestContainer))
    await click(getTarget('File'))
    expectMenuOpen('New file')

    await focusElement(getTarget('File'))
    await keyDown(getTarget('File'), 'Tab')
    expectAllClosed()
  })

  it('closes the menu when an item is clicked', async () => {
    await render(() => h(TestContainer))
    await click(getTarget('File'))
    await click(getByText('New file'))
    expectAllClosed()
  })

  it('switches to the adjacent menu with ArrowRight from inside the dropdown', async () => {
    await render(() => h(TestContainer))
    await click(getTarget('File'))
    const item = getByText('New file').closest('button')!
    await focusElement(item)

    await keyDown(item, 'ArrowRight')
    expectMenuOpen('Undo')
    expect(queryAllByText('New file')).toHaveLength(0)
  })

  it('keeps the tab stop on an enabled target when the first target is disabled', async () => {
    await render(() =>
      h(Menubar, null, () => [
        menu('File', ['New file'], { disabled: true }),
        menu('Edit', ['Undo']),
      ]),
    )

    expect((getTarget('File') as HTMLButtonElement).disabled).toBe(true)
    expect(getTarget('File').getAttribute('tabindex')).toBe('-1')
    expect(getTarget('Edit').getAttribute('tabindex')).toBe('0')
  })

  it('does not open a data-disabled target on click', async () => {
    await render(() =>
      h(Menubar, null, () => menu('File', ['New file'], { 'data-disabled': true })),
    )

    await click(getTarget('File'))
    expectAllClosed()
  })

  it('sets aria-disabled on a data-disabled target', async () => {
    await render(() =>
      h(Menubar, null, () => [
        menu('File', ['New file'], { 'data-disabled': true }),
        menu('Edit', ['Undo']),
      ]),
    )

    expect(getTarget('File').getAttribute('aria-disabled')).toBe('true')
    expect(getTarget('Edit').hasAttribute('aria-disabled')).toBe(false)
  })

  it('keeps explicit aria-disabled prop on target', async () => {
    await render(() =>
      h(Menubar, null, () => menu('File', ['New file'], { 'aria-disabled': true })),
    )
    expect(getTarget('File').getAttribute('aria-disabled')).toBe('true')
  })

  it('keeps menu indexes in DOM order when menus are added dynamically', async () => {
    const withExtra = ref(false)
    await render(() => [
      h('button', { type: 'button', onClick: () => (withExtra.value = true) }, 'add'),
      h(Menubar, null, () => [
        withExtra.value ? menu('Extra', ['Extra item']) : null,
        menu('File', ['New file']),
      ]),
    ])
    await click(getByText('add'))

    await click(getTarget('File'))
    expectMenuOpen('New file')
    expect(queryAllByText('Extra item')).toHaveLength(0)
  })

  it('moves the tab stop to an enabled target when the active target becomes disabled', async () => {
    const disabled = ref(false)
    await render(() => [
      h('button', { type: 'button', onClick: () => (disabled.value = true) }, 'disable'),
      h(Menubar, null, () => [
        menu('File', ['New file'], { disabled: disabled.value }),
        menu('Edit', ['Undo']),
      ]),
    ])
    expect(getTarget('File').getAttribute('tabindex')).toBe('0')

    await fireEvent.click(getByText('disable'))
    await ready()

    expect(getTarget('File').getAttribute('tabindex')).toBe('-1')
    expect(getTarget('Edit').getAttribute('tabindex')).toBe('0')
  })

  it('supports controlled openIndex', async () => {
    const { rerender } = await render(() => h(TestContainer, { openIndex: 0 }))
    expectMenuOpen('New file')

    await rerender(() => h(TestContainer, { openIndex: 1 }))
    await ready()
    expectMenuOpen('Undo')
    expect(queryAllByText('New file')).toHaveLength(0)

    await rerender(() => h(TestContainer, { openIndex: null }))
    await ready()
    expectAllClosed()
  })

  it('closes an initially opened menu on the first target click', async () => {
    await render(() => h(TestContainer, { defaultOpenIndex: 0 }))
    expectMenuOpen('New file')

    await click(getTarget('File'))
    expectAllClosed()
  })

  it('moves the tab stop to the opened menu when openIndex changes', async () => {
    const { rerender } = await render(() => h(TestContainer, { openIndex: null }))
    expect(getTarget('File').getAttribute('tabindex')).toBe('0')

    await rerender(() => h(TestContainer, { openIndex: 1 }))
    await ready()
    expect(getTarget('Edit').getAttribute('tabindex')).toBe('0')
    expect(getTarget('File').getAttribute('tabindex')).toBe('-1')
  })

  it('emits update:openIndex with the opened menu index', async () => {
    const onOpenChange = vi.fn()
    await render(() => h(TestContainer, { 'onUpdate:openIndex': onOpenChange }))

    await click(getTarget('File'))
    expect(onOpenChange).toHaveBeenLastCalledWith(0)

    await click(getTarget('File'))
    expect(onOpenChange).toHaveBeenLastCalledWith(null)
  })

  describe('Escape inside an ancestor Modal', () => {
    const ModalContainer = (onClose: () => void) => () =>
      h(Modal, { opened: true, onClose, title: 'Modal', transitionProps: { duration: 0 } }, () =>
        h(Menubar, null, () => menu('File', ['New file', 'Open'])),
      )

    it('closes only the menu, not the Modal, when Escape is pressed on an open target', async () => {
      const onClose = vi.fn()
      await render(ModalContainer(onClose))

      await click(getTarget('File'))
      expectMenuOpen('New file')

      await focusElement(getTarget('File'))
      await keyDown(getTarget('File'), 'Escape')

      expectAllClosed()
      expect(onClose).not.toHaveBeenCalled()
    })

    it('closes only the menu, not the Modal, when Escape is pressed on the dropdown', async () => {
      const onClose = vi.fn()
      await render(ModalContainer(onClose))

      await click(getTarget('File'))
      expectMenuOpen('New file')

      const dropdown = document.querySelector<HTMLElement>('[data-menu-dropdown]')!
      await focusElement(dropdown)
      await keyDown(dropdown, 'Escape')

      expect(onClose).not.toHaveBeenCalled()
    })

    it('still closes the Modal on Escape when no menu is open', async () => {
      const onClose = vi.fn()
      await render(ModalContainer(onClose))

      await focusElement(getTarget('File'))
      await keyDown(getTarget('File'), 'Escape')

      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })
})
