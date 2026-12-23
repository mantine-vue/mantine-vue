import {
  flush,
  getByRole,
  getByText,
  queryAllByText,
  render as renderInProvider,
  tests,
} from '@mantine-vue-tests/core'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { MantineProvider } from '../../core'
import { Tooltip } from './Tooltip'
import { TooltipFloating } from './TooltipFloating/TooltipFloating'
import { TooltipGroup } from './TooltipGroup/TooltipGroup'

const mounted: Array<ReturnType<typeof mount>> = []

function render(component: () => any) {
  const wrapper = mount(
    {
      render: () => h(MantineProvider, { env: 'test' }, () => component()),
    },
    { attachTo: document.body },
  )
  mounted.push(wrapper)
  return wrapper
}

function renderTooltip(props: Record<string, any> = {}) {
  return render(() =>
    h(
      Tooltip,
      { label: 'Label', withinPortal: false, transitionProps: { duration: 0 }, ...props },
      () => h('button', { class: 'target' }, 'Target'),
    ),
  )
}

const target = () => document.querySelector('.target') as HTMLElement
const tooltip = () => document.querySelector('[role="tooltip"]')

/** Pointer events precede the compatibility mouse events a browser fires for a tap. */
async function pointerEnter(element: HTMLElement, pointerType: string) {
  element.dispatchEvent(new PointerEvent('pointerenter', { pointerType }))
  element.dispatchEvent(new MouseEvent('mouseenter'))
  await nextTick()
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('@mantine-vue/core/Tooltip', () => {
  tests.itFollowsParentChildren({ component: Tooltip, props: { label: 'tip' } })

  const defaultProps = {
    withinPortal: false,
    opened: true,
    transitionProps: { duration: 0 },
    label: 'test-tooltip',
  }
  const defaultSlots = { default: () => h('button', { type: 'button' }, 'test-target') }
  const targetSlot = () => h('button', { type: 'button' }, 'target')

  /** Moves a mouse pointer onto the element. */
  async function hover(element: Element) {
    element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    element.dispatchEvent(new MouseEvent('mouseenter'))
    await flush()
  }

  async function unhover(element: Element) {
    element.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
    element.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
  }

  tests.itSupportsSystemProps({
    component: Tooltip,
    props: defaultProps,
    slots: defaultSlots,
    varsResolver: true,
    attributes: false,
    id: false,
    selector: '[role="tooltip"]',
    // Gets ref from children instead of tooltip to allow nested tooltips/popovers to work
    refType: null,
    displayName: 'Tooltip',
    stylesApiSelectors: ['tooltip'],
  })

  it('shows tooltip when target element is hovered', async () => {
    renderInProvider(() =>
      h(Tooltip, { label: 'test-tooltip', transitionProps: { duration: 0 } }, targetSlot),
    )

    await hover(getByRole('button'))
    expect(getByText('test-tooltip')).toBeTruthy()

    await unhover(getByRole('button'))
    expect(queryAllByText('test-tooltip')).toHaveLength(0)
  })

  it('does not set data-interactive attribute by default', () => {
    renderInProvider(() => h(Tooltip, defaultProps, defaultSlots))
    expect(getByRole('tooltip').hasAttribute('data-interactive')).toBe(false)
  })

  it('sets data-interactive attribute when tooltip is opened with interactive prop', () => {
    renderInProvider(() => h(Tooltip, { ...defaultProps, interactive: true }, defaultSlots))
    expect(getByRole('tooltip').hasAttribute('data-interactive')).toBe(true)
  })

  it('does not set data-interactive attribute on a hidden tooltip with keepMounted prop', () => {
    renderInProvider(() =>
      h(
        Tooltip,
        { ...defaultProps, interactive: true, opened: false, keepMounted: true },
        defaultSlots,
      ),
    )
    expect(getByRole('tooltip', { hidden: true }).hasAttribute('data-interactive')).toBe(false)
  })

  it('does not set data-interactive attribute on a disabled tooltip', () => {
    renderInProvider(() =>
      h(
        Tooltip,
        { ...defaultProps, interactive: true, disabled: true, keepMounted: true },
        defaultSlots,
      ),
    )
    expect(getByRole('tooltip', { hidden: true }).hasAttribute('data-interactive')).toBe(false)
  })

  it('does not open or describe the target when disabled', async () => {
    renderInProvider(() =>
      h(
        Tooltip,
        { label: 'test-tooltip', disabled: true, transitionProps: { duration: 0 } },
        targetSlot,
      ),
    )

    await hover(getByRole('button'))
    expect(queryAllByText('test-tooltip')).toHaveLength(0)
    expect(getByRole('button').hasAttribute('aria-describedby')).toBe(false)
  })

  it('does not reopen when disabled is set back to false after the tooltip was opened', async () => {
    const props = {
      label: 'test-tooltip',
      openDelay: 0,
      closeDelay: 0,
      transitionProps: { duration: 0 },
    }
    const { rerender } = renderInProvider(() => h(Tooltip, props, targetSlot))

    await hover(getByRole('button'))
    expect(getByText('test-tooltip')).toBeTruthy()

    await rerender(() => h(Tooltip, { ...props, disabled: true }, targetSlot))
    await unhover(getByRole('button'))
    expect(queryAllByText('test-tooltip')).toHaveLength(0)

    await rerender(() => h(Tooltip, props, targetSlot))
    expect(queryAllByText('test-tooltip')).toHaveLength(0)
    expect(getByRole('button').hasAttribute('aria-describedby')).toBe(false)
  })

  it('exposes TooltipGroup and TooltipFloating as static properties', () => {
    expect(Tooltip.Floating).toBe(TooltipFloating)
    expect(Tooltip.Group).toBe(TooltipGroup)
  })

  it('shows tooltip by default', () => {
    renderInProvider(() =>
      h(
        Tooltip,
        { label: 'test-tooltip', defaultOpened: true, transitionProps: { duration: 0 } },
        targetSlot,
      ),
    )

    expect(getByText('test-tooltip')).toBeTruthy()
  })

  describe('Vue-specific behavior', () => {
    it('does not reopen after disabled is reset', async () => {
      const disabled = ref(false)
      const wrapper = render(() =>
        h(
          Tooltip,
          {
            label: 'Label',
            disabled: disabled.value,
            withinPortal: false,
            transitionProps: { duration: 0 },
          },
          () => h('button', { class: 'target' }, 'Target'),
        ),
      )

      await wrapper.find('.target').trigger('mouseenter')
      await flushPromises()
      expect(wrapper.text()).toContain('Label')

      disabled.value = true
      await flushPromises()
      expect(wrapper.text()).not.toContain('Label')

      disabled.value = false
      await flushPromises()
      expect(wrapper.text()).not.toContain('Label')
    })

    it('ignores hover while disabled', async () => {
      const wrapper = renderTooltip({ disabled: true })

      await wrapper.find('.target').trigger('mouseenter')
      await flushPromises()
      expect(wrapper.text()).not.toContain('Label')
      expect(target().hasAttribute('aria-describedby')).toBe(false)
    })

    describe('touch', () => {
      it('is not triggered by touch by default', async () => {
        renderTooltip()

        await pointerEnter(target(), 'touch')
        expect(tooltip()).toBeNull()
      })

      it('is triggered by touch with events.touch', async () => {
        renderTooltip({ events: { hover: true, focus: false, touch: true } })

        await pointerEnter(target(), 'touch')
        expect(tooltip()).not.toBeNull()
      })

      it('is still triggered by mouse and pen after a touch interaction', async () => {
        renderTooltip()

        await pointerEnter(target(), 'touch')
        expect(tooltip()).toBeNull()

        await pointerEnter(target(), 'mouse')
        expect(tooltip()).not.toBeNull()

        target().dispatchEvent(new MouseEvent('mouseleave'))
        await nextTick()
        await pointerEnter(target(), 'pen')
        expect(tooltip()).not.toBeNull()
      })

      it('needs hover to be enabled for touch to open the tooltip', async () => {
        renderTooltip({ events: { hover: false, focus: false, touch: true } })

        await pointerEnter(target(), 'touch')
        expect(tooltip()).toBeNull()
      })
    })

    describe('events', () => {
      beforeEach(() => {
        // jsdom retains pointer modality across mounts, which affects :focus-visible.
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      })

      it('is not opened by hover when events.hover is false', async () => {
        renderTooltip({ events: { hover: false, focus: true, touch: false } })

        await pointerEnter(target(), 'mouse')
        expect(tooltip()).toBeNull()
      })

      it('is not opened by focus by default', async () => {
        renderTooltip()

        target().focus()
        await nextTick()
        expect(tooltip()).toBeNull()
      })

      it('opens on focus and closes on blur with events.focus', async () => {
        renderTooltip({ events: { hover: false, focus: true, touch: false } })

        target().focus()
        await nextTick()
        expect(tooltip()).not.toBeNull()

        target().blur()
        await nextTick()
        expect(tooltip()).toBeNull()
      })

      it('ignores focus that is not focus-visible, such as focus from a click', async () => {
        renderTooltip({ events: { hover: false, focus: true, touch: false } })

        // The element never receives focus, so it does not match `:focus-visible`.
        target().dispatchEvent(new FocusEvent('focus'))
        await nextTick()
        expect(tooltip()).toBeNull()
      })

      it('opens on focus without waiting for openDelay', async () => {
        vi.useFakeTimers()
        renderTooltip({ openDelay: 500, events: { hover: true, focus: true, touch: false } })

        target().focus()
        await nextTick()
        expect(tooltip()).not.toBeNull()
      })

      it('follows changes of the events prop', async () => {
        const events = ref({ hover: true, focus: false, touch: false })
        render(() =>
          h(
            Tooltip,
            {
              label: 'Label',
              withinPortal: false,
              transitionProps: { duration: 0 },
              events: events.value,
            },
            () => h('button', { class: 'target' }, 'Target'),
          ),
        )

        events.value = { hover: false, focus: true, touch: false }
        await nextTick()
        await pointerEnter(target(), 'mouse')
        expect(tooltip()).toBeNull()

        target().focus()
        await nextTick()
        expect(tooltip()).not.toBeNull()
      })

      it('reads events from theme default props', async () => {
        render(() =>
          h(
            MantineProvider,
            {
              env: 'test',
              theme: {
                components: {
                  Tooltip: {
                    defaultProps: { events: { hover: false, focus: true, touch: false } },
                  },
                },
              },
            },
            () =>
              h(
                Tooltip,
                { label: 'Label', withinPortal: false, transitionProps: { duration: 0 } },
                () => h('button', { class: 'target' }, 'Target'),
              ),
          ),
        )

        await pointerEnter(target(), 'mouse')
        expect(tooltip()).toBeNull()

        target().focus()
        await nextTick()
        expect(tooltip()).not.toBeNull()
      })
    })

    describe('dismiss', () => {
      it('closes on Escape', async () => {
        renderTooltip({ defaultOpened: true })
        expect(tooltip()).not.toBeNull()

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        await nextTick()
        expect(tooltip()).toBeNull()
      })

      it('closes on a press outside of the target and the tooltip', async () => {
        renderTooltip({ defaultOpened: true })

        target().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        await nextTick()
        expect(tooltip()).not.toBeNull()

        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        await nextTick()
        expect(tooltip()).toBeNull()
      })

      it('is not dismissed when controlled', async () => {
        renderTooltip({ opened: true })

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        await nextTick()
        expect(tooltip()).not.toBeNull()
      })
    })

    describe('accessibility', () => {
      it('describes the target while open', async () => {
        renderTooltip()
        expect(target().hasAttribute('aria-describedby')).toBe(false)

        await pointerEnter(target(), 'mouse')
        const id = tooltip()!.getAttribute('id')
        expect(id).toBeTruthy()
        expect(target().getAttribute('aria-describedby')).toBe(id)

        target().dispatchEvent(new MouseEvent('mouseleave'))
        await nextTick()
        expect(target().hasAttribute('aria-describedby')).toBe(false)
      })

      it('describes an external target and restores its own value', async () => {
        render(() =>
          h('div', [
            h('button', { id: 'external', 'aria-describedby': 'own' }, 'External'),
            h(Tooltip, {
              label: 'Label',
              target: '#external',
              withinPortal: false,
              transitionProps: { duration: 0 },
            }),
          ]),
        )
        await nextTick()
        const external = document.getElementById('external')!

        await pointerEnter(external, 'mouse')
        expect(external.getAttribute('aria-describedby')).toBe(tooltip()!.getAttribute('id'))

        external.dispatchEvent(new MouseEvent('mouseleave'))
        await nextTick()
        expect(external.getAttribute('aria-describedby')).toBe('own')
      })
    })

    it('passes pointer listeners to the target, not the tooltip', async () => {
      const onClick = vi.fn()
      const onMouseenter = vi.fn()
      renderTooltip({ defaultOpened: true, onClick, onMouseenter })

      tooltip()!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(onClick).not.toHaveBeenCalled()

      target().click()
      target().dispatchEvent(new MouseEvent('mouseenter'))
      expect(onClick).toHaveBeenCalledOnce()
      expect(onMouseenter).toHaveBeenCalledOnce()
    })

    it('keeps an interactive tooltip open while the pointer moves onto it', async () => {
      vi.useFakeTimers()
      renderTooltip({ interactive: true })

      await pointerEnter(target(), 'mouse')
      target().dispatchEvent(new MouseEvent('mouseleave'))
      tooltip()!.dispatchEvent(new MouseEvent('mouseenter'))
      vi.advanceTimersByTime(100)
      await nextTick()
      expect(tooltip()).not.toBeNull()

      tooltip()!.dispatchEvent(new MouseEvent('mouseleave'))
      vi.advanceTimersByTime(100)
      await nextTick()
      expect(tooltip()).toBeNull()
    })

    describe('Tooltip.Group', () => {
      function renderGroup() {
        return render(() =>
          h(Tooltip.Group, { openDelay: 500, closeDelay: 100 }, () => [
            h(Tooltip, { label: 'First', withinPortal: false }, () =>
              h('button', { class: 'first' }, 'First'),
            ),
            h(Tooltip, { label: 'Second', withinPortal: false }, () =>
              h('button', { class: 'second' }, 'Second'),
            ),
          ]),
        )
      }

      const first = () => document.querySelector('.first') as HTMLElement
      const second = () => document.querySelector('.second') as HTMLElement
      const labels = () =>
        Array.from(document.querySelectorAll('[role="tooltip"]')).map((node) => node.textContent)

      it('waits for the group delay for the first tooltip only', async () => {
        vi.useFakeTimers()
        renderGroup()

        await pointerEnter(first(), 'mouse')
        expect(labels()).toEqual([])
        vi.advanceTimersByTime(500)
        await nextTick()
        expect(labels()).toEqual(['First'])

        // Moving to the next target opens it at once and closes the previous one.
        first().dispatchEvent(new MouseEvent('mouseleave'))
        await pointerEnter(second(), 'mouse')
        expect(labels()).toEqual(['Second'])
      })

      it('restores the group delay once every tooltip is closed', async () => {
        vi.useFakeTimers()
        renderGroup()

        await pointerEnter(first(), 'mouse')
        vi.advanceTimersByTime(500)
        await nextTick()
        first().dispatchEvent(new MouseEvent('mouseleave'))
        vi.advanceTimersByTime(100)
        await nextTick()
        expect(labels()).toEqual([])

        await pointerEnter(second(), 'mouse')
        expect(labels()).toEqual([])
        vi.advanceTimersByTime(500)
        await nextTick()
        expect(labels()).toEqual(['Second'])
      })
    })
  })

  describe('Vue-specific behavior (selector targets, Group and Floating)', () => {
    function render(
      props: Record<string, any> = {},
      child: any = () => h('button', { class: 'target' }, 'Target'),
    ) {
      const wrapper = mount(
        {
          render: () =>
            h(MantineProvider, { env: 'test' }, () =>
              h(Tooltip, { label: 'Tooltip label', withinPortal: false, ...props }, child),
            ),
        },
        { attachTo: document.body },
      )
      mounted.push(wrapper)
      return wrapper
    }

    it('shows and hides on target hover', async () => {
      const wrapper = render()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
      await wrapper.find('.target').trigger('mouseenter')
      expect(wrapper.find('[role="tooltip"]').text()).toBe('Tooltip label')
      await wrapper.find('.target').trigger('mouseleave')
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })
    it('supports default and controlled opened state', async () => {
      expect(render({ defaultOpened: true }).find('[role="tooltip"]').exists()).toBe(true)
      const opened = ref(true)
      const wrapper = mount({
        render: () =>
          h(MantineProvider, { env: 'test' }, () =>
            h(Tooltip, { label: 'Controlled', opened: opened.value, withinPortal: false }, () =>
              h('button', { class: 'target' }, 'Target'),
            ),
          ),
      })
      mounted.push(wrapper)
      await wrapper.find('.target').trigger('mouseleave')
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(true)
    })
    it('honors open and close delays', async () => {
      vi.useFakeTimers()
      const wrapper = render({ openDelay: 100, closeDelay: 50 })
      await wrapper.find('.target').trigger('mouseenter')
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
      vi.advanceTimersByTime(100)
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(true)
      await wrapper.find('.target').trigger('mouseleave')
      vi.advanceTimersByTime(50)
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })
    it('supports focus events, arrows, multiline, and disabled state', async () => {
      const wrapper = render({
        events: { hover: false, focus: true, touch: false },
        withArrow: true,
        multiline: true,
      })

      // Keyboard modality, so jsdom treats the focus as :focus-visible after earlier clicks
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      ;(wrapper.find('.target').element as HTMLElement).focus()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.mantine-Tooltip-arrow').exists()).toBe(true)
      expect(wrapper.find('[role="tooltip"]').attributes('data-multiline')).toBe('true')
      ;(wrapper.find('.target').element as HTMLElement).blur()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
      expect(
        render({ defaultOpened: true, disabled: true }).find('[role="tooltip"]').exists(),
      ).toBe(false)
    })
    it('preserves child event handlers', async () => {
      const onMouseenter = vi.fn()
      const wrapper = render({}, () => h('button', { class: 'target', onMouseenter }, 'Target'))
      await wrapper.find('.target').trigger('mouseenter')
      expect(onMouseenter).toHaveBeenCalledOnce()
    })
    it('supports selector targets without requiring a slot child', async () => {
      const wrapper = mount(
        defineComponent({
          render: () =>
            h(MantineProvider, { env: 'test' }, () =>
              h('div', [
                h('button', { id: 'external-target' }, 'External'),
                h(Tooltip, {
                  label: 'External tooltip',
                  target: '#external-target',
                  withinPortal: false,
                }),
              ]),
            ),
        }),
        { attachTo: document.body },
      )
      mounted.push(wrapper)
      await wrapper.find('#external-target').trigger('mouseenter')
      expect(wrapper.find('[role="tooltip"]').text()).toBe('External tooltip')
    })
  })
})
