import { configurePdfJs, createPdfiumEngine } from '@mantine-vue/pdf-viewer'
import pdfiumWasm from '@embedpdf/pdfium/pdfium.wasm?url'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

configurePdfJs({ workerSrc })

export const contentEngine = createPdfiumEngine({
  module: () => import('@embedpdf/pdfium'),
  wasm: pdfiumWasm,
})
