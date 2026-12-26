import { defineComponent, h, type Component } from 'vue'
import { mount } from '@vue/test-utils'
import { MantineProvider } from '../../../core/src/core/MantineProvider'
import type { PdfRenderDocument, PdfRenderEngine } from '../engine/types'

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
          // A copy, so that properties can be getters that read a ref.
          h(component as any, { ...props }, slots),
        ),
    }),
    { attachTo: document.body },
  )
}

/** The text layer and canvas need a browser. Everything else reads the file as usual. */
export const withoutCanvas = (engine: PdfRenderEngine): PdfRenderEngine => ({
  ...engine,
  async open(...args) {
    const file = await engine.open(...args)

    return new Proxy(file, {
      get(target, name) {
        if (name === 'renderPage') {
          return () => ({ promise: Promise.resolve(), cancel: () => {} })
        }

        if (name === 'renderTextLayer') {
          return () => ({ promise: Promise.resolve(), elements: [], cancel: () => {} })
        }

        return (target as any)[name]
      },
    }) as PdfRenderDocument
  },
})
