import { defineComponent, h, ref, type Component } from 'vue'
import {
  configurePdfJs,
  createIndexedDbDrafts,
  createLibPdfProcessor,
  createMemoryHub,
  createPdfCollaboration,
  createPdfiumEngine,
  createPdfJsEngine,
  createWorkerProcessor,
  PdfCompare,
  PdfPage,
  PdfViewer,
  PdfWorkspace,
  type PdfViewerProps,
  type PdfWorkspaceDocument,
} from '@mantine-vue/pdf-viewer'
import workerSrc from 'pdfjs-worker?url'
import pdfiumWasm from 'pdfium-wasm?url'

const params = new URLSearchParams(window.location.search)

configurePdfJs({ workerSrc })

const file = (name: string) =>
  new URL(`../../apps/mantine.dev/public/pdf/${name}.pdf`, import.meta.url).href

const contentEngine = createPdfiumEngine({
  module: () => import('@embedpdf/pdfium'),
  wasm: pdfiumWasm,
})

/** `window.pdf` is the exposed API of the viewer. */
const viewer = (props: PdfViewerProps) =>
  defineComponent({
    setup: () => () =>
      h(PdfViewer as Component, {
        source: params.get('url') ?? file(params.get('file') ?? 'agreement'),
        // Never loads more than what is visible.
        ...(params.has('range')
          ? {
              engine: createPdfJsEngine({
                documentOptions: { disableAutoFetch: true, disableStream: true },
              }),
            }
          : undefined),
        user: { id: 'sam', name: 'Sam Miller' },
        users: [
          { id: 'sam', name: 'Sam Miller' },
          { id: 'kim', name: 'Kim Lee' },
        ],
        contentEngine,
        ...props,
        ref: (instance: unknown) => {
          ;(window as any).pdf = instance
        },
      }),
  })

export const PDF_SCENARIOS: Record<string, Component> = {
  pdf: viewer({}),
  pdfWorker: viewer({
    processor: createWorkerProcessor(
      () => new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' }),
      createLibPdfProcessor(),
    ),
  }),
  pdfReadOnly: viewer({ readOnly: true }),
  pdfDrafts: viewer({ drafts: createIndexedDbDrafts({ database: 'e2e' }), draftDelay: 50 }),

  pdfCompare: defineComponent({
    setup: () => () =>
      h(PdfCompare as Component, { before: file('agreement'), after: file('agreement-revised') }),
  }),

  pdfPages: defineComponent({
    setup: () => () =>
      h('div', { style: { display: 'flex', gap: '16px' } }, [
        h(PdfPage as Component, { source: file('report'), width: 200 }),
        h(PdfPage as Component, {
          source: file('report'),
          page: 2,
          width: 400,
          withTextLayer: true,
        }),
        h(PdfPage as Component, { source: file('report'), page: 3, width: 300, rotation: 90 }),
      ]),
  }),

  pdfWorkspace: defineComponent({
    setup() {
      const documents = ref<PdfWorkspaceDocument[]>(
        ['agreement', 'report', 'floor-plan'].map((id) => ({
          id,
          name: `${id}.pdf`,
          source: file(id),
        })),
      )

      return () =>
        h(PdfWorkspace as Component, {
          documents: documents.value,
          'onUpdate:documents': (value: PdfWorkspaceDocument[]) => {
            documents.value = value
          },
        })
    },
  }),

  /** Two users who work on the same document. */
  pdfCollaboration: defineComponent({
    setup() {
      const hub = createMemoryHub()
      const users = ['Sam', 'Kim'].map((name) => ({
        name,
        collaboration: createPdfCollaboration({ transport: hub.connect(), presenceDelay: 20 }),
      }))

      ;(window as any).users = users

      return () =>
        h(
          'div',
          {
            style: { display: 'grid', gridTemplateColumns: '1fr 1fr', height: '100%', gap: '8px' },
          },
          users.map(({ name, collaboration }, index) =>
            h(PdfViewer as Component, {
              source: file('agreement'),
              user: { id: name.toLowerCase(), name },
              plugins: [collaboration.plugin],
              contentEngine,
              mode: 'annotate',
              ref: (instance: unknown) => {
                ;(window as any)[`pdf${index}`] = instance
              },
            }),
          ),
        )
    },
  }),
}
