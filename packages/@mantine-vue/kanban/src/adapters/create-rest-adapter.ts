import type {
  KanbanAdapter,
  KanbanAttachment,
  KanbanData,
  KanbanLoadParams,
  KanbanLoadResult,
  KanbanPersistResult,
  KanbanRemoteEvent,
} from '../types'

export interface KanbanRestAdapterOptions {
  /** Base url of the board, without a trailing slash. */
  baseUrl: string

  /** Custom fetch, for example one that refreshes tokens. @default globalThis.fetch */
  fetch?: typeof fetch

  /** Headers of every request. A function is evaluated per request. */
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>)

  /** Credentials mode of every request, and of the event stream. */
  credentials?: RequestCredentials

  /**
   * Whether changes of others arrive over server-sent events of `{baseUrl}/events`. Pass a url for
   * another endpoint. An `EventSource` cannot send headers, so use cookies to authenticate it.
   *
   * @default false
   */
  events?: boolean | string

  /** Whether `{baseUrl}/cards/:id/attachments` stores files. @default false */
  attachments?: boolean
}

/** A request of the adapter was answered with an error. */
export class KanbanRequestError extends Error {
  /** HTTP status. */
  readonly status: number

  /** Parsed body of the response, if there was one. */
  readonly body: unknown

  constructor(message: string, status: number, body: unknown) {
    super(message)
    this.name = 'KanbanRequestError'
    this.status = status
    this.body = body
  }
}

/** Filters are sent as JSON, everything else as plain parameters. Empty values are left out. */
function toQuery({ search, filters, sort }: KanbanLoadParams, extra: Record<string, string> = {}) {
  const params = new URLSearchParams(extra)

  if (search.trim()) {
    params.set('search', search.trim())
  }

  if (Object.keys(filters).length > 0) {
    params.set('filters', JSON.stringify(filters))
  }

  if (sort) {
    params.set('sort', sort.field)
    params.set('direction', sort.direction)
  }

  const query = params.toString()

  return query ? `?${query}` : ''
}

/**
 * Adapter for a small JSON API.
 *
 * - `GET {baseUrl}` answers with `{ cards, columns, swimlanes, totals }`
 * - `GET {baseUrl}/columns/:id/cards?offset=` answers with `{ cards, total }`
 * - `POST {baseUrl}/changes` receives a change set and may answer with `{ cards }`
 * - `POST {baseUrl}/cards/:id/attachments` receives a `file` and answers with the attachment
 * - `GET {baseUrl}/events` streams remote events as JSON
 */
export function createKanbanRestAdapter<TData = KanbanData>(
  options: KanbanRestAdapterOptions,
): KanbanAdapter<TData> {
  const { baseUrl, headers, credentials, events = false, attachments = false } = options

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const send = options.fetch ?? globalThis.fetch
    const allHeaders = new Headers(typeof headers === 'function' ? await headers() : headers)

    allHeaders.set('Accept', 'application/json')

    if (typeof init.body === 'string') {
      allHeaders.set('Content-Type', 'application/json')
    }

    const response = await send(`${baseUrl}${path}`, { ...init, credentials, headers: allHeaders })
    const text = await response.text()
    let body: any = null

    try {
      body = text ? JSON.parse(text) : null
    } catch {
      // An error page of a proxy is not JSON. A successful answer has to be.
      if (response.ok) {
        throw new KanbanRequestError('The response is not valid JSON', response.status, text)
      }
    }

    if (!response.ok) {
      throw new KanbanRequestError(
        body?.message ?? `Request failed with status ${response.status}`,
        response.status,
        body,
      )
    }

    return body as T
  }

  return {
    load: (params) => request<KanbanLoadResult<TData>>(toQuery(params), { signal: params.signal }),

    loadMore: ({ columnId, offset, ...params }) =>
      request(
        `/columns/${encodeURIComponent(columnId)}/cards${toQuery(params, { offset: String(offset) })}`,
        { signal: params.signal },
      ),

    persist: (changes, { signal }) =>
      request<KanbanPersistResult<TData> | void>('/changes', {
        method: 'POST',
        body: JSON.stringify(changes),
        signal,
      }),

    uploadAttachment: attachments
      ? (file, { cardId }) => {
          const body = new FormData()

          body.set('file', file)

          return request<KanbanAttachment>(`/cards/${encodeURIComponent(cardId)}/attachments`, {
            method: 'POST',
            body,
          })
        }
      : undefined,

    subscribe: events
      ? (emit) => {
          const source = new EventSource(
            typeof events === 'string' ? events : `${baseUrl}/events`,
            {
              withCredentials: credentials === 'include',
            },
          )
          let wasInterrupted = false

          source.addEventListener('message', (message) => {
            emit(JSON.parse(message.data) as KanbanRemoteEvent<TData>)
          })

          // What happened while the connection was down is not sent again.
          source.addEventListener('error', () => {
            wasInterrupted = true
          })
          source.addEventListener('open', () => {
            if (wasInterrupted) {
              wasInterrupted = false
              emit({ type: 'reload' })
            }
          })

          return () => source.close()
        }
      : undefined,
  }
}
