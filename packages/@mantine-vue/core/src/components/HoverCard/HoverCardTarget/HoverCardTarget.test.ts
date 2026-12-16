import { createContextContainer, render, tests } from '@mantine-vue-tests/core'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { HoverCard } from '../HoverCard'
import { HoverCardTarget } from './HoverCardTarget'

const TestContainer = createContextContainer(HoverCardTarget, HoverCard, { opened: true })

describe('@mantine-vue/core/HoverCardTarget', () => {
  tests.itThrowsContextError({
    component: HoverCardTarget,
    props: {},
    slots: { default: () => h('div', 'test') },
    error: 'HoverCard component was not found in the tree',
  })

  it('throws error if children cannot be processed', () => {
    const error =
      'HoverCard.Target component children should be an element or a component that accepts ref. Fragments, strings, numbers and other primitive values are not supported'
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => render(() => h(TestContainer, null, () => 'Hello'))).toThrow(error)
    expect(() => render(() => h(TestContainer, null, () => 2 as any))).toThrow(error)
    expect(() =>
      render(() => h(TestContainer, null, () => [h('div', 'node 1'), h('div', 'node 2')])),
    ).toThrow(error)

    spy.mockRestore()
  })

  it('has correct name', () => {
    expect(HoverCardTarget.name).toBe('HoverCardTarget')
  })
})
