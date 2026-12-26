import {
  createPdfCollaboration,
  createPdfServer,
  createWebSocketTransport,
  PdfError,
  usePdfViewer,
} from '@mantine-vue/pdf-viewer'
import type {
  PdfAction,
  PdfAnnotation,
  PdfController,
  PdfFormField,
  PdfOcrEngine,
  PdfPermission,
  PdfPlugin,
  PdfRenderEngine,
  PdfSource,
  PdfViewerProps,
} from '@mantine-vue/pdf-viewer'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const assertType = <T extends true>(value: T) => value

export const sources: PdfSource[] = [
  '/contract.pdf',
  new Uint8Array(),
  new ArrayBuffer(8),
  new Blob([]),
  new ReadableStream<Uint8Array>(),
  { url: '/contract.pdf', headers: { Authorization: 'token' }, name: 'contract.pdf' },
]

// @ts-expect-error not a source
export const wrongSource: PdfSource = 12

export const props: PdfViewerProps = {
  source: '/contract.pdf',
  permissions: (permission, annotation) =>
    permission === 'annotation:edit' ? annotation?.authorId === 'sam' : undefined,
  sections: { print: false },
}

export const wrongPermission: PdfViewerProps = {
  // @ts-expect-error not a permission
  permissions: { fly: true },
}

export const approve: PdfAction = {
  id: 'approve',
  label: ({ labels }) => labels.save,
  isVisible: ({ controller }) => controller.can('sign'),
  run: ({ controller, ui }) => {
    controller.annotations.add({
      type: 'stamp',
      pageId: controller.pageList.value[0]!.id,
      text: 'APPROVED',
      rect: { x: 20, y: 20, width: 120, height: 40 },
    })
    ui.notify('Approved')
  },
}

export const plugin: PdfPlugin = {
  name: 'log',
  setup: (controller) =>
    controller.on('change', ({ origin }) =>
      assertType<Equal<typeof origin, 'local' | 'remote' | 'history'>>(true),
    ),
}

export const { plugin: collaboration } = createPdfCollaboration({
  transport: createWebSocketTransport({ url: 'wss://example.com' }),
})

export const save = async (controller: PdfController) => {
  const server = createPdfServer({ url: '/api/documents' })

  try {
    await server.save('1', await controller.output.save())
  } catch (error) {
    if (error instanceof PdfError && error.code === 'conflict') {
      return 'conflict' as const
    }
  }

  return 'saved' as const
}

export function useContract() {
  const controller = usePdfViewer({
    source: () => '/contract.pdf',
    plugins: [plugin, collaboration],
  })

  assertType<Equal<typeof controller.annotations.all.value, PdfAnnotation[]>>(true)
  assertType<Equal<Parameters<typeof controller.can>[0], PdfPermission>>(true)

  return controller
}

/** Engines can be replaced by anything with the same methods. */
export type Engines = [PdfRenderEngine, PdfOcrEngine, PdfFormField]
