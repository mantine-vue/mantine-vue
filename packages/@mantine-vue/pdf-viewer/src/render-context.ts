import { inject, provide, type InjectionKey } from 'vue'
import type { PdfController } from './composables/use-pdf-viewer'
import type { PdfCanvasCache, PdfQueue } from './core/queue'

/** What a canvas needs, inside of the viewer or on its own. */
export interface PdfRenderContext {
  controller: PdfController

  /** Largest number of pixels of one canvas. */
  maxPixels: () => number
  queue: PdfQueue
  cache: PdfCanvasCache
}

const KEY: InjectionKey<PdfRenderContext> = Symbol('mantine-pdf-render')

export const providePdfRenderContext = (context: PdfRenderContext) => provide(KEY, context)

export function usePdfRenderContext() {
  const context = inject(KEY)

  if (!context) {
    throw new Error('A canvas of a PDF must be rendered inside of PdfViewer or PdfPage')
  }

  return context
}
