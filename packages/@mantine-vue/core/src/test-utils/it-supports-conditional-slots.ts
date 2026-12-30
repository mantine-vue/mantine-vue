import { describe, expect, it } from 'vitest'
import { createSSRApp, h, nextTick, shallowRef } from 'vue'
import { render } from './render'

createSSRApp({ render: () => null })

interface Options {
  component: any
  props?: Record<string, any>
  /** Names of slots that must appear and disappear together with the slot itself. */
  slots: string[]
  /** Slots passed at all times, for components that require content to render. */
  baseSlots?: Record<string, (...args: any[]) => any>
  /** Wraps the component, for components that require a parent context. */
  wrap?: (node: () => any) => any
}

/**
 * Verifies that slots toggled by the parent, `<template v-if="visible" #name>`, are not
 * captured on first render: they show up when added, follow their content and go away
 * when removed.
 */
export function itSupportsConditionalSlots(options: Options, name = 'supports conditional slots') {
  describe(name, () => {
    it.each(options.slots)('adds, updates and removes %s slot', async (slot) => {
      const content = shallowRef<string | null>(null)
      const node = () => {
        // Captured on render, as `v-for` scope variables are: a stale slot keeps old content.
        const text = content.value
        return h(options.component, options.props, {
          ...options.baseSlots,
          ...(text === null ? {} : { [slot]: () => h('i', { 'data-slot-content': '' }, text) }),
        })
      }

      render(() => (options.wrap ? options.wrap(node) : node()))
      // `document` also covers content rendered in portals.
      const text = () => document.querySelector('[data-slot-content]')?.textContent

      const update = async (value: string | null) => {
        content.value = value
        await nextTick()
        await nextTick()
      }

      await nextTick()
      expect(text()).toBeUndefined()
      await update('first')
      expect(text()).toBe('first')
      await update('second')
      expect(text()).toBe('second')
      await update(null)
      expect(text()).toBeUndefined()
    })
  })
}
