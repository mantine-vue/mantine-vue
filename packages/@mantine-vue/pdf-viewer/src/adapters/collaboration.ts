import { readonly, ref, shallowRef, watch } from 'vue'
import type { PdfController, PdfPlugin } from '../composables/use-pdf-viewer'
import { createId, fromBase64, toBase64 } from '../core/utils'
import type { PdfChangeSet, PdfUser } from '../types'

/** Position in the order of all changes. The id of the client decides between equal numbers. */
export type PdfChangeStamp = [clock: number, clientId: string]

/** New value of one entry of the document, such as one annotation. */
export interface PdfOperation {
  key: string
  stamp: PdfChangeStamp

  /** `null` removes what the file contains. Missing for entries that go back to it. */
  value?: unknown
}

export interface PdfPresence {
  clientId: string
  user?: PdfUser

  /** Page that is visible, starting at `0`. */
  pageIndex: number

  /** Ids of the selected annotations. */
  selection: string[]
}

/** Everything clients send to each other. Can be converted to JSON. */
export type PdfCollaborationMessage =
  | { type: 'hello'; from: string }
  | { type: 'operations'; from: string; operations: PdfOperation[] }
  | { type: 'file'; from: string; key: string; data: string }
  | { type: 'presence'; from: string; presence: PdfPresence }
  | { type: 'leave'; from: string }

/** Connection to the other users of one document. */
export interface PdfCollaborationTransport {
  /** Sends a message to all others. */
  send: (message: PdfCollaborationMessage) => void

  /** Messages of all others. Messages may arrive twice and in any order. */
  subscribe: (listener: (message: PdfCollaborationMessage) => void) => () => void

  /** Called after each connection, also when it was interrupted. */
  onConnect?: (listener: () => void) => () => void
}

export interface PdfCollaborationOptions {
  transport: PdfCollaborationTransport

  /** Changes that a server stored, applied when the document is open. */
  load?: () => PdfOperation[] | Promise<PdfOperation[]>

  /**
   * Transfers files that were added to the document. They are sent through the connection as
   * base64 by default, which is only suitable for small files.
   */
  files?: {
    upload: (key: string, data: Uint8Array) => Promise<void>
    download: (key: string) => Promise<Uint8Array>
  }

  /**
   * Milliseconds between two messages about the page and the selection of the user.
   *
   * @default 200
   */
  presenceDelay?: number
}

const COLLECTIONS = ['annotations', 'fields', 'values', 'attachments'] as const
/** `protection` is missing on purpose, since it contains passwords. */
const VALUES = ['source', 'pages', 'outline', 'metadata', 'decorations'] as const
const HEARTBEAT = 10_000
const TIMEOUT = 3 * HEARTBEAT

const isNewer = (a: PdfChangeStamp, b: PdfChangeStamp | undefined) =>
  !b || a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])

const isOperation = (value: any): value is PdfOperation => {
  if (typeof value?.key !== 'string' || !Array.isArray(value.stamp)) {
    return false
  }

  const [clock, clientId] = value.stamp
  const [collection, id] = splitKey(value.key)

  return (
    Number.isSafeInteger(clock) &&
    typeof clientId === 'string' &&
    id !== '__proto__' &&
    (id === undefined
      ? VALUES.includes(collection as 'pages')
      : COLLECTIONS.includes(collection as 'fields'))
  )
}

function splitKey(key: string): [collection: string, id?: string] {
  const separator = key.indexOf('/')

  return separator === -1 ? [key] : [key.slice(0, separator), key.slice(separator + 1)]
}

/** Splits a change into one operation for each entry. */
export function toOperations(change: PdfChangeSet, stamp: PdfChangeStamp): PdfOperation[] {
  return [
    ...COLLECTIONS.flatMap((name) => [
      ...Object.entries(change[name]?.set ?? {}).map(([id, value]) => ({
        key: `${name}/${id}`,
        stamp,
        value: value as unknown,
      })),
      ...(change[name]?.unset ?? []).map((id) => ({ key: `${name}/${id}`, stamp })),
    ]),
    ...VALUES.filter((name) => name in change).map((name) => ({
      key: name,
      stamp,
      value: change[name] as unknown,
    })),
  ]
}

export function fromOperations(operations: readonly PdfOperation[]): PdfChangeSet {
  const change: any = {}

  for (const { key, value } of operations) {
    const [name, id] = splitKey(key)

    if (id === undefined) {
      change[name] = value
    } else {
      change[name] ??= {}

      if (value === undefined) {
        ;(change[name].unset ??= []).push(id)
      } else {
        ;(change[name].set ??= {})[id] = value
      }
    }
  }

  return change
}

/**
 * Shares changes with other users while they work on the same document. The last change of each
 * annotation, field and page list wins, on all clients in the same way.
 *
 * Every client applies what it receives. A server has to check who may join and change what.
 */
export function createPdfCollaboration(options: PdfCollaborationOptions) {
  const { transport, files, presenceDelay = 200 } = options
  const clientId = createId('client')
  /** The latest operation of each entry, which is all that somebody who joins has to know. */
  const operations = new Map<string, PdfOperation>()
  const seen = new Map<string, { presence: PdfPresence; at: number }>()
  const peers = shallowRef<PdfPresence[]>([])
  const isConnected = ref(!transport.onConnect)
  const received = new Map<string, Uint8Array>()
  const waiting = new Map<string, ((data: Uint8Array) => void)[]>()
  const sent = new Set<string>()
  let clock = 0

  const updatePeers = () => {
    peers.value = [...seen.values()].map(({ presence }) => presence)
  }

  function setup(controller: PdfController) {
    const { core } = controller
    let isReady = false
    let early: PdfOperation[] = []
    let queue: Promise<unknown> = Promise.resolve()
    let presenceTimer: ReturnType<typeof setTimeout> | undefined

    const send = (message: PdfCollaborationMessage) => {
      try {
        transport.send(message)
      } catch (error) {
        core.fail(error)
      }
    }

    /** Changes are applied one after the other, since some of them load a file first. */
    const enqueue = (task: () => Promise<void>) => {
      queue = queue.then(task).catch(core.fail)

      return queue
    }

    async function sendFiles(change: PdfChangeSet) {
      const keys = new Set([change.source, ...(change.pages ?? []).map(({ source }) => source)])

      for (const key of keys) {
        const file = key ? core.files.get(key) : undefined

        if (!key || key === 'original' || !file || sent.has(key)) {
          continue
        }

        sent.add(key)

        const data = await file.document.getData()

        if (files) {
          await files.upload(key, data)
        } else {
          send({ type: 'file', from: clientId, key, data: toBase64(data) })
        }
      }
    }

    function apply(incoming: readonly PdfOperation[]) {
      if (!isReady) {
        early.push(...incoming)
        return
      }

      const next = incoming.filter((operation) => {
        if (
          !isOperation(operation) ||
          !isNewer(operation.stamp, operations.get(operation.key)?.stamp)
        ) {
          return false
        }

        clock = Math.max(clock, operation.stamp[0])
        operations.set(operation.key, operation)

        return true
      })

      if (next.length > 0) {
        void enqueue(() =>
          controller.applyRemoteChange(fromOperations(next), () =>
            // The user may have changed the same entries while this change was waiting.
            fromOperations(next.filter((item) => operations.get(item.key) === item)),
          ),
        )
      }
    }

    function sendPresence() {
      clearTimeout(presenceTimer)
      presenceTimer = undefined

      if (isReady) {
        send({
          type: 'presence',
          from: clientId,
          presence: {
            clientId,
            user: controller.user.value,
            pageIndex: controller.view.pageIndex.value,
            selection: [...controller.annotations.selection.value],
          },
        })
      }
    }

    function join() {
      send({ type: 'hello', from: clientId })

      // Changes that were made without a connection.
      if (operations.size > 0) {
        send({ type: 'operations', from: clientId, operations: [...operations.values()] })
      }

      sendPresence()
    }

    core.hooks.resolveSource = (key) => {
      const known = received.get(key)

      if (known || files) {
        received.delete(key)

        return known ? Promise.resolve(known) : files!.download(key)
      }

      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`The file "${key}" of another user did not arrive.`)),
          30_000,
        )

        waiting.set(key, [
          ...(waiting.get(key) ?? []),
          (data) => {
            clearTimeout(timer)
            resolve(data)
          },
        ])
      })
    }

    function receive(message: PdfCollaborationMessage) {
      if (!message || message.from === clientId) {
        return
      }

      if (message.type === 'hello') {
        if (isReady) {
          sent.clear()
          void enqueue(() => sendFiles(core.state.value))
          send({ type: 'operations', from: clientId, operations: [...operations.values()] })
          sendPresence()
        }
      } else if (message.type === 'operations' && Array.isArray(message.operations)) {
        apply(message.operations)
      } else if (message.type === 'file' && typeof message.key === 'string') {
        if (core.files.has(message.key)) {
          return
        }

        let data: Uint8Array

        try {
          data = fromBase64(message.data)
        } catch {
          return
        }

        const listeners = waiting.get(message.key)

        if (listeners) {
          waiting.delete(message.key)
          listeners.forEach((listener) => listener(data))
        } else {
          received.set(message.key, data)
        }
      } else if (message.type === 'presence' && message.presence) {
        seen.set(message.from, {
          presence: { ...message.presence, clientId: message.from },
          at: Date.now(),
        })
        updatePeers()
      } else if (message.type === 'leave') {
        seen.delete(message.from)
        updatePeers()
      }
    }

    const start = async () => {
      operations.clear()
      received.clear()
      sent.clear()
      isReady = true

      const stored = await options.load?.()

      apply([...(stored ?? []), ...early.splice(0)])
      join()
    }

    const cleanup = [
      controller.on('open', () => void start().catch(core.fail)),
      controller.on('close', () => {
        isReady = false
        early = []
      }),
      controller.on('change', ({ change, origin }) => {
        if (origin === 'remote' || !isReady) {
          return
        }

        clock += 1

        const next = toOperations(change, [clock, clientId])

        if (next.length === 0) {
          return
        }

        next.forEach((operation) => operations.set(operation.key, operation))

        if (change.source !== undefined || change.pages) {
          // Files have to arrive before the pages that refer to them.
          void enqueue(async () => {
            await sendFiles(change)
            send({ type: 'operations', from: clientId, operations: next })
          })
        } else {
          send({ type: 'operations', from: clientId, operations: next })
        }
      }),
      transport.subscribe(receive),
      transport.onConnect?.(() => {
        isConnected.value = true

        if (isReady) {
          join()
        }
      }),
      watch([controller.view.pageIndex, controller.annotations.selection, controller.user], () => {
        presenceTimer ??= setTimeout(sendPresence, presenceDelay)
      }),
    ]
    const heartbeat = setInterval(() => {
      sendPresence()

      const oldest = Date.now() - TIMEOUT
      const { size } = seen

      seen.forEach(({ at }, from) => at < oldest && seen.delete(from))

      if (seen.size !== size) {
        updatePeers()
      }
    }, HEARTBEAT)

    return () => {
      clearInterval(heartbeat)
      clearTimeout(presenceTimer)
      cleanup.forEach((stop) => stop?.())

      if (isReady) {
        send({ type: 'leave', from: clientId })
      }

      seen.clear()
      updatePeers()
    }
  }

  const plugin: PdfPlugin = { name: 'collaboration', setup }

  return {
    /** Pass it to `plugins` of the viewer. */
    plugin,
    clientId,

    /** Other users who have the document open. */
    peers: readonly(peers) as Readonly<typeof peers>,
    isConnected: readonly(isConnected),

    /** All changes so far, for example to store them on a server. */
    getOperations: () => [...operations.values()],
  }
}

export type PdfCollaboration = ReturnType<typeof createPdfCollaboration>

/** Connects viewers in tabs and windows of the same browser. */
export function createBroadcastTransport(name: string): PdfCollaborationTransport {
  let channel: BroadcastChannel | null = null

  return {
    send: (message) => channel?.postMessage(message),
    subscribe(listener) {
      const current = new BroadcastChannel(`mantine-pdf:${name}`)

      channel = current
      const handler = (event: MessageEvent) => listener(event.data)

      current.addEventListener('message', handler)

      return () => {
        current.removeEventListener('message', handler)
        current.close()
      }
    },
  }
}

/** Connects viewers on the same page, for demos and tests. Each call of `connect` is one user. */
export function createMemoryHub() {
  const listeners = new Set<(message: PdfCollaborationMessage) => void>()

  return {
    connect(): PdfCollaborationTransport {
      let own: ((message: PdfCollaborationMessage) => void) | null = null

      return {
        send(message) {
          // A copy, as with a real connection.
          const text = JSON.stringify(message)

          listeners.forEach((listener) => listener !== own && listener(JSON.parse(text)))
        },
        subscribe(listener) {
          own = listener
          listeners.add(listener)

          return () => listeners.delete(listener)
        },
      }
    },
  }
}

export interface PdfWebSocketTransportOptions {
  /** Called for each connection, for example to add a new token to the address. */
  url: string | (() => string | Promise<string>)
  protocols?: string | string[]

  /**
   * Longest time in milliseconds between two attempts to connect.
   *
   * @default 15000
   */
  maxDelay?: number
}

/**
 * Connects to a server that passes each message on to the other users of the document. Messages
 * that cannot be sent are not lost, as all changes are sent again after each connection.
 */
export function createWebSocketTransport({
  url,
  protocols,
  maxDelay = 15_000,
}: PdfWebSocketTransportOptions): PdfCollaborationTransport {
  const listeners = new Set<(message: PdfCollaborationMessage) => void>()
  const connectListeners = new Set<() => void>()
  let socket: WebSocket | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  let isStopped = true

  const retry = () => {
    if (!isStopped) {
      attempts += 1
      timer = setTimeout(connect, Math.min(maxDelay, 500 * 2 ** Math.min(attempts, 10)))
    }
  }

  async function connect() {
    try {
      const address = typeof url === 'function' ? await url() : url

      if (isStopped) {
        return
      }

      const next = new WebSocket(address, protocols)

      socket = next
      next.addEventListener('open', () => {
        attempts = 0
        connectListeners.forEach((listener) => listener())
      })
      next.addEventListener('message', ({ data }) => {
        try {
          const message = JSON.parse(data)

          listeners.forEach((listener) => listener(message))
        } catch {
          // Not a message of a viewer.
        }
      })
      next.addEventListener('close', () => {
        if (socket === next) {
          socket = null
          retry()
        }
      })
    } catch {
      retry()
    }
  }

  return {
    send(message) {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message))
      }
    },
    subscribe(listener) {
      listeners.add(listener)

      if (isStopped) {
        isStopped = false
        void connect()
      }

      return () => {
        listeners.delete(listener)

        if (listeners.size === 0) {
          isStopped = true
          clearTimeout(timer)
          socket?.close()
          socket = null
        }
      }
    },
    onConnect(listener) {
      connectListeners.add(listener)

      return () => connectListeners.delete(listener)
    },
  }
}
