import { PdfError } from '../types'
import type { PdfOcrEngine } from './types'

/** The part of `tesseract.js` that is needed. */
export interface TesseractModule {
  createWorker: (languages: string[], mode?: number, options?: any) => Promise<any>
}

export interface TesseractOcrOptions {
  /** Loads the library: `() => import('tesseract.js')`. */
  module: () => Promise<unknown>

  /**
   * Options of `createWorker`, such as `workerPath`, `corePath` and `langPath`. Set them to files
   * of your own server, since the library loads them from a CDN otherwise.
   */
  workerOptions?: Record<string, unknown>
}

/** Recognizes text in the browser with Tesseract. */
export function createTesseractOcr({ module, workerOptions }: TesseractOcrOptions): PdfOcrEngine {
  let current: { key: string; worker: Promise<any> } | null = null
  let onProgress: ((share: number) => void) | undefined

  async function getWorker(languages: string[]) {
    const key = languages.join('+')

    if (current?.key !== key) {
      void current?.worker.then((worker) => worker.terminate()).catch(() => {})

      const worker = module().then(async (loaded) => {
        const library = (
          (loaded as { default?: TesseractModule }).default?.createWorker
            ? (loaded as { default: TesseractModule }).default
            : loaded
        ) as TesseractModule

        return library.createWorker(languages, 1, {
          ...workerOptions,
          logger: ({ status, progress }: { status: string; progress: number }) =>
            status === 'recognizing text' && onProgress?.(progress),
        })
      })

      current = { key, worker }
      worker.catch(() => {
        if (current?.worker === worker) current = null
      })
    }

    return current!.worker
  }

  return {
    destroy() {
      const worker = current?.worker
      current = null
      onProgress = undefined
      void worker?.then((instance) => instance.terminate()).catch(() => {})
    },
    async recognize(image, options) {
      const worker = await getWorker(options.languages).catch((error: unknown) => {
        throw new PdfError('missing-engine', 'The text recognition could not be loaded.', {
          cause: error,
        })
      })

      options.signal?.throwIfAborted()
      onProgress = options.onProgress

      const { data } = await worker.recognize(image, {}, { blocks: true })

      options.signal?.throwIfAborted()

      return (data.blocks ?? []).flatMap((block: any) =>
        block.paragraphs.flatMap((paragraph: any) =>
          paragraph.lines.flatMap((line: any) =>
            line.words.map((word: any) => ({
              text: word.text,
              confidence: word.confidence,
              bbox: word.bbox,
            })),
          ),
        ),
      )
    },
  }
}
