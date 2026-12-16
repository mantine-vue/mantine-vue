import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { fireEvent, getByText, queryAllByText, render } from '@mantine-vue-tests/core'
import { Drawer, useDrawersStack } from './index'

const TestContainer = defineComponent({
  setup() {
    const stack = useDrawersStack(['a', 'b'])

    return () => [
      h(Drawer.Stack, null, () =>
        (['a', 'b'] as const).map((id) =>
          h(Drawer, {
            key: id,
            ...stack.register(id),
            onClose: () => stack.close(id),
            title: id,
            withinPortal: false,
          }),
        ),
      ),
      h('button', { type: 'button', onClick: () => stack.open('a') }, 'Open a'),
      h('button', { type: 'button', onClick: () => stack.open('b') }, 'Open b'),
      h('output', { 'data-testid': 'state' }, JSON.stringify(stack.state)),
    ]
  },
})

const states = () =>
  Array.from(document.querySelectorAll('[data-testid="state"]')).map((node) => node.textContent)
const state = () => states()[0]

async function pressEscape(target: Element = document.body, init: KeyboardEventInit = {}) {
  await fireEvent.dispatch(
    target,
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }),
  )
  await nextTick()
}

async function clickAll(text: string) {
  for (const button of queryAllByText(text)) {
    await fireEvent.click(button)
  }
}

describe('@mantine-vue/core/Drawer.Stack', () => {
  it.each([
    ['a', 'b'],
    ['b', 'a'],
  ] as const)('closes one layer per Escape when opening %s then %s', async (first, second) => {
    render(() => h(TestContainer))
    await fireEvent.click(getByText(`Open ${first}`))
    await fireEvent.click(getByText(`Open ${second}`))
    expect(state()).toBe('{"a":true,"b":true}')

    await pressEscape()
    expect(state()).toBe(JSON.stringify({ a: first === 'a', b: first === 'b' }))

    await pressEscape()
    expect(state()).toBe('{"a":false,"b":false}')
  })

  it('handles Escape independently in separate stacks', async () => {
    render(() => [h(TestContainer), h(TestContainer)])
    await clickAll('Open b')
    await clickAll('Open a')

    await pressEscape()
    expect(states()).toStrictEqual(['{"a":false,"b":true}', '{"a":false,"b":true}'])
  })

  it('allows the handled Escape event to reach other listeners', async () => {
    render(() => h(TestContainer))
    await fireEvent.click(getByText('Open b'))
    await fireEvent.click(getByText('Open a'))

    const listener = vi.fn()
    document.body.addEventListener('keydown', listener, { once: true })
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    document.body.dispatchEvent(event)
    await nextTick()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith(event)
    expect(event.defaultPrevented).toBe(false)
    expect(state()).toBe('{"a":false,"b":true}')
  })

  it('ignores composing Escape events and targets that stop propagation', async () => {
    render(() => [
      h(TestContainer),
      h('input', { 'data-testid': 'input', 'data-mantine-stop-propagation': 'true' }),
    ])
    await fireEvent.click(getByText('Open b'))
    await fireEvent.click(getByText('Open a'))

    await pressEscape(document.body, { isComposing: true })
    expect(state()).toBe('{"a":true,"b":true}')

    await pressEscape(document.querySelector('[data-testid="input"]')!)
    expect(state()).toBe('{"a":true,"b":true}')

    await pressEscape()
    expect(state()).toBe('{"a":false,"b":true}')
  })
})
