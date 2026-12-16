import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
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
import { Switch } from '../Switch'
import { HoverCard, HoverCardDropdown, HoverCardGroup, HoverCardTarget } from './index'

const TestContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    return () =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 }, closeDelay: 0, ...attrs },
        {
          default: () => [
            h(HoverCard.Target, null, () => h('button', { type: 'button' }, 'test-target')),
            h(HoverCard.Dropdown, null, () => 'test-dropdown'),
          ],
        },
      )
  },
})

const GroupContainer = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    return () => h(HoverCard.Group, null, () => h(TestContainer, attrs))
  },
})

const InteractiveContainer = defineComponent({
  inheritAttrs: false,
  props: { dropdownProps: Object },
  setup(props, { attrs }) {
    return () =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 }, closeDelay: 0, ...attrs },
        {
          default: () => [
            h(HoverCard.Target, null, () => h('button', { type: 'button' }, 'test-target')),
            h(HoverCard.Dropdown, props.dropdownProps, () =>
              h('button', { type: 'button' }, 'inner'),
            ),
          ],
        },
      )
  },
})

/** Renders a fixture with a `.target` button and an inline dropdown. */
function render(props: Record<string, any> = {}) {
  return renderUi(() =>
    h(
      HoverCard,
      { withinPortal: false, ...props },
      {
        default: () => [
          h(HoverCard.Target, null, () => h('button', { class: 'target' }, 'Target')),
          h(HoverCard.Dropdown, null, () => 'Dropdown'),
        ],
      },
    ),
  ).wrapper
}

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))

async function flushTimers(ms = 20) {
  await wait(ms)
  await nextTick()
}

async function hover(element: Element) {
  await fireEvent.mouseEnter(element)
  await flushTimers(0)
}

async function unhover(element: Element) {
  await fireEvent.mouseLeave(element)
  await flushTimers(0)
}

/** Presses Escape on the focused element. */
async function pressEscape() {
  await userEvent.keyboard(document.activeElement ?? document.body, 'Escape')
  await flushTimers(0)
}

async function tab() {
  await userEvent.tab()
  await flushTimers(0)
}

async function outsidePress() {
  await fireEvent.dispatch(document.body, new Event('pointerdown', { bubbles: true }))
  await fireEvent.mouseDown(document.body)
  await flushTimers(0)
}

const target = () => getByText('test-target')
const hasDropdown = (text = 'test-dropdown') => queryAllByText(text).length > 0

afterEach(() => {
  vi.useRealTimers()
})

describe('@mantine-vue/core/HoverCard', () => {
  tests.itRendersChildren({
    component: HoverCard,
    props: {},
  })

  it('correctly handles initiallyOpened prop', async () => {
    renderUi(() => h(TestContainer, { initiallyOpened: true }))
    await nextTick()
    expect(hasDropdown()).toBe(true)
  })

  it('exposes HoverCardTarget, HoverCardDropdown and HoverCardGroup as static properties', () => {
    expect(HoverCard.Dropdown).toBe(HoverCardDropdown)
    expect(HoverCard.Target).toBe(HoverCardTarget)
    expect(HoverCard.Group).toBe(HoverCardGroup)
  })

  it('has correct name', () => {
    expect(HoverCard.name).toBe('HoverCard')
  })

  it('opens dropdown when the target is hovered', async () => {
    renderUi(() => h(TestContainer))
    await hover(target())
    expect(hasDropdown()).toBe(true)

    await unhover(target())
    expect(hasDropdown()).toBe(false)
  })

  it('opens dropdown when the target is focused with the keyboard', async () => {
    renderUi(() => h(TestContainer))
    await tab()
    expect(document.activeElement).toBe(target())
    expect(hasDropdown()).toBe(true)
  })

  it('does not open dropdown on focus if events.focus is false', async () => {
    renderUi(() => h(TestContainer, { events: { focus: false } }))
    await tab()
    expect(document.activeElement).toBe(target())
    expect(hasDropdown()).toBe(false)
  })

  it('keeps hover activation enabled when events.focus is false (omitted fields keep defaults)', async () => {
    renderUi(() => h(TestContainer, { events: { focus: false } }))
    await hover(target())
    expect(hasDropdown()).toBe(true)
  })

  it('does not open dropdown on hover if events.hover is false', async () => {
    renderUi(() => h(TestContainer, { events: { hover: false } }))
    await hover(target())
    expect(hasDropdown()).toBe(false)
  })

  it('closes dropdown with Escape key', async () => {
    renderUi(() => h(TestContainer))
    await hover(target())
    expect(hasDropdown()).toBe(true)

    await pressEscape()
    expect(hasDropdown()).toBe(false)
  })

  it('closes dropdown with Escape key within HoverCard.Group', async () => {
    renderUi(() => h(GroupContainer))
    await hover(target())
    expect(hasDropdown()).toBe(true)

    await pressEscape()
    expect(hasDropdown()).toBe(false)
  })

  it('does not close dropdown with Escape key if closeOnEscape is false', async () => {
    renderUi(() => h(TestContainer, { closeOnEscape: false }))
    await hover(target())
    await pressEscape()
    expect(hasDropdown()).toBe(true)
  })

  it('sets dialog related aria attributes by default', async () => {
    renderUi(() => h(TestContainer))
    expect(target().getAttribute('aria-haspopup')).toBe('dialog')
    expect(target().getAttribute('aria-expanded')).toBe('false')

    await hover(target())
    const dropdown = getByRole('dialog')
    expect(target().getAttribute('aria-expanded')).toBe('true')
    expect(target().getAttribute('aria-controls')).toBe(dropdown.getAttribute('id'))
    expect(dropdown.textContent).toContain('test-dropdown')
  })

  it('sets the same dialog related aria attributes within HoverCard.Group', async () => {
    renderUi(() => h(GroupContainer))
    expect(target().getAttribute('aria-haspopup')).toBe('dialog')

    await hover(target())
    const dropdown = getByRole('dialog')
    expect(target().getAttribute('aria-expanded')).toBe('true')
    expect(target().getAttribute('aria-controls')).toBe(dropdown.getAttribute('id'))
  })

  it('sets tooltip related aria attributes with role="tooltip"', async () => {
    renderUi(() => h(TestContainer, { role: 'tooltip' }))
    expect(target().hasAttribute('aria-haspopup')).toBe(false)
    expect(target().hasAttribute('aria-expanded')).toBe(false)
    expect(target().hasAttribute('aria-describedby')).toBe(false)

    await hover(target())
    const dropdown = getByRole('tooltip')
    expect(target().getAttribute('aria-describedby')).toBe(dropdown.getAttribute('id'))
    expect(dropdown.textContent).toContain('test-dropdown')
  })

  it('merges aria-describedby of the target with role="tooltip"', async () => {
    renderUi(() =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 }, closeDelay: 0, role: 'tooltip' },
        {
          default: () => [
            h(HoverCard.Target, null, () =>
              h(
                'button',
                { type: 'button', 'aria-describedby': 'test-description' },
                'test-target',
              ),
            ),
            h(HoverCard.Dropdown, null, () => 'test-dropdown'),
          ],
        },
      ),
    )

    expect(target().getAttribute('aria-describedby')).toBe('test-description')

    await hover(target())
    expect(target().getAttribute('aria-describedby')).toBe(
      `test-description ${getByRole('tooltip').getAttribute('id')}`,
    )
  })

  it('does not set role related attributes with withRoles={false}', async () => {
    renderUi(() => h(TestContainer, { role: 'tooltip', withRoles: false }))
    await hover(target())
    expect(target().hasAttribute('aria-describedby')).toBe(false)
    expect(queryAllByRole('tooltip')).toHaveLength(0)
    expect(hasDropdown()).toBe(true)
  })

  it('does not open dropdown on touch by default', async () => {
    renderUi(() => h(TestContainer, { events: { focus: false } }))
    await fireEvent.dispatch(target(), new Event('touchstart', { bubbles: true }))
    await flushTimers(0)
    expect(hasDropdown()).toBe(false)
  })

  it('opens dropdown on touch with events.touch', async () => {
    renderUi(() => h(TestContainer, { events: { focus: false, touch: true } }))
    await fireEvent.dispatch(target(), new Event('touchstart', { bubbles: true }))
    await flushTimers(0)
    expect(hasDropdown()).toBe(true)
  })

  it('calls target own mouse event handlers', async () => {
    const onMouseenter = vi.fn()
    const onMouseleave = vi.fn()

    renderUi(() =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 }, closeDelay: 0 },
        {
          default: () => [
            h(HoverCard.Target, null, () =>
              h('button', { type: 'button', onMouseenter, onMouseleave }, 'test-target'),
            ),
            h(HoverCard.Dropdown, null, () => 'test-dropdown'),
          ],
        },
      ),
    )

    await hover(target())
    expect(onMouseenter).toHaveBeenCalledTimes(1)

    await unhover(target())
    expect(onMouseleave).toHaveBeenCalledTimes(1)
  })

  it('supports targets that expect event listeners in a nested prop', async () => {
    renderUi(() =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 }, closeDelay: 0 },
        {
          default: () => [
            h(HoverCard.Target, { refProp: 'rootRef', eventPropsWrapperName: 'wrapperProps' }, () =>
              h(Switch, { label: 'test-target' }),
            ),
            h(HoverCard.Dropdown, null, () => 'test-dropdown'),
          ],
        },
      ),
    )

    await hover(document.querySelector('.mantine-Switch-root')!)
    expect(hasDropdown()).toBe(true)
  })

  it('calls onOpen and onClose', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    renderUi(() => h(TestContainer, { onOpen, onClose }))

    await hover(target())
    expect(onOpen).toHaveBeenCalledTimes(1)

    await unhover(target())
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not call onOpen and onClose without a state change', async () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    renderUi(() => h(TestContainer, { onOpen, onClose }))

    await unhover(target())
    expect(onClose).not.toHaveBeenCalled()

    await hover(target())
    await pressEscape()
    await unhover(target())

    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('keeps the floating ref when rootRef is passed to HoverCard.Dropdown', async () => {
    const dropdownRef = ref<HTMLElement | null>(null)
    renderUi(() =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 }, closeDelay: 0, interactive: true },
        {
          default: () => [
            h(HoverCard.Target, null, () => h('button', { type: 'button' }, 'test-target')),
            h(HoverCard.Dropdown, { rootRef: dropdownRef }, () => 'test-dropdown'),
          ],
        },
      ),
    )

    await hover(target())
    expect(dropdownRef.value).toBe(getByText('test-dropdown'))

    await unhover(target())
    expect(hasDropdown()).toBe(false)
  })

  it('closes dropdown on outside press', async () => {
    renderUi(() => h(TestContainer, { initiallyOpened: true, events: { focus: false } }))
    await outsidePress()
    expect(hasDropdown()).toBe(false)
  })

  it('does not close dropdown on outside press if closeOnClickOutside is false', async () => {
    renderUi(() =>
      h(TestContainer, {
        initiallyOpened: true,
        closeOnClickOutside: false,
        events: { focus: false },
      }),
    )
    await outsidePress()
    expect(hasDropdown()).toBe(true)
  })

  it('does not return focus to the target when focus moves away with returnFocus', async () => {
    renderUi(() => [
      h(TestContainer, { returnFocus: true }),
      h('button', { type: 'button' }, 'next'),
    ])

    await tab()
    expect(hasDropdown()).toBe(true)

    await tab()
    expect(document.activeElement).toBe(getByText('next'))

    await flushTimers(40)
    expect(document.activeElement).toBe(getByText('next'))
    expect(hasDropdown()).toBe(false)
  })

  it('returns focus to the target when Escape is pressed inside the dropdown', async () => {
    renderUi(() => h(InteractiveContainer))
    await tab()
    await tab()
    await flushTimers()
    expect(document.activeElement).toBe(getByText('inner'))

    await pressEscape()
    expect(document.activeElement).toBe(target())
    expect(hasDropdown('inner')).toBe(false)
  })

  it('calls onDismiss when dropdown is closed with Escape key', async () => {
    const onDismiss = vi.fn()
    renderUi(() => h(TestContainer, { onDismiss }))

    await hover(target())
    await pressEscape()
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('calls onDismiss once when dropdown is closed with outside press', async () => {
    const onDismiss = vi.fn()
    renderUi(() => h(TestContainer, { initiallyOpened: true, events: { focus: false }, onDismiss }))

    await outsidePress()
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(hasDropdown()).toBe(false)
  })

  it('calls onDismiss once when Escape is pressed inside the dropdown', async () => {
    const onDismiss = vi.fn()
    renderUi(() => h(InteractiveContainer, { onDismiss }))

    await tab()
    await tab()
    await flushTimers()
    expect(document.activeElement).toBe(getByText('inner'))

    await pressEscape()
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(hasDropdown('inner')).toBe(false)
  })

  it('does not call onDismiss when dropdown is closed by unhover or when it is closed', async () => {
    const onDismiss = vi.fn()
    renderUi(() => h(TestContainer, { onDismiss }))

    await hover(target())
    await unhover(target())
    expect(onDismiss).not.toHaveBeenCalled()

    await outsidePress()
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('uses id prop for the dropdown id with role="tooltip"', async () => {
    renderUi(() => h(TestContainer, { role: 'tooltip', id: 'custom-id' }))
    await hover(target())
    expect(getByRole('tooltip').getAttribute('id')).toBe('custom-id-dropdown')
    expect(target().getAttribute('aria-describedby')).toBe('custom-id-dropdown')
  })

  it('uses id prop for the dropdown id with role="dialog"', async () => {
    renderUi(() => h(TestContainer, { id: 'custom-id' }))
    await hover(target())
    expect(getByRole('dialog').getAttribute('id')).toBe('custom-id-dropdown')
    expect(target().getAttribute('aria-controls')).toBe('custom-id-dropdown')
  })

  it('keeps dropdown opened with trapFocus after keyboard activation', async () => {
    renderUi(() => h(TestContainer, { trapFocus: true }))
    await tab()
    await flushTimers()
    expect(hasDropdown()).toBe(true)

    await pressEscape()
    expect(hasDropdown()).toBe(false)
    expect(document.activeElement).toBe(target())
  })

  it('keeps the same dropdown element and id with keepMounted', async () => {
    renderUi(() => h(TestContainer, { keepMounted: true, role: 'tooltip' }))
    const dropdown = getByRole('tooltip', { hidden: true })
    const id = dropdown.getAttribute('id')!
    expect(target().hasAttribute('aria-describedby')).toBe(false)

    await tab()
    expect(target().getAttribute('aria-describedby')).toBe(id)
    expect(getByRole('tooltip')).toBe(dropdown)

    await pressEscape()
    expect(target().hasAttribute('aria-describedby')).toBe(false)
    expect(getByRole('tooltip', { hidden: true })).toBe(dropdown)
    expect(dropdown.getAttribute('id')).toBe(id)
  })

  it('moves the dropdown between cards within HoverCard.Group with Tab key', async () => {
    const card = (index: number) =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 } },
        {
          default: () => [
            h(HoverCard.Target, null, () => h('button', { type: 'button' }, `target-${index}`)),
            h(HoverCard.Dropdown, null, () => `dropdown-${index}`),
          ],
        },
      )

    renderUi(() => h(HoverCard.Group, null, () => [card(1), card(2)]))

    await tab()
    expect(hasDropdown('dropdown-1')).toBe(true)

    await tab()
    await flushTimers()
    expect(document.activeElement).toBe(getByText('target-2'))
    expect(hasDropdown('dropdown-1')).toBe(false)
    expect(hasDropdown('dropdown-2')).toBe(true)
  })

  it('opens and closes dropdown on focus and blur without openDelay and closeDelay', async () => {
    renderUi(() => [
      h(TestContainer, { openDelay: 500, closeDelay: 500 }),
      h('button', { type: 'button' }, 'next'),
    ])

    await tab()
    expect(hasDropdown()).toBe(true)

    await tab()
    await flushTimers()
    expect(document.activeElement).toBe(getByText('next'))
    expect(hasDropdown()).toBe(false)
  })

  it('does not set dialog related aria attributes with withRoles={false}', async () => {
    renderUi(() => h(TestContainer, { withRoles: false }))
    expect(target().hasAttribute('aria-haspopup')).toBe(false)
    expect(target().hasAttribute('aria-expanded')).toBe(false)

    await hover(target())
    expect(target().hasAttribute('aria-controls')).toBe(false)
    expect(queryAllByRole('dialog')).toHaveLength(0)
    expect(hasDropdown()).toBe(true)
  })

  it('calls target own onKeydown handler and closes dropdown with Escape key', async () => {
    const onKeydown = vi.fn()
    renderUi(() =>
      h(
        HoverCard,
        { transitionProps: { duration: 0 }, closeDelay: 0 },
        {
          default: () => [
            h(HoverCard.Target, null, () =>
              h('button', { type: 'button', onKeydown }, 'test-target'),
            ),
            h(HoverCard.Dropdown, null, () => 'test-dropdown'),
          ],
        },
      ),
    )

    await tab()
    await pressEscape()
    expect(onKeydown).toHaveBeenCalledTimes(1)
    expect(hasDropdown()).toBe(false)
  })

  it('calls dropdown own onKeydown handler and closes dropdown with Escape key', async () => {
    const onKeydown = vi.fn()
    renderUi(() => h(InteractiveContainer, { dropdownProps: { onKeydown } }))

    await tab()
    await tab()
    await flushTimers()
    expect(document.activeElement).toBe(getByText('inner'))

    await pressEscape()
    expect(onKeydown).toHaveBeenCalledTimes(1)
    expect(hasDropdown('inner')).toBe(false)
  })

  it('does not render dropdown on focus when disabled', async () => {
    renderUi(() => h(TestContainer, { disabled: true }))
    await tab()
    expect(document.activeElement).toBe(target())
    expect(hasDropdown()).toBe(false)
  })

  it('closes initially opened dropdown with Escape key', async () => {
    renderUi(() => h(TestContainer, { initiallyOpened: true }))
    await nextTick()
    await pressEscape()
    expect(hasDropdown()).toBe(false)
  })

  it('opens on target hover and closes after leaving', async () => {
    vi.useFakeTimers()
    const wrapper = render({ closeDelay: 100 })
    await wrapper.find('.target').trigger('mouseenter')
    expect(wrapper.find('[role="dialog"]').text()).toBe('Dropdown')
    await wrapper.find('.target').trigger('mouseleave')
    vi.advanceTimersByTime(99)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    vi.advanceTimersByTime(1)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('keeps dropdown open while pointer moves from target to dropdown', async () => {
    vi.useFakeTimers()
    const wrapper = render({ closeDelay: 100 })
    await wrapper.find('.target').trigger('mouseenter')
    await wrapper.find('.target').trigger('mouseleave')
    await wrapper.find('[role="dialog"]').trigger('mouseenter')
    vi.advanceTimersByTime(100)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
  })

  it('uses group delays', async () => {
    vi.useFakeTimers()
    const wrapper = renderUi(() =>
      h(HoverCard.Group, { openDelay: 75, closeDelay: 25 }, () =>
        h(
          HoverCard,
          { withinPortal: false },
          {
            default: () => [
              h(HoverCard.Target, null, () => h('button', { class: 'target' }, 'Target')),
              h(HoverCard.Dropdown, null, () => 'Grouped'),
            ],
          },
        ),
      ),
    ).wrapper
    await wrapper.find('.target').trigger('mouseenter')
    vi.advanceTimersByTime(74)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    vi.advanceTimersByTime(1)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
  })
})
