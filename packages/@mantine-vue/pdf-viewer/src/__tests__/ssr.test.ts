// @vitest-environment node
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { MantineProvider } from '../../../core/src/core/MantineProvider'
import { PdfCompare, PdfPage, PdfSignaturePad, PdfViewer, PdfWorkspace } from '../index'

const render = (component: Component, props: Record<string, any> = {}) =>
  renderToString(
    createSSRApp({ setup: () => () => h(MantineProvider, () => h(component as any, props)) }),
  )

describe('server rendering', () => {
  it('renders the frame without reading the document', async () => {
    const html = await render(PdfViewer, { source: '/contract.pdf', 'aria-label': 'Contract' })

    expect(html).toContain('mantine-PdfViewer-toolbar')
    expect(html).toContain('aria-label="Contract"')
  })

  it('does not start plugins, which nothing would stop', async () => {
    const setup = vi.fn()

    await render(PdfViewer, { source: '/contract.pdf', plugins: [{ name: 'test', setup }] })
    expect(setup).not.toHaveBeenCalled()
  })

  it.each([
    ['PdfPage', PdfPage, { source: '/a.pdf' }],
    ['PdfCompare', PdfCompare, { before: '/a.pdf', after: '/b.pdf' }],
    ['PdfWorkspace', PdfWorkspace, { documents: [{ id: 'a', name: 'a.pdf', source: '/a.pdf' }] }],
    ['PdfSignaturePad', PdfSignaturePad, {}],
  ])('renders %s', async (name, component, props) => {
    expect(await render(component as Component, props)).toContain(`mantine-${name}-root`)
  })
})
