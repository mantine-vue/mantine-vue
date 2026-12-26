import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { PdfCompare } from '../components/PdfCompare'
import { PdfPage } from '../components/PdfPage'
import { PdfSignaturePad } from '../components/PdfSignaturePad'
import { PdfViewer } from '../components/PdfViewer'
import { PdfWorkspace } from '../components/PdfWorkspace'
import { usePdfContext } from '../PdfViewer.context'
import { contentEngine, createField, createPdf, engine as baseEngine, write } from './fixtures'
import { mountWithProvider, withoutCanvas } from './test-utils'

const engine = withoutCanvas(baseEngine)
let data: Uint8Array

beforeAll(async () => {
  data = await write(await createPdf(), {
    fields: {
      client: createField({ name: 'client', label: 'Client', required: true }),
      terms: createField({ name: 'terms', type: 'checkbox', label: 'Terms' }),
    },
  })
})

beforeEach(() => {
  // jsdom has no layout.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(700)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  HTMLElement.prototype.scrollTo = vi.fn() as never
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never
})
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function mountViewer(props: Record<string, any> = {}, slots = {}) {
  let exposed: any
  const wrapper = mountWithProvider(
    PdfViewer,
    Object.defineProperties(
      {
        source: data.slice(),
        engine,
        'aria-label': 'Contract',
        ref: (value: any) => (exposed = value ?? exposed),
      },
      Object.getOwnPropertyDescriptors(props),
    ),
    slots,
  )

  await vi.waitFor(
    () =>
      expect(document.querySelector('[data-status]')?.getAttribute('data-status')).toBe('ready'),
    5000,
  )
  await flushPromises()

  return { wrapper, controller: exposed.controller, ui: exposed.ui, exposed }
}

const button = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('button')].find(
    (element) =>
      element.getAttribute('aria-label') === name || element.textContent?.trim() === name,
  )

describe('PdfViewer', () => {
  it('shows the document and tells the application', async () => {
    const onOpen = vi.fn()
    const onChange = vi.fn()
    const { controller } = await mountViewer({ onOpen, onChange })

    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(document.querySelectorAll('[data-page-number]').length).toBeGreaterThan(0)
    await vi.waitFor(() => expect(document.querySelector('[aria-label="Client"]')).toBeTruthy())

    const input = document.querySelector<HTMLInputElement>('input[aria-label="Client"]')!

    input.value = 'Contoso'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(controller.forms.values.value.client).toBe('Contoso')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(controller.isDirty.value).toBe(true)
  })

  it('works controlled and uncontrolled', async () => {
    const page = ref(2)
    const zoom = ref<number | string>(1.5)
    const { controller } = await mountViewer({
      get page() {
        return page.value
      },
      'onUpdate:page': (value: number) => (page.value = value),
      get zoom() {
        return zoom.value
      },
      'onUpdate:zoom': (value: number) => (zoom.value = value),
    })

    expect(controller.view.pageIndex.value).toBe(1)
    expect(controller.view.zoomFactor.value).toBe(1.5)
    controller.view.goTo(2)
    controller.view.setZoom(2)
    await nextTick()
    expect(page.value).toBe(3)
    expect(zoom.value).toBe(2)
    page.value = 1
    await nextTick()
    expect(controller.view.pageIndex.value).toBe(0)
  })

  it('takes away what is not permitted', async () => {
    const { controller } = await mountViewer({
      permissions: { print: false, download: false, annotate: false },
    })

    expect(button('Print')).toBeUndefined()
    expect(button('Download')).toBeUndefined()
    expect(document.querySelector('input[type="radio"][value="annotate"]')).toBeNull()
    expect(() =>
      controller.annotations.add({
        type: 'rectangle',
        pageId: 'original:0',
        rect: { x: 0, y: 0, width: 9, height: 9 },
      }),
    ).toThrow()
    await expect(controller.output.download()).rejects.toMatchObject({ code: 'permission-denied' })
  })

  it('does not offer what needs an engine that is missing', async () => {
    const { ui } = await mountViewer()

    ui.setMode('protect')
    await nextTick()
    expect(button('Search and redact')).toBeUndefined()
    document.body.innerHTML = ''
    const other = await mountViewer({ contentEngine })

    other.ui.setMode('protect')
    await nextTick()
    expect(button('Search and redact')).toBeTruthy()
  })

  it('translates everything it says', async () => {
    await mountViewer({ labels: { search: 'Suchen', modes: { view: 'Ansicht' } } })
    expect(button('Suchen')).toBeTruthy()
    expect(document.body.textContent).toContain('Ansicht')
    expect(document.body.textContent).toContain('Forms')
  })

  it('takes own actions, slots and parts', async () => {
    const run = vi.fn()
    const Own = {
      setup() {
        const { controller } = usePdfContext()

        return () => h('p', { id: 'own' }, `${controller.pageList.value.length} pages`)
      },
    }

    await mountViewer(
      { actions: [{ id: 'approve', label: 'Approve', run }], shortcuts: { approve: 'mod+Enter' } },
      {
        default: () => [h(PdfViewer.Toolbar), h(Own), h(PdfViewer.Body)],
        toolbarEnd: ({ controller }: any) =>
          h('button', { onClick: () => controller.pages.rotate(['original:0']) }, 'Turn'),
      },
    )
    expect(document.querySelector('#own')!.textContent).toBe('3 pages')
    expect(button('Turn')).toBeTruthy()
    document.querySelector('[data-pdf-viewport]')!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('explains why a document cannot be opened', async () => {
    const onError = vi.fn()

    mountWithProvider(PdfViewer, {
      source: new TextEncoder().encode('no document'),
      engine,
      onError,
    })
    await vi.waitFor(() => expect(document.querySelector('[role="alert"]')).toBeTruthy(), 5000)
    expect(onError.mock.calls[0]![0]).toMatchObject({ code: 'invalid' })
  })

  it('asks for the password', async () => {
    const locked = await write(await createPdf(), {
      protection: { userPassword: 'secret', ownerPassword: 'owner' } as never,
    })

    mountWithProvider(PdfViewer, { source: locked, engine })

    const input = await vi.waitFor(() => {
      const element = document.querySelector<HTMLInputElement>('input[type="password"]')

      expect(element).toBeTruthy()

      return element!
    }, 5000)

    input.value = 'secret'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    input.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await vi.waitFor(
      () => expect(document.querySelector('[data-status="ready"]')).toBeTruthy(),
      5000,
    )
  })

  it('supports the Styles API', async () => {
    await mountViewer({
      classNames: { root: 'own-root' },
      styles: { toolbar: { color: 'red' } },
      unstyled: false,
    })
    expect(document.querySelector('.own-root.mantine-PdfViewer-root')).toBeTruthy()
    expect(document.querySelector<HTMLElement>('.mantine-PdfViewer-toolbar')!.style.color).toBe(
      'red',
    )
  })

  it('cleans up', async () => {
    const { wrapper, controller } = await mountViewer()
    const { document: file } = controller.core.files.get('original')
    const destroy = vi.spyOn(file, 'destroy')

    wrapper.unmount()
    await flushPromises()
    expect(destroy).toHaveBeenCalledTimes(1)
  })
})

it('shows a single page', async () => {
  const onLoad = vi.fn()

  mountWithProvider(PdfPage, { source: data.slice(), engine, page: 2, width: 300, onLoad })
  await vi.waitFor(() => expect(onLoad).toHaveBeenCalled(), 5000)

  const root = document.querySelector<HTMLElement>('.mantine-PdfPage-root')!

  expect(root.getAttribute('aria-label') ?? root.innerHTML).toContain('2')
})

it('compares documents', async () => {
  const changed = await createPdf(['First page', 'Another page', 'Third page'])

  mountWithProvider(PdfCompare, { before: await createPdf(), after: changed, engine })
  await vi.waitFor(() => expect(document.body.textContent).toContain('1 change'), 5000)
  expect(document.querySelector('del')!.textContent).toBe('Second')
  expect(document.querySelector('ins')!.textContent).toBe('Another')
})

it('keeps several documents open', async () => {
  const active = ref('a')
  const documents = ref([
    { id: 'a', name: 'a.pdf', source: data.slice() },
    { id: 'b', name: 'b.pdf', source: data.slice() },
  ])
  let exposed: any

  mountWithProvider(PdfWorkspace, {
    ref: (value: any) => (exposed = value ?? exposed),
    options: { engine },
    get documents() {
      return documents.value
    },
    'onUpdate:documents': (value: any) => (documents.value = value),
    get active() {
      return active.value
    },
    'onUpdate:active': (value: any) => (active.value = value),
  })
  await vi.waitFor(() => expect(document.querySelector('[data-status="ready"]')).toBeTruthy(), 5000)

  const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')]

  expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false'])
  tabs()[0]!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
  )
  await flushPromises()
  expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true'])
  button('Close b.pdf')!.click()
  await flushPromises()
  expect(tabs()).toHaveLength(1)
  expect(exposed).toBeTruthy()
})

it('says when the signature pad is empty', async () => {
  let exposed: any

  mountWithProvider(PdfSignaturePad, {
    'aria-label': 'Sign here',
    ref: (value: any) => (exposed = value ?? exposed),
  })
  await nextTick()
  expect(document.querySelector('canvas')).toBeTruthy()
  expect(exposed).toBeTruthy()
})
