import type { GanttAdapter, GanttData, GanttLoadParams, GanttRemoteEvent } from '../types'

export interface GanttRestAdapterOptions {
  /** Base url of the plan, without a trailing slash. */
  baseUrl: string

  /** Custom fetch, for example one that refreshes tokens. @default globalThis.fetch */
  fetch?: typeof fetch

  /** Headers for fetch requests. EventSource does not support custom headers. */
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

  /** Whether others are told which task the user is working on. @default false */
  presence?: boolean
}

/** A request of the adapter was answered with an error. */
export class GanttRequestError extends Error {
  /** HTTP status. */
  readonly status: number

  /** Parsed body of the response, if there was one. */
  readonly body: unknown

  constructor(message: string, status: number, body: unknown) {
    super(message)
    this.name = 'GanttRequestError'
    this.status = status
    this.body = body
  }
}

/** Filters and sort are sent as JSON. Empty values are left out. */
function toQuery({ search, filters, sort }: GanttLoadParams) {
  const params = new URLSearchParams()

  if (search.trim()) {
    params.set('search', search.trim())
  }

  if (filters.length > 0) {
    params.set('filters', JSON.stringify(filters))
  }

  if (sort.length > 0) {
    params.set('sort', JSON.stringify(sort))
  }

  const query = params.toString()

  return query ? `?${query}` : ''
}

/**
 * Adapter for a small JSON API.
 *
 * - `GET {baseUrl}` answers with the plan
 * - `GET {baseUrl}/tasks/:id/children` answers with the tasks below a task
 * - `POST {baseUrl}/changes` receives a change set and may answer with another one
 * - `POST {baseUrl}/presence` receives `{ taskId }`
 * - `GET {baseUrl}/events` streams remote events as JSON
 */
export function createGanttRestAdapter<TData = GanttData>(
  options: GanttRestAdapterOptions,
): GanttAdapter<TData> {
  const { baseUrl, headers, credentials, events = false, presence = false } = options

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const send = options.fetch ?? globalThis.fetch
    const allHeaders = new Headers(typeof headers === 'function' ? await headers() : headers)

    allHeaders.set('Accept', 'application/json')

    if (init.body) {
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
        throw new GanttRequestError('The response is not valid JSON', response.status, text)
      }
    }

    if (!response.ok) {
      throw new GanttRequestError(
        body?.message ?? `Request failed with status ${response.status}`,
        response.status,
        body,
      )
    }

    return body as T
  }

  return {
    load: (params) => request(toQuery(params), { signal: params.signal }),
    loadChildren: (parentId, { signal }) =>
      request(`/tasks/${encodeURIComponent(parentId)}/children`, { signal }),
    persist: (changes, { operation, source }) =>
      request('/changes', {
        method: 'POST',
        body: JSON.stringify({ operation, source, changes }),
      }),
    updatePresence: presence
      ? (taskId) => {
          // Presence updates are best effort and must not interrupt editing.
          request('/presence', { method: 'POST', body: JSON.stringify({ taskId }) }).catch(() => {})
        }
      : undefined,
    subscribe: events
      ? (listener) => {
          const source = new EventSource(
            typeof events === 'string' ? events : `${baseUrl}/events`,
            { withCredentials: credentials === 'include' },
          )
          let wasInterrupted = false

          source.addEventListener('message', (message) => {
            listener(JSON.parse(message.data) as GanttRemoteEvent<TData>)
          })

          // Reload after reconnecting in case the server does not replay missed events.
          source.addEventListener('error', () => {
            wasInterrupted = true
          })
          source.addEventListener('open', () => {
            if (wasInterrupted) {
              wasInterrupted = false
              listener({ type: 'reload' })
            }
          })

          return () => source.close()
        }
      : undefined,
  }
}
