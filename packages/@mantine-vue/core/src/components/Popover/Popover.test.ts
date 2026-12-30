import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import {
  fireEvent,
  getByRole,
  getByText,
  queryAllByRole,
  queryAllByText,
  render as renderUi,
  tests,
  userEvent,
} from '@mantine-vue-tests/core'
import { Popover, PopoverContextMenu, PopoverDropdown, PopoverTarget } from './index'

const defaultProps = {
  opened: true,
  withinPortal: false,
  withArrow: true,
}

const TestContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    return () =>
      h(
        Popover,
        { transitionProps: { duration: 0 }, withinPortal: false, ...attrs },
        {
          default: () => [
            h(Popover.Target, null, () => h('button', { type: 'button' }, 'test-target')),
            h(Popover.Dropdown, null, () => [
              h('div', 'test-dropdown'),
              h('input', { 'aria-label': '1' }),
              h('input', { 'aria-label': '2', 'data-autofocus': true }),
              h('input', { 'aria-label': '3' }),
            ]),
          ],
        },
      )
  },
})

/** Renders a fixture with a `.target` button and an inline dropdown. */
function render(props: Record<string, any> = {}, context = false) {
  return renderUi(() =>
    h(
      Popover,
      { withinPortal: false, ...props },
      {
        default: () => [
          h(context ? Popover.ContextMenu : Popover.Target, null, () =>
            h('button', { class: 'target' }, 'Target'),
          ),
          h(Popover.Dropdown, null, () => 'Dropdown'),
        ],
      },
    ),
  ).wrapper
}

const dropdowns = () => queryAllByText('test-dropdown')
const pressEscape = (element: Element) => userEvent.keyboard(element, 'Escape')

describe('@mantine-vue/core/Popover', () => {
  tests.itFollowsParentChildren(
    { component: PopoverContextMenu, parent: Popover, parentProps: { opened: false } },
    'PopoverContextMenu follows children built by the parent',
  )

  tests.itHasExtend({ component: Popover, props: {} })
  tests.itRendersChildren({ component: Popover, props: defaultProps, children: true } as any)
  tests.itSupportsStylesApi({
    component: TestContainer,
    props: defaultProps,
    selectors: ['dropdown', 'arrow'],
    providerName: 'Popover',
  })

  it('has accessible roles for an open and a closed popover', async () => {
    const { rerender } = renderUi(() => h(TestContainer, { opened: true }))
    const target = getByRole('button', { name: 'test-target' })
    const dialog = getByRole('dialog')
    expect(target.getAttribute('aria-haspopup')).toBe('dialog')
    expect(target.getAttribute('aria-expanded')).toBe('true')
    expect(target.getAttribute('aria-controls')).toBe(dialog.id)
    expect(dialog.getAttribute('aria-labelledby')).toBe(target.id)

    await rerender(() => h(TestContainer, { opened: false }))
    expect(queryAllByRole('dialog')).toHaveLength(0)
    expect(target.getAttribute('aria-expanded')).toBe('false')
  })

  it('supports uncontrolled mode', async () => {
    renderUi(() => h(TestContainer))
    expect(dropdowns()).toHaveLength(0)

    await userEvent.click(getByRole('button'))
    expect(dropdowns()).toHaveLength(1)

    await userEvent.click(getByRole('button'))
    expect(dropdowns()).toHaveLength(0)
  })

  it('correctly handles defaultOpened prop', () => {
    renderUi(() => h(TestContainer, { defaultOpened: true }))
    expect(getByText('test-dropdown')).toBeTruthy()
  })

  it('shows a mounted dropdown when its target scrolls into view after opening', async () => {
    try {
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768)
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
      renderUi(
        () =>
          h(TestContainer, { keepMounted: true, keepMountedMode: 'display-none', width: 'target' }),
        undefined,
        { env: 'default' },
      )
      const target = getByRole('button')
      const dropdown = document.querySelector<HTMLElement>('.mantine-Popover-dropdown')!
      const rect = vi
        .spyOn(target, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(80, 900, 160, 30))

      await userEvent.click(target)
      expect(target.getAttribute('aria-expanded')).toBe('true')
      await vi.waitFor(() => expect(dropdown.style.display).toBe('none'))

      rect.mockReturnValue(new DOMRect(80, 738, 160, 30))
      window.dispatchEvent(new Event('scroll'))
      await vi.waitFor(() => {
        expect(dropdown.style.display).not.toBe('none')
        expect(dropdown.style.visibility).not.toBe('hidden')
        expect(dropdown.style.left).not.toBe('0px')
      })
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('calls onOpen and onClose functions when dropdown state changes', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    renderUi(() => h(TestContainer, { onOpen, onClose }))

    await userEvent.click(getByRole('button'))
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(0)

    await userEvent.click(getByRole('button'))
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('supports controlled mode', async () => {
    const spy = vi.fn()
    renderUi(() => h(TestContainer, { opened: true, 'onUpdate:opened': spy }))

    await userEvent.click(getByRole('button'))
    expect(spy).toHaveBeenCalledTimes(0)

    await pressEscape(getByRole('dialog'))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenLastCalledWith(false)

    await userEvent.click(document.body)
    expect(spy).toHaveBeenCalledTimes(2)
    expect(spy).toHaveBeenLastCalledWith(false)
  })

  it('correctly handles closeOnClickOutside={false}', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(TestContainer, { defaultOpened: true, closeOnClickOutside: false, onClose: spy }),
    )
    await userEvent.click(document.body)
    expect(spy).not.toHaveBeenCalled()
  })

  it('correctly handles closeOnClickOutside={true}', async () => {
    const spy = vi.fn()
    renderUi(() =>
      h(TestContainer, { defaultOpened: true, closeOnClickOutside: true, onClose: spy }),
    )
    await userEvent.click(document.body)
    expect(spy).toHaveBeenCalled()
  })

  it('correctly handles closeOnEscape={false}', async () => {
    const spy = vi.fn()
    renderUi(() => h(TestContainer, { defaultOpened: true, closeOnEscape: false, onClose: spy }))
    await pressEscape(getByRole('dialog'))
    expect(spy).not.toHaveBeenCalled()
  })

  it('correctly handles closeOnEscape={true}', async () => {
    const spy = vi.fn()
    renderUi(() => h(TestContainer, { defaultOpened: true, closeOnEscape: true, onClose: spy }))
    await pressEscape(getByRole('dialog'))
    expect(spy).toHaveBeenCalled()
  })

  it('does not close when outside element stops propagation', async () => {
    const spy = vi.fn()
    renderUi(() => [
      h(TestContainer, { defaultOpened: true, onClose: spy }),
      h('div', {
        role: 'presentation',
        'data-testid': 'outside-target',
        onMousedown: (event: MouseEvent) => event.stopPropagation(),
      }),
    ])
    await userEvent.click(document.querySelector('[data-testid="outside-target"]')!)
    expect(spy).not.toHaveBeenCalled()
  })

  it('closes when outside element stops propagation and clickOutsideCapture is set', async () => {
    const spy = vi.fn()
    renderUi(() => [
      h(TestContainer, { defaultOpened: true, clickOutsideCapture: true, onClose: spy }),
      h('div', {
        role: 'presentation',
        'data-testid': 'outside-target',
        onMousedown: (event: MouseEvent) => event.stopPropagation(),
      }),
    ])
    await userEvent.click(document.querySelector('[data-testid="outside-target"]')!)
    expect(spy).toHaveBeenCalled()
  })

  it('sets dropdown z-index based on zIndex prop', () => {
    renderUi(() => h(TestContainer, { defaultOpened: true, zIndex: 452 }))
    expect(getByRole('dialog').style.zIndex).toBe('452')
  })

  it('correctly handles withArrow={true}', () => {
    const { container } = renderUi(() => h(TestContainer, { defaultOpened: true, withArrow: true }))
    expect(container.querySelectorAll('.mantine-Popover-arrow')).toHaveLength(1)
  })

  it('correctly handles withArrow={false}', () => {
    const { container } = renderUi(() =>
      h(TestContainer, { defaultOpened: true, withArrow: false }),
    )
    expect(container.querySelectorAll('.mantine-Popover-arrow')).toHaveLength(0)
  })

  it('renders arrow with role presentation, sized by arrowSize', () => {
    const wrapper = render({ defaultOpened: true, withArrow: true })
    const arrow = wrapper.find('.mantine-Popover-arrow')
    expect(arrow.attributes('role')).toBe('presentation')
    expect(arrow.attributes('style')).toContain('width: 7px')
    expect(arrow.attributes('style')).toContain('height: 7px')
    expect(arrow.attributes('style')).toContain('top: -3.5px')
  })

  it('updates dropdown placement when position prop changes while opened', async () => {
    const offsetHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
    const offsetWidth = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100)

    const { rerender } = renderUi(() => h(TestContainer, { opened: true, position: 'bottom' }))
    await nextTick()
    expect(getByRole('dialog').getAttribute('data-position')).toBe('bottom')

    await rerender(() => h(TestContainer, { opened: true, position: 'top-end' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getByRole('dialog').getAttribute('data-position')).toBe('top-end')

    offsetHeight.mockRestore()
    offsetWidth.mockRestore()
  })

  it('keeps dropdown side locked when its content grows after opening', async () => {
    let dropdownHeight = 100
    const offsetHeight = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(() => dropdownHeight)
    const offsetWidth = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200)
    const clientHeight = vi
      .spyOn(document.documentElement, 'clientHeight', 'get')
      .mockReturnValue(768)
    const clientWidth = vi
      .spyOn(document.documentElement, 'clientWidth', 'get')
      .mockReturnValue(1024)
    const wait = () => new Promise((resolve) => setTimeout(resolve, 100))

    renderUi(
      () => h(TestContainer, { position: 'bottom', transitionProps: { duration: 10 } }),
      undefined,
      { env: 'default' },
    )

    const target = getByRole('button', { name: 'test-target' })
    const targetRect = vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 500,
      top: 500,
      left: 0,
      right: 200,
      bottom: 530,
      width: 200,
      height: 30,
      toJSON: () => ({}),
    } as DOMRect)

    await userEvent.click(target)
    await wait()
    expect(getByRole('dialog').getAttribute('data-position')).toBe('bottom')

    dropdownHeight = 300
    window.dispatchEvent(new Event('resize'))
    await wait()
    expect(getByRole('dialog').getAttribute('data-position')).toBe('bottom')

    targetRect.mockRestore()
    clientWidth.mockRestore()
    clientHeight.mockRestore()
    offsetWidth.mockRestore()
    offsetHeight.mockRestore()
  })

  it('removes overlay without delay when transition duration is 0', async () => {
    const { container, rerender } = renderUi(
      () => h(TestContainer, { opened: true, withOverlay: true }),
      undefined,
      { env: 'default' },
    )
    await nextTick()
    expect(container.querySelector('.mantine-Popover-overlay')).not.toBe(null)

    await rerender(() => h(TestContainer, { opened: false, withOverlay: true }))
    await nextTick()
    expect(container.querySelector('.mantine-Popover-overlay')).toBe(null)
  })

  it('stacks the dropdown above the overlay when withOverlay is set', () => {
    const wrapper = render({ defaultOpened: true, withOverlay: true })
    const dropdownZIndex = Number(wrapper.find('[role="dialog"]').element.style.zIndex)
    const overlay = wrapper.find('.mantine-Overlay-root')
    expect(overlay.exists()).toBe(true)
    expect(overlay.attributes('style') ?? '').toContain('--overlay-z-index: 200')
    expect(dropdownZIndex).toBe(300)
  })

  it('exposes PopoverTarget and PopoverDropdown as static properties', () => {
    expect(Popover.Dropdown).toBe(PopoverDropdown)
    expect(Popover.Target).toBe(PopoverTarget)
    expect(Popover.ContextMenu).toBe(PopoverContextMenu)
  })

  describe('Popover.ContextMenu', () => {
    const ContextMenuContainer = defineComponent({
      props: { disabled: Boolean },
      setup(props) {
        return () =>
          h(
            Popover,
            { transitionProps: { duration: 0 }, withinPortal: false },
            {
              default: () => [
                h(Popover.ContextMenu, { disabled: props.disabled }, () =>
                  h('div', { 'data-testid': 'context-area' }, 'Right-click me'),
                ),
                h(Popover.Dropdown, null, () => h('div', 'test-context-dropdown')),
              ],
            },
          )
      },
    })

    const area = () => document.querySelector('[data-testid="context-area"]')!
    const contextMenu = (init: MouseEventInit = {}) => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ...init })
      return fireEvent.dispatch(area(), event).then(() => event)
    }
    const opened = () => queryAllByText('test-context-dropdown').length === 1

    it('opens the popover on contextmenu event', async () => {
      renderUi(() => h(ContextMenuContainer))
      expect(opened()).toBe(false)

      await contextMenu({ clientX: 100, clientY: 200 })
      expect(opened()).toBe(true)
    })

    it('prevents default browser context menu', async () => {
      renderUi(() => h(ContextMenuContainer))
      const event = await contextMenu()
      expect(event.defaultPrevented).toBe(true)
    })

    it('does not open and does not prevent default when disabled', async () => {
      renderUi(() => h(ContextMenuContainer, { disabled: true }))
      const event = await contextMenu()
      expect(event.defaultPrevented).toBe(false)
      expect(opened()).toBe(false)
    })

    it('preserves custom onContextmenu handler on the wrapped child', async () => {
      const handler = vi.fn()
      renderUi(() =>
        h(
          Popover,
          { transitionProps: { duration: 0 }, withinPortal: false },
          {
            default: () => [
              h(Popover.ContextMenu, null, () =>
                h(
                  'div',
                  { 'data-testid': 'context-area', onContextmenu: handler },
                  'Right-click me',
                ),
              ),
              h(Popover.Dropdown, null, () => h('div', 'test-context-dropdown')),
            ],
          },
        ),
      )

      await contextMenu({ clientX: 10, clientY: 10 })
      expect(handler).toHaveBeenCalledTimes(1)
      expect(opened()).toBe(true)
    })

    it('sets data-expanded on the wrapped child when popover is open', async () => {
      renderUi(() => h(ContextMenuContainer))
      expect(area().hasAttribute('data-expanded')).toBe(false)

      await contextMenu({ clientX: 10, clientY: 10 })
      expect(area().getAttribute('data-expanded')).toBe('true')
    })

    it('does not intercept right-click when parent Popover is disabled', async () => {
      renderUi(() =>
        h(
          Popover,
          { transitionProps: { duration: 0 }, withinPortal: false, disabled: true },
          {
            default: () => [
              h(Popover.ContextMenu, null, () =>
                h('div', { 'data-testid': 'context-area' }, 'Right-click me'),
              ),
              h(Popover.Dropdown, null, () => h('div', 'test-context-dropdown')),
            ],
          },
        ),
      )
      const event = await contextMenu()
      expect(event.defaultPrevented).toBe(false)
      expect(opened()).toBe(false)
    })

    it('does not toggle closed when right-clicked again while open', async () => {
      renderUi(() => h(ContextMenuContainer))

      await contextMenu({ clientX: 10, clientY: 10 })
      expect(opened()).toBe(true)

      await contextMenu({ clientX: 50, clientY: 50 })
      expect(opened()).toBe(true)
    })

    it('closes the popover when the trigger is left-clicked while open', async () => {
      renderUi(() => h(ContextMenuContainer))

      await contextMenu({ clientX: 10, clientY: 10 })
      expect(opened()).toBe(true)

      await userEvent.click(area())
      expect(opened()).toBe(false)
    })

    it('does not close the popover on the mousedown that precedes a right-click', async () => {
      renderUi(() => h(ContextMenuContainer))

      await contextMenu({ clientX: 10, clientY: 10 })
      expect(opened()).toBe(true)

      await fireEvent.mouseDown(area(), { button: 2, clientX: 50, clientY: 50 })
      expect(opened()).toBe(true)

      await contextMenu({ clientX: 50, clientY: 50 })
      expect(opened()).toBe(true)
    })

    it('opens at the pointer position as a virtual reference', async () => {
      const wrapper = render({}, true)
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 25,
        clientY: 35,
      })
      wrapper.find('.target').element.dispatchEvent(event)
      await nextTick()
      expect(event.defaultPrevented).toBe(true)
      expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
      expect(wrapper.find('.target').attributes('data-expanded')).toBe('true')
    })
  })

  describe('Popover.ContextMenu touch support', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    const TouchContainer = defineComponent({
      props: { disabled: Boolean, longPressDelay: Number },
      setup(props) {
        return () =>
          h(
            Popover,
            { transitionProps: { duration: 0 }, withinPortal: false },
            {
              default: () => [
                h(
                  Popover.ContextMenu,
                  { disabled: props.disabled, longPressDelay: props.longPressDelay },
                  () => h('div', { 'data-testid': 'context-area' }, 'Long-press me'),
                ),
                h(Popover.Dropdown, null, () => h('div', 'test-context-dropdown')),
              ],
            },
          )
      },
    })

    const area = () => document.querySelector('[data-testid="context-area"]')!
    const opened = () => queryAllByText('test-context-dropdown').length === 1

    /** jsdom has no `Touch` constructor, so the touch lists are plain objects. */
    function touch(type: string, point: { clientX: number; clientY: number }) {
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [point] })
      Object.defineProperty(event, 'changedTouches', { value: [point] })
      area().dispatchEvent(event)
    }

    const advance = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms)
      await nextTick()
    }

    it('opens the popover on touch long-press', async () => {
      renderUi(() => h(TouchContainer))

      touch('touchstart', { clientX: 30, clientY: 40 })
      expect(opened()).toBe(false)

      await advance(500)
      expect(opened()).toBe(true)
    })

    it('does not open on a short tap', async () => {
      renderUi(() => h(TouchContainer))

      touch('touchstart', { clientX: 30, clientY: 40 })
      await advance(200)
      touch('touchend', { clientX: 30, clientY: 40 })
      await advance(500)

      expect(opened()).toBe(false)
    })

    it('does not open via touch when disabled', async () => {
      renderUi(() => h(TouchContainer, { disabled: true }))

      touch('touchstart', { clientX: 30, clientY: 40 })
      await advance(500)

      expect(opened()).toBe(false)
    })

    it('respects a custom longPressDelay', async () => {
      renderUi(() => h(TouchContainer, { longPressDelay: 1000 }))

      touch('touchstart', { clientX: 0, clientY: 0 })
      await advance(500)
      expect(opened()).toBe(false)

      await advance(500)
      expect(opened()).toBe(true)
    })
  })
})
