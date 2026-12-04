import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { MantineProvider, Tooltip } from '../../index'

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
                Tooltip: { defaultProps: { events: { hover: false, focus: true, touch: false } } },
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
