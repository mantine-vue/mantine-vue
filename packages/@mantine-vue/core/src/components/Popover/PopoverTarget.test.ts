import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createContextContainer, render, tests } from '@mantine-vue-tests/core'
import { Popover, PopoverTarget } from './index'

const TestContainer = createContextContainer(PopoverTarget, Popover, { opened: true })

describe('@mantine-vue/core/PopoverTarget', () => {
  tests.itFollowsParentChildren({
    component: PopoverTarget,
    parent: Popover,
    parentProps: { opened: false },
  })

  tests.itHasExtend({ component: PopoverTarget, props: {} })
  tests.itThrowsContextError({
    component: PopoverTarget,
    props: {},
    slots: { default: () => h('div', 'test') },
    error: 'Popover component was not found in the tree',
  })

  it('throws error if children cannot be processed', () => {
    const error =
      'Popover.Target component children should be an element or a component that accepts ref. Fragments, strings, numbers and other primitive values are not supported'
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => render(() => h(TestContainer, null, () => 'Hello'))).toThrow(error)
    expect(() => render(() => h(TestContainer, null, () => 2 as any))).toThrow(error)
    expect(() =>
      render(() => h(TestContainer, null, () => [h('div', 'node 1'), h('div', 'node 2')])),
    ).toThrow(error)

    spy.mockRestore()
  })

  it('has correct name', () => {
    expect(PopoverTarget.name).toBe('PopoverTarget')
  })
})
