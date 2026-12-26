import {
  computed,
  onScopeDispose,
  getCurrentScope,
  ref,
  shallowReactive,
  shallowRef,
  toValue,
  unref,
  type MaybeRefOrGetter,
} from 'vue'
import { createEmitter } from '../core/emitter'
import { getPageGeometry } from '../core/pages'
import { isPermitted } from '../core/permissions'
import {
  applyChange,
  createDocumentState,
  diffStates,
  isEmptyChange,
  pushHistory,
  type PdfHistoryState,
} from '../core/state'
import { createId, getSafeFileName, isAbortError, throwIfAborted } from '../core/utils'
import { createLibPdfProcessor } from '../engine/libpdf'
import { createPdfJsEngine } from '../engine/pdfjs'
import type {
  PdfContentEngine,
  PdfFontSource,
  PdfInspection,
  PdfOcrEngine,
  PdfPageAnnotations,
  PdfProcessor,
  PdfProcessorSource,
  PdfRenderDocument,
  PdfRenderEngine,
  PdfWriteOptions,
} from '../engine/types'
import {
  PdfError,
  type PdfActivity,
  type PdfAnnotation,
  type PdfChangeSet,
  type PdfDocumentPermissions,
  type PdfDocumentState,
  type PdfMetadata,
  type PdfOutlineItem,
  type PdfPage,
  type PdfPageInfo,
  type PdfPermission,
  type PdfPermissions,
  type PdfSource,
  type PdfUrlSource,
  type PdfUser,
} from '../types'

export type PdfStatus = 'empty' | 'loading' | 'ready' | 'error'

export interface PdfChangeEvent {
  /** What was done, such as `annotation:add`. */
  type: string
  change: PdfChangeSet
  state: PdfDocumentState

  /** `remote` for changes of other users, `history` for undo and redo. */
  origin: 'local' | 'remote' | 'history'
}

export interface PdfViewerEvents {
  open: { name: string; pageCount: number }
  close: undefined
  change: PdfChangeEvent
  activity: PdfActivity
  error: PdfError

  /** Something worth telling the user, announced to screen readers. */
  notice: { message: string; kind: 'info' | 'success' | 'error' }
  save: { data: Uint8Array; name: string }

  /** A button of the form was pressed. Scripts of the document do not run. */
  fieldClick: { name: string }
}

export interface PdfCoreOptions {
  /** User that annotations, comments and signatures belong to. */
  user?: MaybeRefOrGetter<PdfUser | undefined>

  /** What the user may do. The restrictions of the file apply as well. */
  permissions?: MaybeRefOrGetter<PdfPermissions | undefined>
  readOnly?: MaybeRefOrGetter<boolean | undefined>

  /** Draws pages. PDF.js by default. */
  engine?: PdfRenderEngine

  /** Reads and writes files. LibPDF by default. */
  processor?: PdfProcessor

  /** Edits and redacts the content of pages, see `createPdfiumEngine`. */
  contentEngine?: PdfContentEngine

  /** Recognizes text on scanned pages, see `createTesseractOcr`. */
  ocr?: PdfOcrEngine

  /** Fonts for text outside of the Latin alphabet. */
  fonts?: PdfFontSource

  /**
   * Whether the restrictions of the file apply.
   *
   * @default true
   */
  enforceDocumentPermissions?: MaybeRefOrGetter<boolean | undefined>

  /**
   * Number of changes that can be undone.
   *
   * @default 100
   */
  historyLimit?: number

  /**
   * Largest file in bytes that is opened.
   */
  maxFileSize?: number

  /** Loads a file that a change of another user refers to. */
  resolveSource?: (key: string) => Promise<Uint8Array>
}

export interface PdfOpenRequest {
  /** Name of the file, used for downloads. */
  name?: string
  password?: string

  /** Changes to continue with, such as a draft. */
  state?: PdfDocumentState
}

/** What was read from a file. */
export interface PdfFile {
  key: string
  document: PdfRenderDocument
  infos: Map<number, PdfPageInfo>
  annotations: Map<number, PdfPageAnnotations>
  outline: PdfOutlineItem[] | null
  metadata: (PdfMetadata & { version?: string; fileSize?: number }) | null
  labels: string[] | null
  permissions: PdfDocumentPermissions | null
  inspection: PdfInspection | null
}

export const toError = (error: unknown): PdfError =>
  error instanceof PdfError
    ? error
    : new PdfError('failed', error instanceof Error ? error.message : String(error), {
        cause: error,
      })

const isUrlSource = (source: PdfSource): source is PdfUrlSource =>
  typeof source === 'object' && 'url' in source && !(source instanceof URL)

const getUrlName = (url: string) => {
  try {
    const path = new URL(url, 'http://localhost').pathname.split('/').pop() ?? ''

    return decodeURIComponent(path)
  } catch {
    return ''
  }
}

async function readStream(stream: ReadableStream<Uint8Array>, limit: number, signal: AbortSignal) {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let size = 0

  const cancel = () => void reader.cancel().catch(() => {})
  signal.addEventListener('abort', cancel, { once: true })
  try {
    for (;;) {
      const { done, value } = await reader.read()
      throwIfAborted(signal)
      if (done) break

      size += value.length
      if (size > limit) {
        cancel()
        throw new PdfError('too-large', 'The file is too large.')
      }
      chunks.push(value)
    }
  } finally {
    signal.removeEventListener('abort', cancel)
    reader.releaseLock()
  }

  const data = new Uint8Array(size)
  let offset = 0

  chunks.forEach((chunk) => {
    data.set(chunk, offset)
    offset += chunk.length
  })

  return data
}

/** Opens documents, and keeps their state and history. Everything else builds on it. */
export function createPdfCore(options: PdfCoreOptions) {
  const {
    engine = createPdfJsEngine(),
    processor = createLibPdfProcessor(),
    contentEngine,
    ocr,
    fonts,
    historyLimit = 100,
    maxFileSize = Infinity,
  } = options
  const events = createEmitter<PdfViewerEvents>()
  const status = ref<PdfStatus>('empty')
  const error = shallowRef<PdfError | null>(null)
  const progress = ref<number | null>(null)
  const name = ref('')
  const state = shallowRef<PdfDocumentState>(createDocumentState())
  const saved = shallowRef(state.value)
  const history = shallowRef<PdfHistoryState>({ undo: [], redo: [] })
  const files = shallowReactive(new Map<string, PdfFile>())

  /** Increased when something about a file was read, since maps inside are not reactive. */
  const revision = ref(0)
  /** Increased when all pages have to be drawn again. */
  const renderKey = ref(0)
  const busy = ref<string | null>(null)
  const passwordRequest = shallowRef<{
    reason: 'required' | 'incorrect'
    submit: (password: string) => void
    cancel: () => void
  } | null>(null)
  /** Completes what is written with what other modules know. */
  const hooks: {
    beforeWrite?: () => Promise<Partial<PdfWriteOptions>>
    resolveSource?: (key: string) => Promise<Uint8Array>
  } = {}
  let session = new AbortController()

  const user = computed(() => toValue(options.user))
  const readOnly = computed(() => !!toValue(options.readOnly))
  const file = computed(() =>
    state.value.source === null ? undefined : files.get(state.value.source),
  )
  const documentPermissions = computed(() => {
    void revision.value

    const current = file.value

    if (toValue(options.enforceDocumentPermissions) === false || current?.inspection?.isOwner) {
      return null
    }

    return current?.permissions ?? null
  })
  const pages = computed(() => state.value.pages)

  const getInfo = (page: PdfPage): PdfPageInfo | undefined => {
    const infos = page.source === null ? undefined : files.get(page.source)?.infos

    // Until it was read, a page is assumed to be like the first one.
    return infos?.get(page.index) ?? infos?.get(0)
  }

  const geometries = computed(() => {
    void revision.value

    return state.value.pages.map((page) => getPageGeometry(page, getInfo(page)))
  })
  const pageIndexes = computed(
    () => new Map(state.value.pages.map((page, index) => [page.id, index] as const)),
  )

  // A permission callback and a getter are both functions. Pass the actual
  // permission so a callback can decide, while getters return a policy.
  function resolvePermissions(
    permission: PdfPermission,
    annotation?: PdfAnnotation,
  ): PdfPermissions | undefined {
    const policy = unref(options.permissions)
    if (typeof policy !== 'function') {
      return policy
    }

    const result = policy(permission, annotation)
    return typeof result === 'boolean' ? { [permission]: result } : result
  }

  const can = (permission: PdfPermission, annotation?: PdfAnnotation) =>
    isPermitted(
      permission,
      {
        permissions: resolvePermissions(permission, annotation),
        readOnly: readOnly.value,
        document: documentPermissions.value,
      },
      annotation,
    )

  const log = (type: PdfActivity['type'], details: Partial<PdfActivity> = {}) =>
    events.emit('activity', {
      type,
      at: new Date().toISOString(),
      user: user.value,
      document: name.value || undefined,
      ...details,
    })

  const notify = (message: string, kind: 'info' | 'success' | 'error' = 'info') =>
    events.emit('notice', { message, kind })

  function assertCan(permission: PdfPermission, annotation?: PdfAnnotation) {
    if (!can(permission, annotation)) {
      log('denied', { detail: permission })

      throw new PdfError('permission-denied', `The permission "${permission}" is missing.`)
    }
  }

  /** Reports an error that nobody else handles. */
  function fail(reason: unknown) {
    if (isAbortError(reason)) {
      return
    }

    events.emit('error', toError(reason))
  }

  /** Runs a long task while the interface shows that it is busy. */
  async function run<T>(label: string, task: () => Promise<T>): Promise<T> {
    busy.value = label

    try {
      return await task()
    } finally {
      busy.value = null
    }
  }

  async function readSource(source: PdfSource, signal: AbortSignal) {
    throwIfAborted(signal)
    if (typeof source === 'string' || source instanceof URL) {
      return { url: String(source), name: getUrlName(String(source)) }
    }

    if (isUrlSource(source)) {
      return {
        url: String(source.url),
        headers: source.headers,
        withCredentials: source.withCredentials,
        name: source.name ?? getUrlName(String(source.url)),
      }
    }

    if (source instanceof Blob) {
      if (source.size > maxFileSize) {
        throw new PdfError('too-large', 'The file is too large.')
      }

      return {
        data: new Uint8Array(await source.arrayBuffer()),
        name: 'name' in source ? String(source.name) : '',
      }
    }

    if (source instanceof ReadableStream) {
      return { data: await readStream(source, maxFileSize, signal), name: '' }
    }

    if (source.byteLength > maxFileSize) {
      throw new PdfError('too-large', 'The file is too large.')
    }

    // The engine may transfer the buffer to a worker. Keep the caller's bytes intact.
    return {
      data:
        source instanceof ArrayBuffer ? new Uint8Array(source.slice(0)) : new Uint8Array(source),
      name: '',
    }
  }

  async function register(
    key: string,
    document: PdfRenderDocument,
    signal: AbortSignal,
  ): Promise<PdfFile> {
    try {
      throwIfAborted(signal)
      const entry: PdfFile = {
        key,
        document,
        infos: new Map([[0, await document.getPageInfo(0)]]),
        annotations: new Map(),
        outline: null,
        metadata: null,
        labels: null,
        permissions: null,
        inspection: null,
      }

      ;[entry.labels, entry.permissions] = await Promise.all([
        document.getPageLabels().catch(() => null),
        document.getPermissions().catch(() => null),
      ])
      throwIfAborted(signal)
      files.set(key, entry)

      return entry
    } catch (error) {
      await document.destroy().catch(() => {})
      throw error
    }
  }

  /** Sizes of all pages are read in the background, in steps that leave room for rendering. */
  async function readSizes(entry: PdfFile) {
    const { document, infos, key } = entry

    for (let start = 0; start < document.pageCount; start += 50) {
      const indexes = Array.from(
        { length: Math.min(50, document.pageCount - start) },
        (_, offset) => start + offset,
      ).filter((index) => !infos.has(index))

      try {
        const found = await Promise.all(indexes.map((index) => document.getPageInfo(index)))

        if (files.get(key) !== entry) {
          return
        }

        const first = infos.get(0)!
        const hasOther = found.some(
          ({ box, rotation }) =>
            rotation !== first.rotation ||
            box.width !== first.box.width ||
            box.height !== first.box.height ||
            box.x !== first.box.x ||
            box.y !== first.box.y,
        )

        found.forEach((info, offset) => infos.set(indexes[offset]!, info))

        if (hasOther) {
          revision.value += 1
        }
      } catch {
        // The page itself reports the error when it is shown.
        return
      }
    }
  }

  const createPages = (entry: PdfFile, indexes?: number[], prefix = entry.key): PdfPage[] =>
    (indexes ?? Array.from({ length: entry.document.pageCount }, (_, index) => index)).map(
      (index) => ({
        id: `${prefix}:${index}`,
        source: entry.key,
        index,
        rotation: 0,
        ...(entry.labels?.[index] && entry.labels[index] !== String(index + 1)
          ? { label: entry.labels[index] }
          : undefined),
      }),
    )

  /** Opens a file without making it the current document. */
  async function loadFile(
    source: PdfSource,
    {
      password,
      signal: parent = session.signal,
      key = createId('file'),
    }: { password?: string; signal?: AbortSignal; key?: string } = {},
  ) {
    const { name: fileName, ...content } = await readSource(source, parent)
    throwIfAborted(parent)
    const limit = new AbortController()
    const signal = AbortSignal.any([parent, limit.signal])
    let cancelPassword: (() => void) | undefined

    try {
      const document = await engine.open(
        { ...content, password },
        {
          signal,
          onProgress({ loaded, total }) {
            if (signal.aborted) return
            if (loaded > maxFileSize || (total ?? 0) > maxFileSize) {
              limit.abort(new PdfError('too-large', 'The file is too large.'))
              return
            }

            progress.value = total ? Math.min(1, loaded / total) : null
          },
          onPassword: (reason) =>
            new Promise((resolve) => {
              if (signal.aborted) {
                resolve(null)
                return
              }
              const cancel = () => finish(null)
              const finish = (value: string | null) => {
                signal.removeEventListener('abort', cancel)
                if (passwordRequest.value?.submit === finish) passwordRequest.value = null
                resolve(value)
              }

              passwordRequest.value = {
                reason,
                submit: finish,
                cancel,
              }
              cancelPassword = cancel
              signal.addEventListener('abort', cancel, { once: true })
            }),
        },
      )

      return { entry: await register(key, document, signal), name: fileName }
    } catch (reason) {
      throwIfAborted(signal)
      throw reason
    } finally {
      cancelPassword?.()
    }
  }

  async function dropFiles(keep: ReadonlySet<string> = new Set()) {
    const dropped = [...files.values()].filter(({ key }) => !keep.has(key))

    dropped.forEach(({ key }) => files.delete(key))
    await Promise.all(dropped.map(({ document }) => document.destroy().catch(() => {})))
  }

  async function close() {
    session.abort()
    session = new AbortController()
    // Each document reuses the same source key, including in the canvas cache.
    renderKey.value += 1

    const wasOpen = status.value !== 'empty'

    status.value = 'empty'
    error.value = null
    progress.value = null
    state.value = createDocumentState()
    saved.value = state.value
    history.value = { undo: [], redo: [] }

    if (wasOpen) {
      log('close')
      events.emit('close', undefined)
    }

    name.value = ''
    baked = null
    await dropFiles()
  }

  async function open(source: PdfSource, request: PdfOpenRequest = {}): Promise<boolean> {
    // close detaches the previous files synchronously. Destruction can finish in parallel.
    void close()
    const current = session
    status.value = 'loading'

    try {
      const { entry, name: fileName } = await loadFile(source, {
        password: request.password,
        signal: current.signal,
        key: 'original',
      })

      if (current.signal.aborted) {
        return false
      }

      name.value = getSafeFileName(request.name ?? fileName, 'document.pdf')
      state.value = createDocumentState({ source: entry.key, pages: createPages(entry) })
      saved.value = state.value

      if (request.state) {
        await adoptState(request.state)
        throwIfAborted(current.signal)
      }

      status.value = 'ready'
      progress.value = null
      void readSizes(entry)
      log('open')
      events.emit('open', { name: name.value, pageCount: entry.document.pageCount })

      return true
    } catch (reason) {
      if (session !== current || current.signal.aborted) {
        return false
      }

      status.value = 'error'
      progress.value = null
      error.value = toError(reason)
      events.emit('error', error.value)

      return false
    }
  }

  /** Starts a document without a file. */
  async function create(
    page: { width: number; height: number } = { width: 595.28, height: 841.89 },
  ) {
    void close()
    name.value = 'document.pdf'
    state.value = createDocumentState({
      pages: [{ id: createId('page'), source: null, index: 0, rotation: 0, size: page }],
    })
    saved.value = createDocumentState()
    status.value = 'ready'
    log('open', { detail: 'new' })
    events.emit('open', { name: name.value, pageCount: 1 })
  }

  /** Loads the files that pages refer to. */
  async function loadSources(next: Pick<PdfDocumentState, 'source' | 'pages'>) {
    const missing = new Set(
      [next.source, ...next.pages.map(({ source }) => source)].filter(
        (key): key is string => key !== null && !files.has(key),
      ),
    )

    for (const key of missing) {
      const resolveSource = hooks.resolveSource ?? options.resolveSource

      if (!resolveSource) {
        throw new PdfError('failed', `The file "${key}" of a change is missing.`)
      }

      const { signal } = session
      const { entry } = await loadFile(await resolveSource(key), { key, signal })

      void readSizes(entry)
    }
  }

  async function adoptState(next: PdfDocumentState) {
    const { signal } = session
    await loadSources(next)
    throwIfAborted(signal)
    state.value = next
  }

  function commit(
    type: string,
    next: PdfDocumentState,
    {
      mergeKey,
      activity,
      withoutHistory,
    }: {
      mergeKey?: string
      activity?: Partial<PdfActivity> | false
      withoutHistory?: boolean
    } = {},
  ) {
    const before = state.value
    const change = diffStates(before, next)

    if (isEmptyChange(change)) {
      return
    }

    if (!withoutHistory) {
      history.value = pushHistory(history.value, type, before, next, {
        limit: historyLimit,
        mergeKey,
      })
    }

    state.value = next
    events.emit('change', { type, change, state: next, origin: 'local' })

    if (activity !== false) {
      log('change', { detail: type, ...activity })
    }
  }

  const update = (
    type: string,
    changes: Partial<PdfDocumentState>,
    settings?: Parameters<typeof commit>[2],
  ) => commit(type, { ...state.value, ...changes }, settings)

  function travel(from: 'undo' | 'redo') {
    const entry = history.value[from].at(-1)

    if (!entry || readOnly.value) {
      return false
    }

    const to = from === 'undo' ? 'redo' : 'undo'
    const change = entry[from]

    history.value = {
      [from]: history.value[from].slice(0, -1),
      [to]: [...history.value[to], entry],
    } as unknown as PdfHistoryState
    state.value = applyChange(state.value, change)
    events.emit('change', { type: entry.label, change, state: state.value, origin: 'history' })
    log(from, { detail: entry.label })

    return true
  }

  /**
   * Applies a change of another user. It cannot be undone here.
   *
   * Loading files takes time, in which the user may change the same thing. `getLatest` returns
   * what is left of the change right before it is applied.
   */
  async function applyRemoteChange(change: PdfChangeSet, getLatest = () => change) {
    if (change.source !== undefined || change.pages) {
      const { signal } = session
      await loadSources(applyChange(state.value, change))
      throwIfAborted(signal)
    }

    const latest = getLatest()

    if (isEmptyChange(latest)) {
      return
    }

    state.value = applyChange(state.value, latest)
    events.emit('change', { type: 'remote', change: latest, state: state.value, origin: 'remote' })
  }

  async function getSources(): Promise<Record<string, PdfProcessorSource>> {
    const { source, pages: list } = state.value
    const keys = new Set([source, ...list.map((page) => page.source)])
    const result: Record<string, PdfProcessorSource> = {}

    for (const key of keys) {
      const entry = key === null ? undefined : files.get(key)

      if (entry) {
        result[key!] = {
          data: await entry.document.getData(),
          password: entry.document.getPassword(),
        }
      }
    }

    return result
  }

  async function write(settings: Partial<PdfWriteOptions> = {}): Promise<Uint8Array> {
    const { signal } = session
    const sources = await getSources()
    throwIfAborted(signal)
    const fields = await hooks.beforeWrite?.()
    throwIfAborted(signal)
    const result = await processor.write({
      sources,
      state: state.value,
      fonts,
      title: state.value.metadata?.title ?? file.value?.metadata?.title ?? name.value,
      ...fields,
      ...settings,
    })
    throwIfAborted(signal)
    return result
  }

  /** Reads details that only the processor knows. */
  async function inspect(): Promise<PdfInspection | null> {
    const entry = file.value

    if (!entry) {
      return null
    }

    if (!entry.inspection) {
      entry.inspection = await processor.inspect({
        data: await entry.document.getData(),
        password: entry.document.getPassword(),
      })
      revision.value += 1
    }

    return entry.inspection
  }

  /**
   * Makes a new file the base of the document. All changes are part of it, so that the state
   * starts over. The pages keep their ids.
   */
  async function rebase(
    data: Uint8Array,
    type: string,
    {
      keepHistory = true,
      password,
      ...changes
    }: { keepHistory?: boolean; password?: string } & Partial<PdfDocumentState> = {},
  ) {
    const { signal } = session
    const previous = state.value
    const { pages: before, protection } = previous
    const document = await engine.open({ data: data.slice(), password })
    const entry = await register(createId('file'), document, signal)
    throwIfAborted(signal)
    if (state.value !== previous) {
      files.delete(entry.key)
      await document.destroy()
      throw new PdfError('failed', 'The document changed while it was processed.')
    }
    const next = createDocumentState({
      source: entry.key,
      pages: before.map((page, index) => ({
        id: page.id,
        source: entry.key,
        index,
        rotation: 0,
        ...(page.label ? { label: page.label } : undefined),
      })),
      protection,
      ...changes,
    })

    if (keepHistory) {
      commit(type, next, { activity: false })
    } else {
      history.value = { undo: [], redo: [] }
      commit(type, next, { activity: false, withoutHistory: true })
      await dropFiles(new Set([entry.key]))
    }

    await readSizes(entry)
    revision.value += 1
  }

  /**
   * The document with all changes as a file without protection, and the protection that has to
   * be set again afterwards.
   */
  let baked: { state: PdfDocumentState; data: Uint8Array } | null = null

  async function bake(): Promise<{ data: Uint8Array; protection: PdfDocumentState['protection'] }> {
    const current = state.value
    let { protection } = current

    if (protection === null) {
      const password = file.value?.document.getPassword()
      const details = await inspect()

      if (details?.encrypted) {
        protection = { userPassword: password, permissions: details.permissions }
      }
    }

    if (baked?.state !== current) {
      baked = { state: current, data: await write({ withoutProtection: true }) }
    }

    return { data: baked.data, protection }
  }

  /** Changes the file itself, such as the content of its pages. */
  async function transform<T extends { data: Uint8Array }>(
    type: string,
    change: (data: Uint8Array) => Promise<T>,
    { keepHistory }: { keepHistory?: boolean } = {},
  ): Promise<T> {
    const before = state.value
    const { data, protection } = await bake()
    const result = await change(data)

    if (state.value !== before) {
      throw new PdfError('failed', 'The document changed while it was processed.')
    }

    await rebase(result.data, type, { keepHistory, protection })

    return result
  }

  const isDirty = computed(() => state.value !== saved.value)

  if (getCurrentScope()) {
    onScopeDispose(() => {
      session.abort()
      void dropFiles()
      events.clear()
      contentEngine?.destroy?.()
      ocr?.destroy?.()
    })
  }

  return {
    get signal() {
      return session.signal
    },
    options,
    engine,
    processor,
    contentEngine,
    ocr,
    events,
    status,
    error,
    progress,
    name,
    state,
    saved,
    history,
    files,
    file,
    revision,
    renderKey,
    busy,
    passwordRequest,
    user,
    readOnly,
    pages,
    geometries,
    pageIndexes,
    documentPermissions,
    isDirty,
    can,
    assertCan,
    log,
    notify,
    fail,
    run,
    getInfo,
    createPages,
    loadFile,
    readSizes,
    open,
    create,
    close,
    commit,
    update,
    undo: () => travel('undo'),
    redo: () => travel('redo'),
    applyRemoteChange,
    adoptState,
    getSources,
    write,
    inspect,
    rebase,
    bake,
    transform,
    hooks,
  }
}

export type PdfCore = ReturnType<typeof createPdfCore>
