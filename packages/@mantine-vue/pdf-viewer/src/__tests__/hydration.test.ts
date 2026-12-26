import { flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { MantineProvider } from '../../../core/src/core/MantineProvider'
import { PdfCompare, PdfPage, PdfSignaturePad, PdfViewer, PdfWorkspace } from '../index'

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

it.each<[string, Component, Record<string, any>]>([
  ['PdfViewer', PdfViewer, { defaultMode: 'annotate' }],
  ['PdfViewer with a sidebar', PdfViewer, { source: '/a.pdf', defaultSidebar: 'thumbnails' }],
  ['PdfPage', PdfPage, { source: '/a.pdf' }],
  ['PdfCompare', PdfCompare, { before: '/a.pdf', after: '/b.pdf' }],
  ['PdfWorkspace', PdfWorkspace, { documents: [{ id: 'a b', name: 'a.pdf', source: '/a.pdf' }] }],
  ['PdfSignaturePad', PdfSignaturePad, {}],
])('takes over the markup of the server: %s', async (_name, component, props) => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  HTMLElement.prototype.scrollTo = vi.fn() as never
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never

  const engine = { open: () => new Promise(() => {}) }
  const createApp = () =>
    createSSRApp({
      setup: () => () =>
        h(MantineProvider, () => h(component as any, { engine, options: { engine }, ...props })),
    })
  const container = document.body.appendChild(document.createElement('div'))

  container.innerHTML = await renderToString(createApp())

  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const app = createApp()

  app.mount(container)
  await nextTick()
  await flushPromises()

  // Vue reports the empty slot of every `<input>` of the core package.
  const mismatches = warn.mock.calls.flatMap(([message, element]: unknown[]) =>
    /hydrat/i.test(String(message)) && !(element instanceof HTMLInputElement)
      ? [`${message} ${element instanceof Element ? element.outerHTML : element}`]
      : [],
  )

  expect(mismatches).toEqual([])
  app.unmount()
  warn.mockRestore()
  error.mockRestore()
})
