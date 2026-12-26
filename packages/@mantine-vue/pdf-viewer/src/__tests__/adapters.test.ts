// @vitest-environment node
import { effectScope } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPdfAuditLog, verifyPdfAuditLog } from '../adapters/audit-log'
import {
  createMemoryHub,
  createPdfCollaboration,
  createWebSocketTransport,
  fromOperations,
  toOperations,
  type PdfCollaborationMessage,
} from '../adapters/collaboration'
import { createPdfAutosave, createPdfConverter, createPdfServer } from '../adapters/server'
import { usePdfViewer, type UsePdfViewerOptions } from '../composables/use-pdf-viewer'
import { PdfError } from '../types'
import { createPdf, engine } from './fixtures'

const scopes: ReturnType<typeof effectScope>[] = []

async function setup(options: UsePdfViewerOptions = {}, data?: Uint8Array) {
  const scope = effectScope()
  const controller = scope.run(() => usePdfViewer({ engine, ...options }))!

  scopes.push(scope)
  expect(await controller.open(data ?? (await createPdf()))).toBe(true)

  return controller
}

afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop())
  vi.unstubAllGlobals()
})

const rectangle = (x = 10) => ({
  type: 'rectangle' as const,
  pageId: 'original:0',
  rect: { x, y: 10, width: 50, height: 50 },
})

describe('collaboration', () => {
  it('converts changes to operations and back', () => {
    const change = {
      values: { set: { a: '1', b: null }, unset: ['c'] },
      metadata: { title: 'New' },
    }

    expect(fromOperations(toOperations(change as never, [1, 'x']))).toEqual(change)
  })

  it('brings everybody to the same result, whatever the order', async () => {
    const hub = createMemoryHub()
    const data = await createPdf()
    const join = (name: string) => {
      const collaboration = createPdfCollaboration({ transport: hub.connect(), presenceDelay: 0 })

      return setup(
        { plugins: [collaboration.plugin], user: { id: name, name } },
        data.slice(),
      ).then((controller) => ({ controller, collaboration }))
    }
    const [a, b] = await Promise.all([join('ada'), join('ben')])
    const [shape] = a.controller.annotations.add(rectangle())

    await vi.waitFor(() => expect(b.controller.annotations.all.value).toHaveLength(1))

    // Both change the same annotation before they hear from each other.
    a.controller.annotations.update(shape!.id, { text: 'from a' })
    b.controller.annotations.update(shape!.id, { text: 'from b' })
    await b.controller.pages.insertFrom(await createPdf(['Added']))

    // Somebody who joins later gets everything, including the other file.
    const c = await join('cat')

    await vi.waitFor(() => {
      const texts = [a, b, c].map(({ controller }) => controller.annotations.all.value[0]?.text)

      expect(texts[0]).toMatch(/^from/)
      expect(new Set(texts).size).toBe(1)
      expect([a, b, c].map(({ controller }) => controller.pageList.value.length)).toEqual([4, 4, 4])
      expect(a.collaboration.peers.value.map(({ user }) => user?.name).sort()).toEqual([
        'ben',
        'cat',
      ])
    })

    // Undo only takes back changes of the user.
    b.controller.history.undo()
    await vi.waitFor(() => expect(a.controller.pageList.value).toHaveLength(3))
    expect(a.controller.annotations.all.value).toHaveLength(1)
  })

  it('never sends passwords', async () => {
    const messages: PdfCollaborationMessage[] = []
    const { plugin } = createPdfCollaboration({
      transport: { send: (message) => void messages.push(message), subscribe: () => () => {} },
    })
    const controller = await setup({ plugins: [plugin] })

    controller.annotations.add(rectangle())
    controller.security.protect({ userPassword: 'hunter2' } as never)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(messages.some(({ type }) => type === 'operations')).toBe(true)
    expect(JSON.stringify(messages)).not.toContain('hunter2')
  })

  it('ignores messages it does not understand', async () => {
    let send: (message: any) => void = () => {}
    const { plugin } = createPdfCollaboration({
      transport: {
        send: () => {},
        subscribe: (listener) => {
          send = listener

          return () => {}
        },
      },
    })
    const controller = await setup({ plugins: [plugin] })

    for (const message of [
      null,
      'text',
      {},
      { type: 'operations', from: 'x' },
      {
        type: 'operations',
        from: 'x',
        operations: [null, { key: 'nope/1', stamp: [1, 'x'], value: 1 }],
      },
      {
        type: 'operations',
        from: 'x',
        operations: [{ key: 'annotations/__proto__', stamp: [1, 'x'], value: { polluted: true } }],
      },
      { type: 'presence', from: 'x' },
      { type: 'file', from: 'x', key: 'k', data: '%%%' },
    ]) {
      expect(() => send(message)).not.toThrow()
    }

    expect(({} as any).polluted).toBeUndefined()
    expect(controller.status.value).toBe('ready')
  })

  it('connects a web socket again', async () => {
    const sockets: any[] = []

    vi.stubGlobal(
      'WebSocket',
      class {
        static OPEN = 1
        readyState = 0
        sent: string[] = []
        listeners: Record<string, ((event: any) => void)[]> = {}

        constructor(public url: string) {
          sockets.push(this)
        }
        addEventListener(name: string, listener: (event: any) => void) {
          ;(this.listeners[name] ??= []).push(listener)
        }
        send(text: string) {
          this.sent.push(text)
        }
        close() {
          this.emit('close', {})
        }
        emit(name: string, event: any) {
          this.listeners[name]?.forEach((listener) => listener(event))
          ;(this as any)[`on${name}`]?.(event)
        }
      },
    )

    const transport = createWebSocketTransport({ url: 'wss://example.com/doc', maxDelay: 10 })
    const received = vi.fn()
    const connected = vi.fn()

    transport.onConnect?.(connected)
    const stop = transport.subscribe(received)

    await vi.waitFor(() => expect(sockets).toHaveLength(1))
    sockets[0].readyState = 1
    sockets[0].emit('open', {})
    expect(connected).toHaveBeenCalledTimes(1)
    transport.send({ type: 'hello', from: 'me' })
    expect(sockets[0].sent).toEqual(['{"type":"hello","from":"me"}'])
    sockets[0].emit('message', { data: '{"type":"leave","from":"x"}' })
    sockets[0].emit('message', { data: 'broken' })
    expect(received).toHaveBeenCalledTimes(1)
    sockets[0].readyState = 3
    sockets[0].emit('close', {})
    await vi.waitFor(() => expect(sockets.length).toBeGreaterThan(1), 3000)
    stop()
  })
})

describe('audit log', () => {
  it('notices changed, removed and added entries', async () => {
    const log = createPdfAuditLog()
    const controller = await setup({ plugins: [log.plugin], user: { id: 'ada', name: 'Ada' } })

    controller.annotations.add(rectangle())
    controller.history.undo()

    const entries = await log.getEntries()

    expect(entries.map(({ type }) => type)).toEqual(
      expect.arrayContaining(['open', 'change', 'undo']),
    )
    expect(entries.at(-1)!.user?.name).toBe('Ada')
    expect(await verifyPdfAuditLog(entries)).toBeNull()
    expect(
      await verifyPdfAuditLog(entries.map((entry, i) => (i === 1 ? { ...entry, at: 'x' } : entry))),
    ).toBe(1)
    expect(await verifyPdfAuditLog(entries.filter((_, i) => i !== 1))).toBe(1)

    const next = createPdfAuditLog({ entries })

    await next.add({ type: 'print', at: new Date().toISOString() })
    expect(await verifyPdfAuditLog(await next.getEntries())).toBeNull()
  })
})

describe('server', () => {
  it('saves versions, and notices that somebody else was faster', async () => {
    const requests: Request[] = []
    let version = 1
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      const request = new Request(`http://localhost${url}`, init)

      requests.push(request)

      if (request.method === 'PUT') {
        if (request.headers.get('If-Match') && request.headers.get('If-Match') !== `"${version}"`) {
          return new Response(null, { status: 412 })
        }

        version += 1
      }

      return new Response(
        url.endsWith('versions') ? '[{"id":"1","createdAt":"2026-01-01"}]' : 'data',
        {
          headers: { ETag: `"${version}"` },
        },
      )
    })
    const server = createPdfServer({
      url: '/api/',
      headers: () => ({ Authorization: 'token' }),
      fetch: fetch as never,
    })
    const data = new Uint8Array([1, 2])

    expect(await server.load('a/b')).toHaveLength(4)
    expect(requests[0]!.url).toBe('http://localhost/api/a%2Fb')
    expect(requests[0]!.headers.get('Authorization')).toBe('token')
    await server.save('a/b', data, { comment: 'Änderung' })
    await server.save('a/b', data)
    version += 1
    await expect(server.save('a/b', data)).rejects.toMatchObject({ code: 'conflict' })
    await server.save('a/b', data, { force: true })
    expect(await server.getVersions('a/b')).toHaveLength(1)
  })

  it('converts files, and explains errors', async () => {
    const fetch = vi.fn(async () => new Response('%PDF'))
    const converter = createPdfConverter({ url: '/convert', fetch: fetch as never })

    expect(await (await converter.convert(new Blob(['x']), { to: 'pdf' })).text()).toBe('%PDF')
    expect(fetch).toHaveBeenCalledWith(
      '/convert?to=pdf',
      expect.objectContaining({ method: 'POST' }),
    )
    fetch.mockResolvedValue(new Response(null, { status: 403 }))
    await expect(converter.convert(new Blob(['x']), { to: 'pdf' })).rejects.toMatchObject({
      code: 'permission-denied',
    })
    fetch.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(converter.convert(new Blob(['x']), { to: 'pdf' })).rejects.toMatchObject({
      code: 'network',
    })
  })

  it('saves on its own, and tries again after an error', async () => {
    const save = vi
      .fn<(data: Uint8Array) => Promise<void>>()
      .mockRejectedValueOnce(new PdfError('network'))
      .mockResolvedValue()
    const autosave = createPdfAutosave({ save, delay: 5 })
    const controller = await setup({ plugins: [autosave.plugin] })

    controller.annotations.add(rectangle())
    expect(autosave.status.value).toBe('pending')
    await vi.waitFor(() => expect(autosave.status.value).toBe('saved'))
    expect(save).toHaveBeenCalledTimes(2)
    expect(controller.isDirty.value).toBe(false)
  })

  it('ignores a save that completes after switching documents', async () => {
    const pending = Promise.withResolvers<void>()
    const save = vi.fn(() => pending.promise)
    const autosave = createPdfAutosave({ save })
    const controller = await setup({ plugins: [autosave.plugin] })

    controller.annotations.add(rectangle())
    const saving = autosave.flush()
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce())
    await controller.open(await createPdf(['Replacement']))
    pending.resolve()
    await saving
    expect(controller.isDirty.value).toBe(false)
    expect(autosave.status.value).toBe('idle')
  })

  it('does not overwrite a conflict', async () => {
    const save = vi.fn().mockRejectedValue(new PdfError('conflict'))
    const autosave = createPdfAutosave({ save, delay: 1 })
    const controller = await setup({ plugins: [autosave.plugin] })

    controller.annotations.add(rectangle())
    await vi.waitFor(() => expect(autosave.status.value).toBe('error'))
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(save).toHaveBeenCalledTimes(1)
    expect(controller.isDirty.value).toBe(true)
  })
})

describe('loading', () => {
  it('keeps the latest document when a previous engine ignores cancellation', async () => {
    const stale = await engine.open({ data: await createPdf(['Old']) })
    const destroy = vi.spyOn(stale, 'destroy')
    const pending = Promise.withResolvers<typeof stale>()
    const open = vi.fn(engine.open).mockReturnValueOnce(pending.promise)
    const controller = usePdfViewer({ engine: { open } })
    const first = controller.open('/old.pdf')

    await vi.waitFor(() => expect(open).toHaveBeenCalledOnce())
    expect(await controller.open(await createPdf(['New']))).toBe(true)
    const current = controller.core.file.value
    pending.resolve(stale)
    expect(await first).toBe(false)
    expect(destroy).toHaveBeenCalledOnce()
    expect(controller.core.file.value).toBe(current)
    await controller.close()
  })

  it('checks direct permission callbacks and reactive policy getters', async () => {
    const controller = await setup({ permissions: (permission) => permission !== 'download' })
    await expect(controller.output.save()).rejects.toMatchObject({ code: 'permission-denied' })
    expect(controller.can('print')).toBe(true)
    const other = await setup({ permissions: () => ({ print: false }) })
    expect(other.can('print')).toBe(false)
  })

  it('reads streams, blobs and buffers, and stops at the largest size', async () => {
    const data = await createPdf(['Hello'])

    for (const source of [
      new Blob([data as never]),
      data.slice().buffer,
      new Blob([data as never]).stream(),
    ]) {
      expect((await setup({}, source as never)).pageList.value).toHaveLength(1)
    }

    const scope = effectScope()
    const controller = scope.run(() => usePdfViewer({ engine, maxFileSize: 100 }))!

    scopes.push(scope)
    expect(await controller.open(new Blob([data as never]).stream() as never)).toBe(false)
    expect(controller.error.value?.code).toBe('too-large')
  })

  it('cancels a pending stream and releases the reader when closed', async () => {
    const cancel = vi.fn()
    const stream = new ReadableStream<Uint8Array>({ cancel })
    const controller = usePdfViewer({ engine })
    const opening = controller.open(stream)

    expect(stream.locked).toBe(true)
    await controller.close()
    expect(await opening).toBe(false)
    expect(cancel).toHaveBeenCalledOnce()
    expect(stream.locked).toBe(false)
    expect(controller.status.value).toBe('empty')
  })

  it('survives damaged files', async () => {
    const data = await createPdf(['Hello'])
    const variants = [
      new Uint8Array(0),
      data.slice(0, 200),
      data.slice(0, data.length - 300),
      data.map((byte, index) => (index % 97 === 0 ? 0 : byte)),
      new TextEncoder().encode('%PDF-1.7\n%%EOF'),
    ]

    for (const variant of variants) {
      const scope = effectScope()
      const controller = scope.run(() => usePdfViewer({ engine }))!

      scopes.push(scope)
      await controller.open(variant)
      expect(['ready', 'error']).toContain(controller.status.value)
    }
  })

  it('stops loading when another document is opened', async () => {
    const scope = effectScope()
    const controller = scope.run(() => usePdfViewer({ engine }))!

    scopes.push(scope)

    const first = controller.open(await createPdf(['One', 'Two']))
    const second = controller.open(await createPdf(['Three']))

    await Promise.all([first, second])
    expect(controller.pageList.value).toHaveLength(1)
    expect(controller.status.value).toBe('ready')
  })
})
