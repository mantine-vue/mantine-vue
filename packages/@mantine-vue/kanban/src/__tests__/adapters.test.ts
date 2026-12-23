// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest'
import { createKanbanMemoryAdapter } from '../adapters/create-memory-adapter'
import { createKanbanRestAdapter, KanbanRequestError } from '../adapters/create-rest-adapter'
import { applyChangeSet } from '../core/change-set'
import type { KanbanChangeSet, KanbanLoadParams } from '../types'
import { createCard, createCards, createColumns, USERS } from './fixtures'

const params = (rest: Partial<KanbanLoadParams> = {}): KanbanLoadParams => ({
  search: '',
  filters: {},
  sort: null,
  signal: new AbortController().signal,
  ...rest,
})

const respond = (body: unknown, status = 200) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('memory adapter', () => {
  it('delivers pages and totals', async () => {
    const adapter = createKanbanMemoryAdapter({
      cards: createCards(),
      columns: createColumns(),
      pageSize: 2,
    })
    const result = await adapter.load(params())

    expect(result.cards.map((card) => card.id)).toEqual(['a', 'b', 'd', 'e'])
    expect(result.totals).toEqual({ todo: 3, doing: 1, done: 1 })
    expect(await adapter.loadMore({ ...params(), columnId: 'todo', offset: 2 })).toMatchObject({
      cards: [{ id: 'c' }],
      total: 3,
    })
  })

  it('searches, filters and sorts', async () => {
    const adapter = createKanbanMemoryAdapter({
      cards: [
        createCard('a', 'todo', { assigneeIds: ['ann'] }),
        createCard('b', 'todo', { assigneeIds: ['bob'] }),
        createCard('c', 'done', { assigneeIds: ['ann'] }),
      ],
      columns: createColumns(),
      users: USERS,
    })
    const load = async (rest: Partial<KanbanLoadParams>) =>
      (await adapter.load(params(rest))).cards.map((card) => card.id)

    expect(await load({ search: 'ann lee' })).toEqual(['a', 'c'])
    expect(await load({ filters: { assigneeIds: ['bob'] } })).toEqual(['b'])
    expect(await load({ sort: { field: 'title', direction: 'desc' } })).toEqual(['c', 'b', 'a'])
  })

  it('uses the same default priority weights as the board', async () => {
    const adapter = createKanbanMemoryAdapter({
      cards: [
        createCard('a', 'todo', { priority: 'low' }),
        createCard('b', 'todo', { priority: 'urgent' }),
      ],
    })
    const { cards } = await adapter.load(params({ sort: { field: 'priority', direction: 'desc' } }))

    expect(cards.map(({ id }) => id)).toEqual(['b', 'a'])
  })

  it('tells listeners about changes of others', () => {
    const adapter = createKanbanMemoryAdapter({ cards: createCards(), columns: createColumns() })
    const listener = vi.fn()
    const stop = adapter.subscribe(listener)

    adapter.emit({ type: 'card:upsert', card: createCard('z'), beforeId: 'b' })
    expect(adapter.getBoard().cards.map((card) => card.id)).toEqual(['a', 'z', 'b', 'c', 'd', 'e'])
    adapter.emit({ type: 'card:delete', id: 'z' })
    expect(adapter.getBoard().cards).toHaveLength(5)
    expect(listener).toHaveBeenCalledTimes(2)

    stop()
    adapter.emit({ type: 'reload' })
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('stops when the request is aborted', async () => {
    const adapter = createKanbanMemoryAdapter({ latency: 1000 })
    const abort = new AbortController()
    const promise = adapter.load(params({ signal: abort.signal }))

    abort.abort()
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('REST adapter', () => {
  it('sends the query and headers', async () => {
    const send = vi.fn(async () => respond({ cards: [], columns: [] }))
    const adapter = createKanbanRestAdapter({
      baseUrl: '/api/board',
      fetch: send as unknown as typeof fetch,
      headers: async () => ({ Authorization: 'Bearer abc' }),
      credentials: 'include',
    })

    await adapter.load(
      params({
        search: ' a&b ',
        filters: { assigneeIds: ['ann'] },
        sort: { field: 'dueDate', direction: 'desc' },
      }),
    )

    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit]
    const query = new URL(url, 'http://localhost').searchParams

    expect(url.startsWith('/api/board?')).toBe(true)
    expect(Object.fromEntries(query)).toEqual({
      search: 'a&b',
      filters: '{"assigneeIds":["ann"]}',
      sort: 'dueDate',
      direction: 'desc',
    })
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer abc')
    expect(init.credentials).toBe('include')
  })

  it('escapes ids', async () => {
    const send = vi.fn(async () => respond({ cards: [], total: 0 }))
    const adapter = createKanbanRestAdapter({
      baseUrl: '/api',
      fetch: send as unknown as typeof fetch,
    })

    await adapter.loadMore!({ ...params(), columnId: '../users', offset: 20 })
    expect(send.mock.calls[0]).toMatchObject(['/api/columns/..%2Fusers/cards?offset=20', {}])
  })

  it('posts changes, and accepts an empty answer', async () => {
    const send = vi.fn(async () => new Response(null, { status: 204 }))
    const adapter = createKanbanRestAdapter({
      baseUrl: '/api',
      fetch: send as unknown as typeof fetch,
    })
    const changes = { cards: { created: [], updated: [], deleted: ['a'] } } as any

    await adapter.persist!(changes, { signal: new AbortController().signal } as any)

    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit]

    expect(url).toBe('/api/changes')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual(changes)
  })

  it.each([
    [respond({ message: 'Not yours' }, 403), 403, 'Not yours'],
    [respond('<html>Bad gateway</html>', 502), 502, 'Request failed with status 502'],
    [respond('<html>Login</html>', 200), 200, 'The response is not valid JSON'],
  ])('turns a failed answer into an error', async (response, status, message) => {
    const adapter = createKanbanRestAdapter({ baseUrl: '/api', fetch: async () => response })
    const error = await adapter.load(params()).catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(KanbanRequestError)
    expect(error).toMatchObject({ status, message })
  })

  it('offers optional features only when the backend has them', () => {
    const adapter = createKanbanRestAdapter({ baseUrl: '/api' })

    expect(adapter.subscribe).toBeUndefined()
    expect(adapter.uploadAttachment).toBeUndefined()
  })

  it('uploads files', async () => {
    const send = vi.fn(async () => respond({ id: '1', name: 'a.txt' }))
    const adapter = createKanbanRestAdapter({
      baseUrl: '/api',
      fetch: send as unknown as typeof fetch,
      attachments: true,
    })
    const result = await adapter.uploadAttachment!(new File(['x'], 'a.txt'), {
      cardId: 'a/b',
    } as any)
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit]

    expect(result.id).toBe('1')
    expect(url).toBe('/api/cards/a%2Fb/attachments')
    // The browser adds the boundary to the content type.
    expect((init.headers as Headers).has('Content-Type')).toBe(false)
  })

  it('follows events and loads again after the connection was lost', () => {
    const sources: any[] = []

    vi.stubGlobal(
      'EventSource',
      class extends EventTarget {
        close = vi.fn()

        constructor(readonly url: string) {
          super()
          sources.push(this)
        }
      },
    )

    const emit = vi.fn()
    const stop = createKanbanRestAdapter({ baseUrl: '/api', events: true }).subscribe!(emit)
    const [source] = sources

    expect(source.url).toBe('/api/events')
    source.dispatchEvent(new Event('open'))
    source.dispatchEvent(new MessageEvent('message', { data: '{"type":"card:delete","id":"a"}' }))
    expect(emit).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenLastCalledWith({ type: 'card:delete', id: 'a' })

    source.dispatchEvent(new Event('error'))
    source.dispatchEvent(new Event('open'))
    expect(emit).toHaveBeenLastCalledWith({ type: 'reload' })

    stop()
    expect(source.close).toHaveBeenCalled()
  })
})

describe('applyChangeSet', () => {
  it('rejects a cycle in the placement of new cards', () => {
    const changes: KanbanChangeSet = {
      cards: {
        created: [
          { entity: createCard('a'), position: { index: 0, afterId: null, beforeId: 'b' } },
          { entity: createCard('b'), position: { index: 1, afterId: null, beforeId: 'a' } },
        ],
        updated: [],
        deleted: [],
      },
      columns: { created: [], updated: [], deleted: [] },
      swimlanes: { created: [], updated: [], deleted: [] },
    }

    expect(() =>
      applyChangeSet({ cards: [], columns: createColumns(), swimlanes: [] }, changes),
    ).toThrow(/Circular/)
  })

  it('applies moves in column order', async () => {
    const { createPatch, toChangeSet } = await import('../core/patch')
    const { reduceBoard } = await import('../core/operations')
    const board = { cards: createCards(), columns: createColumns(), swimlanes: [] }
    const { board: next, touched } = reduceBoard(board, {
      type: 'card:move',
      cardIds: ['a', 'c'],
      to: { columnId: 'done', beforeId: 'e' },
    })
    const patch = createPatch(board, next, touched)
    const changes = toChangeSet(patch, next) as KanbanChangeSet

    expect(applyChangeSet(board, changes).cards).toEqual(next.cards)
  })
})
