import { defineComponent, h, type Component } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider } from '../../../core/src/core/MantineProvider'

export function mountWithProvider(
  component: Component,
  props: Record<string, any> = {},
  slots = {},
  providerProps: Record<string, any> = {},
) {
  return mount(
    defineComponent({
      setup: () => () =>
        h(MantineProvider, { env: 'test', ...providerProps } as any, () =>
          h(component as any, props, slots),
        ),
    }),
    { attachTo: document.body },
  )
}

export function keydown(target: Element | Document, key: string, init: KeyboardEventInit = {}) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  )
}

export const click = (element: Element, init: MouseEventInit = {}) =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
