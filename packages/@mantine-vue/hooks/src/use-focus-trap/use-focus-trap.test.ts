import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, onMounted, ref, type VNode } from 'vue'
import { mount } from '@vue/test-utils'
import { findTabbableDescendants } from './tabbable'
import { scopeTab, useFocusTrap } from './use-focus-trap'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('@mantine-vue/hooks/use-focus-trap', () => {
  function tab(shiftKey = false) {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true })
    return event
  }

  function createTrap(html: string) {
    const node = document.createElement('div')
    node.innerHTML = html
    document.body.appendChild(node)
    return node
  }

  it('moves focus through every tabbable element on Tab', () => {
    const node = createTrap('<button id="a"></button><a href="#" id="b"></a><input id="c" />')
    node.querySelector<HTMLElement>('#a')!.focus()

    scopeTab(node, tab())
    expect(document.activeElement?.id).toBe('b')

    scopeTab(node, tab())
    expect(document.activeElement?.id).toBe('c')

    scopeTab(node, tab())
    expect(document.activeElement?.id).toBe('a')
  })

  it('selects a filled text input when moving focus in either direction', () => {
    const node = createTrap('<button id="before"></button><input id="amount" value="323.13" />')
    const amount = node.querySelector<HTMLInputElement>('#amount')!

    for (const backwards of [false, true]) {
      amount.setSelectionRange(3, 3)
      node.querySelector<HTMLElement>('#before')!.focus()
      scopeTab(node, tab(backwards))
      expect(document.activeElement).toBe(amount)
      expect([amount.selectionStart, amount.selectionEnd]).toEqual([0, amount.value.length])
    }
  })

  it('allows the input focus handler to select just the filename without the extension', () => {
    const node = createTrap('<button id="before"></button><input id="name" value="invoice.pdf" />')
    const input = node.querySelector<HTMLInputElement>('#name')!
    input.addEventListener('focus', () => input.setSelectionRange(0, 7))
    node.querySelector<HTMLElement>('#before')!.focus()
    scopeTab(node, tab())
    expect(document.activeElement).toBe(input)
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 7])
  })

  it('wraps backwards with Shift+Tab', () => {
    const node = createTrap('<button id="a"></button><button id="b"></button>')
    node.querySelector<HTMLElement>('#a')!.focus()

    scopeTab(node, tab(true))
    expect(document.activeElement?.id).toBe('b')
  })

  it('skips unchecked radios of a group with a checked radio', () => {
    const node = createTrap(
      '<button id="a"></button><input type="radio" name="r" id="r1" /><input type="radio" name="r" id="r2" checked /><button id="b"></button>',
    )
    node.querySelector<HTMLElement>('#a')!.focus()

    scopeTab(node, tab())
    expect(document.activeElement?.id).toBe('r2')

    scopeTab(node, tab())
    expect(document.activeElement?.id).toBe('b')
  })

  it('includes contenteditable, summary and media elements and orders positive tabindex first', () => {
    const node = createTrap(
      '<button id="a"></button><div contenteditable id="b"></div><details><summary id="c"></summary></details><video controls id="d"></video><button tabindex="2" id="e"></button>',
    )

    expect(findTabbableDescendants(node).map((item) => item.id)).toEqual(['e', 'a', 'b', 'c', 'd'])
  })

  it('leaves Tab to the nested active trap', async () => {
    const outerTrap: { set?: (node: any) => void } = {}
    const innerTrap: { set?: (node: any) => void } = {}
    const Host = defineComponent({
      setup() {
        outerTrap.set = useFocusTrap()
        innerTrap.set = useFocusTrap()
        return () =>
          h('div', { ref: outerTrap.set }, [
            h('button', { id: 'outer' }),
            h('div', { ref: innerTrap.set }, [
              h('button', { id: 'first' }),
              h('button', { id: 'last' }),
            ]),
          ])
      },
    })
    const wrapper = mount(Host, { attachTo: document.body })
    await nextTick()

    document.querySelector<HTMLElement>('#last')!.focus()
    document.dispatchEvent(tab())
    expect(document.activeElement?.id).toBe('first')

    wrapper.unmount()
  })

  it('cancels stale initial focus when the trap target changes', async () => {
    const first = createTrap('<button id="first"></button>')
    const second = createTrap('<button id="second"></button>')
    let setRef!: (node: any) => void

    const wrapper = mount(
      defineComponent({
        setup() {
          setRef = useFocusTrap(true)
          return () => null
        },
      }),
    )

    setRef(first)
    setRef(second)
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(document.activeElement?.id).toBe('second')
    wrapper.unmount()
  })

  it('does not focus a target that was removed before the scheduled focus', async () => {
    const node = createTrap('<button id="removed"></button>')
    const outside = createTrap('<button id="outside"></button>')
    outside.querySelector<HTMLElement>('#outside')!.focus()
    let setRef!: (node: any) => void

    const wrapper = mount(
      defineComponent({
        setup() {
          setRef = useFocusTrap(true)
          return () => null
        },
      }),
    )

    setRef(node)
    node.remove()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(document.activeElement?.id).toBe('outside')
    wrapper.unmount()
  })

  describe('initial focus', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    function renderTrap(attrs: Record<string, any>, children: () => VNode[], initialActive = true) {
      const active = ref(initialActive)
      const wrapper = mount(
        defineComponent({
          setup() {
            const trapRef = useFocusTrap(active)
            return () => h('div', { ref: trapRef, id: 'trap', ...attrs }, children())
          },
        }),
        { attachTo: document.body },
      )
      return { active, wrapper }
    }

    const focusedId = () => document.activeElement?.id

    it('focuses the trap itself when it is focusable and has data-autofocus', () => {
      renderTrap({ tabindex: -1, 'data-autofocus': true }, () => [h('input')])
      vi.runOnlyPendingTimers()
      expect(focusedId()).toBe('trap')
    })

    it('prefers tabbable children over a focusable trap by default', () => {
      renderTrap({ tabindex: -1 }, () => [
        h('button', { tabindex: -1, id: 'skip' }),
        h('input', { id: 'input' }),
      ])
      vi.runOnlyPendingTimers()
      expect(focusedId()).toBe('input')
    })

    it('respects descendant autofocus when the marked trap cannot receive focus', () => {
      renderTrap({ 'data-autofocus': true }, () => [
        h('button', { id: 'skip' }),
        h('input', { id: 'input', 'data-autofocus': true }),
      ])
      vi.runOnlyPendingTimers()
      expect(focusedId()).toBe('input')
    })

    it('does not reset focus after tabbing away from the initial target', () => {
      renderTrap({}, () => [
        h('input', { id: 'input', 'data-autofocus': true }),
        h('button', { id: 'next' }),
      ])
      const input = document.getElementById('input')!
      input.addEventListener('focus', () => document.dispatchEvent(tab()), { once: true })
      vi.runAllTimers()
      expect(focusedId()).toBe('next')
    })

    it('preserves focus moved into the trap before initial focus runs', () => {
      renderTrap({}, () => [
        h('input', { id: 'input', 'data-autofocus': true }),
        h('button', { id: 'next' }),
      ])
      document.getElementById('next')!.focus()
      vi.runOnlyPendingTimers()
      expect(focusedId()).toBe('next')
    })

    it('preserves focus moved into the trap by a mounted child', () => {
      const Child = defineComponent({
        setup() {
          onMounted(() => document.getElementById('next')!.focus())
          return () => h('button', { id: 'next' })
        },
      })
      renderTrap({}, () => [h('input', { id: 'input', 'data-autofocus': true }), h(Child)])
      vi.runOnlyPendingTimers()
      expect(focusedId()).toBe('next')
    })

    it('honors data-autofocus when focus was already inside the trap at activation', async () => {
      const { active } = renderTrap({}, () => [h('button', { id: 'edit' })], false)
      document.getElementById('edit')!.focus()
      active.value = true
      await nextTick()
      const input = document.createElement('input')
      input.id = 'input'
      input.setAttribute('data-autofocus', 'true')
      document.getElementById('trap')!.append(input)
      vi.runOnlyPendingTimers()
      expect(focusedId()).toBe('input')
    })
  })
})
