import { ref } from 'vue'
import type { PdfController, PdfPlugin } from '../composables/use-pdf-viewer'
import { toPdfBlob, type PdfSaveOptions } from '../composables/create-output'
import { PdfError } from '../types'

export interface PdfServerOptions {
  /** Address of the documents, such as `/api/documents`. */
  url: string

  /** Headers of each request. A function can add a token that changes. */
  headers?:
    | Record<string, string>
    | (() => Record<string, string> | Promise<Record<string, string>>)
  credentials?: RequestCredentials

  /** @default globalThis.fetch */
  fetch?: typeof globalThis.fetch
}

export interface PdfVersion {
  id: string

  /** ISO 8601 date. */
  createdAt: string
  author?: string
  comment?: string
  size?: number
}

const ERRORS: Record<number, ConstructorParameters<typeof PdfError>[0]> = {
  401: 'permission-denied',
  403: 'permission-denied',
  404: 'not-found',
  409: 'conflict',
  412: 'conflict',
  413: 'too-large',
}

function createRequest({ url, headers, credentials, fetch }: PdfServerOptions) {
  return async (path: string, init: RequestInit = {}) => {
    const own = typeof headers === 'function' ? await headers() : headers
    let response: Response

    try {
      response = await (fetch ?? globalThis.fetch)(`${url.replace(/\/$/, '')}${path}`, {
        credentials,
        ...init,
        headers: { ...own, ...(init.headers as Record<string, string>) },
      })
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') {
        throw error
      }

      throw new PdfError('network', 'The server cannot be reached.', { cause: error })
    }

    if (!response.ok) {
      throw new PdfError(
        ERRORS[response.status] ?? 'network',
        `The server answered with status ${response.status}.`,
      )
    }

    return response
  }
}

/**
 * Loads and saves documents with a small REST interface:
 *
 * - `GET /{id}` returns the file, with its version as `ETag`.
 * - `PUT /{id}` stores a new version. With `If-Match`, the server rejects changes of an old one
 *   with status `412`.
 * - `GET /{id}/versions` returns a list of versions as JSON.
 * - `GET /{id}/versions/{version}` returns the file of a version.
 */
export function createPdfServer(options: PdfServerOptions) {
  const request = createRequest(options)
  const tags = new Map<string, string>()
  const getPath = (id: string) => `/${encodeURIComponent(id)}`

  const remember = (id: string, response: Response) => {
    const tag = response.headers.get('ETag')

    if (tag) {
      tags.set(id, tag)
    }
  }

  return {
    async load(id: string, signal?: AbortSignal): Promise<Uint8Array> {
      const response = await request(getPath(id), { signal })

      remember(id, response)

      return new Uint8Array(await response.arrayBuffer())
    },

    /** Rejects with the code `conflict` when somebody else saved the document in the meantime. */
    async save(
      id: string,
      data: Uint8Array,
      { comment, force, signal }: { comment?: string; force?: boolean; signal?: AbortSignal } = {},
    ): Promise<void> {
      const tag = tags.get(id)
      const response = await request(getPath(id), {
        method: 'PUT',
        body: toPdfBlob(data),
        signal,
        headers: {
          'Content-Type': 'application/pdf',
          ...(tag && !force ? { 'If-Match': tag } : undefined),
          // Headers can only contain ASCII.
          ...(comment ? { 'X-Version-Comment': encodeURIComponent(comment) } : undefined),
        },
      })

      remember(id, response)
    },

    async getVersions(id: string, signal?: AbortSignal): Promise<PdfVersion[]> {
      return (await request(`${getPath(id)}/versions`, { signal })).json()
    },

    async loadVersion(id: string, version: string, signal?: AbortSignal): Promise<Uint8Array> {
      const response = await request(`${getPath(id)}/versions/${encodeURIComponent(version)}`, {
        signal,
      })

      return new Uint8Array(await response.arrayBuffer())
    },
  }
}

export type PdfServer = ReturnType<typeof createPdfServer>

/**
 * Converts files with a service of your own, such as Gotenberg or LibreOffice behind a server:
 * `POST /?to={format}` with the file as body returns the result.
 */
export function createPdfConverter(options: PdfServerOptions) {
  const request = createRequest(options)

  return {
    /** `to` is the extension of the result, such as `pdf` for a Word document. */
    async convert(file: Blob, { to, signal }: { to: string; signal?: AbortSignal }): Promise<Blob> {
      const response = await request(`?to=${encodeURIComponent(to)}`, {
        method: 'POST',
        body: file,
        signal,
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          ...(file instanceof File ? { 'X-File-Name': encodeURIComponent(file.name) } : undefined),
        },
      })

      return response.blob()
    },
  }
}

export interface PdfAutosaveOptions extends PdfSaveOptions {
  save: (data: Uint8Array, controller: PdfController) => Promise<void>

  /**
   * Milliseconds without changes before the document is saved.
   *
   * @default 3000
   */
  delay?: number

  /**
   * Attempts after an error, each with twice the delay of the one before.
   *
   * @default 3
   */
  retries?: number
}

export type PdfAutosaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error'

/** Saves the document some time after each change. */
export function createPdfAutosave({
  save,
  delay = 3000,
  retries = 3,
  ...options
}: PdfAutosaveOptions) {
  const status = ref<PdfAutosaveStatus>('idle')
  const error = ref<unknown>(null)
  let flush: () => Promise<void> = () => Promise.resolve()

  const plugin: PdfPlugin = {
    name: 'autosave',
    setup(controller) {
      const { core } = controller
      let timer: ReturnType<typeof setTimeout> | undefined
      let running: Promise<void> | null = null
      let attempts = 0

      const schedule = (after: number) => {
        clearTimeout(timer)
        status.value = 'pending'
        timer = setTimeout(() => void run(), after)
      }

      const run = async (): Promise<void> => {
        clearTimeout(timer)

        // Only one request at a time, since the last one that arrives would win otherwise.
        const { signal } = core
        while (running) {
          await running
        }

        if (signal.aborted) return

        if (!controller.isDirty.value || controller.status.value !== 'ready') {
          return
        }

        const state = core.state.value

        status.value = 'saving'
        running = (async () => {
          try {
            const data = await controller.output.getBytes(options)
            if (signal.aborted) return
            await save(data, controller)
            if (signal.aborted) return
            attempts = 0
            error.value = null
            core.saved.value = state
            core.log('save', { detail: 'autosave' })
            if (core.state.value === state) void controller.drafts.remove()
            status.value = 'saved'

            // Something was changed while the request was running.
            if (core.state.value !== state) {
              schedule(delay)
            }
          } catch (reason) {
            if (signal.aborted) return
            error.value = reason
            status.value = 'error'

            const code = (reason as PdfError)?.code

            // Another attempt would not help here.
            if (attempts < retries && code !== 'conflict' && code !== 'permission-denied') {
              attempts += 1
              timer = setTimeout(() => void run(), delay * 2 ** attempts)
            } else {
              core.fail(reason)
            }
          } finally {
            running = null
          }
        })()

        await running
      }

      flush = run

      const cleanup = [
        controller.on('change', () => {
          attempts = 0
          schedule(delay)
        }),
        controller.on('close', () => {
          clearTimeout(timer)
          attempts = 0
          error.value = null
          status.value = 'idle'
        }),
      ]

      return () => {
        clearTimeout(timer)
        cleanup.forEach((stop) => stop())
      }
    },
  }

  return {
    /** Pass it to `plugins` of the viewer. */
    plugin,
    status,
    error,

    /** Saves right away, for example before the page closes. */
    flush: () => flush(),
  }
}
