import { PdfError } from '../types'
import type { PdfProcessor } from './types'

/** Tasks that can run in a worker. Signing needs a private key, which must not be copied. */
const METHODS = ['write', 'inspect', 'verify', 'createFromImages', 'addTextLayer'] as const

type Method = (typeof METHODS)[number]

interface Request {
  id: number
  method: Method
  args: unknown[]
}

interface Response {
  id: number
  result?: unknown
  error?: { code?: string; message: string }
}

interface WorkerScope {
  onmessage: ((event: MessageEvent) => void) | null
  postMessage: (message: unknown, transfer?: Transferable[]) => void
}

/** Answers requests of `createWorkerProcessor`. Call it in the file of the worker. */
export function exposePdfProcessor(scope: unknown, processor: PdfProcessor) {
  const target = scope as WorkerScope

  target.onmessage = async ({ data }: MessageEvent<Request>) => {
    const { id, method, args } = data

    if (!METHODS.includes(method)) {
      return
    }

    try {
      const result = await (processor[method] as (...values: unknown[]) => Promise<unknown>)(
        ...args,
      )

      target.postMessage(
        { id, result } satisfies Response,
        result instanceof Uint8Array ? [result.buffer] : [],
      )
    } catch (error) {
      target.postMessage({
        id,
        error: {
          code: (error as PdfError).code,
          message: error instanceof Error ? error.message : String(error),
        },
      } satisfies Response)
    }
  }
}

/**
 * Runs a processor in a worker, so that saving large documents does not block the page. Signing
 * stays on the main thread.
 */
export function createWorkerProcessor(
  createWorker: () => Worker,
  fallback: PdfProcessor,
): PdfProcessor & { destroy: () => void } {
  let worker: Worker | null = null
  let counter = 0
  const pending = new Map<
    number,
    { resolve: (value: any) => void; reject: (error: Error) => void }
  >()

  const fail = (error: Error) => {
    pending.forEach(({ reject }) => reject(error))
    pending.clear()
    worker?.terminate()
    worker = null
  }

  function getWorker() {
    if (!worker) {
      worker = createWorker()
      worker.onmessage = ({ data }: MessageEvent<Response>) => {
        const task = pending.get(data.id)

        pending.delete(data.id)

        if (data.error) {
          task?.reject(new PdfError((data.error.code ?? 'failed') as never, data.error.message))
        } else {
          task?.resolve(data.result)
        }
      }
      worker.onerror = (event) =>
        fail(new PdfError('failed', event.message || 'The worker could not be started.'))
    }

    return worker
  }

  const call = (method: Method) =>
    ((...args: unknown[]) =>
      new Promise((resolve, reject) => {
        counter += 1
        const id = counter
        pending.set(id, { resolve, reject })
        try {
          getWorker().postMessage({ id, method, args } satisfies Request)
        } catch (error) {
          pending.delete(id)
          reject(error)
        }
      })) as never

  return {
    write: call('write'),
    inspect: call('inspect'),
    verify: call('verify'),
    createFromImages: call('createFromImages'),
    addTextLayer: call('addTextLayer'),
    sign: (source, options) => fallback.sign(source, options),
    destroy: () => fail(new DOMException('The worker was stopped.', 'AbortError')),
  }
}
