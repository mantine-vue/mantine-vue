import {
  getCurrentInstance,
  getCurrentScope,
  onScopeDispose,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from 'vue'
import type { PdfDocumentState, PdfPermission, PdfSource } from '../types'
import { createPdfAnnotations } from './create-annotations'
import { createPdfContent } from './create-content'
import { createPdfCore, toError, type PdfCoreOptions, type PdfOpenRequest } from './create-core'
import { createPdfForms } from './create-forms'
import { createPdfOutput } from './create-output'
import { createPdfPages } from './create-pages'
import { createPdfSearch, createPdfText } from './create-search'
import { createPdfSecurity } from './create-security'
import { createPdfSignatures, type PdfSignaturesOptions } from './create-signatures'
import { createPdfSpeech } from './create-speech'
import { createPdfView, type PdfViewDefaults } from './create-view'

/** Object that a plugin adds to the controller. */
export interface PdfPlugin {
  name: string

  /** Called once. The returned function is called when the controller is destroyed. */
  setup: (controller: PdfController) => void | (() => void)
}

/** Keeps changes that were not saved, see `createIndexedDbDrafts`. */
export interface PdfDraftStorage {
  load: (key: string) => Promise<PdfDraft | null>
  save: (key: string, draft: PdfDraft) => Promise<void>
  remove: (key: string) => Promise<void>
}

export interface PdfDraft {
  savedAt: string
  state: PdfDocumentState

  /** Files that were added to the document or replaced it, by key. */
  files?: Record<string, Uint8Array>
}

export interface UsePdfViewerOptions extends PdfCoreOptions, PdfSignaturesOptions {
  /** Document to open. Another value opens another document. */
  source?: MaybeRefOrGetter<PdfSource | null | undefined>
  fileName?: MaybeRefOrGetter<string | undefined>
  password?: MaybeRefOrGetter<string | undefined>
  defaultView?: PdfViewDefaults
  isRtl?: () => boolean

  /** Keeps unsaved changes, so that they can be restored after a crash. */
  drafts?: PdfDraftStorage

  /**
   * Milliseconds without changes before a draft is saved.
   *
   * @default 1500
   */
  draftDelay?: number
  plugins?: PdfPlugin[]
}

/**
 * Opens and changes a PDF document. Use it without any component, or pass it to `PdfViewer` to
 * control the viewer from outside.
 */
export function usePdfViewer(options: UsePdfViewerOptions = {}) {
  const core = createPdfCore(options)
  const view = createPdfView(core, options.defaultView ?? {}, options.isRtl ?? (() => false))
  const annotations = createPdfAnnotations(core)
  const forms = createPdfForms(core, annotations)
  const pages = createPdfPages(core)
  const content = createPdfContent(core)
  const text = createPdfText(core)
  const search = createPdfSearch(core, text, {
    onActivate: (match) => view.goTo(match.pageIndex, { remember: false }),
  })
  const security = createPdfSecurity(core, annotations, text)
  const signatures = createPdfSignatures(core, annotations, forms, options)
  const output = createPdfOutput(core)
  const speech = createPdfSpeech(core, view, text)
  const { events } = core

  core.hooks.beforeWrite = async () => {
    await forms.load()

    return { fields: forms.fields.value }
  }

  let draftKey: string | null = null
  let draftTimer: ReturnType<typeof setTimeout> | undefined
  let pendingDraft: PdfDraft | null = null

  async function writeDraft() {
    clearTimeout(draftTimer)

    if (!options.drafts || !draftKey || !core.isDirty.value) {
      return
    }

    const { signal } = core
    const state = core.state.value
    const keys = new Set([state.source, ...state.pages.map(({ source }) => source)])

    keys.delete('original')
    keys.delete(null)

    try {
      const files: Record<string, Uint8Array> = {}

      for (const key of keys) {
        const file = core.files.get(key!)

        // Protected files are not written to the disk without their password.
        if (!file || file.document.getPassword() !== undefined) {
          return
        }

        files[key!] = await file.document.getData()
      }

      if (signal.aborted || core.state.value !== state || !core.isDirty.value) return
      await options.drafts.save(draftKey, {
        savedAt: new Date().toISOString(),
        // Keep the intent to remove protection, but never persist passwords.
        state: { ...state, protection: state.protection ? null : state.protection },
        files,
      })
    } catch (error) {
      core.fail(error)
    }
  }

  const removeDraft = async () => {
    clearTimeout(draftTimer)
    pendingDraft = null

    if (options.drafts && draftKey) {
      await options.drafts.remove(draftKey).catch(core.fail)
    }
  }

  events.on('change', () => {
    if (options.drafts) {
      clearTimeout(draftTimer)
      draftTimer = setTimeout(writeDraft, options.draftDelay ?? 1500)
    }
  })
  events.on('close', () => {
    clearTimeout(draftTimer)
    draftKey = null
    pendingDraft = null
  })
  events.on('save', () => {
    if (!core.isDirty.value) void removeDraft()
  })

  /** Draft of the document that is open, if there is one. */
  async function findDraft(): Promise<PdfDraft | null> {
    const file = core.file.value

    draftKey = file ? file.document.fingerprint : null
    const { signal } = core
    const draft =
      options.drafts && draftKey ? await options.drafts.load(draftKey).catch(() => null) : null

    if (signal.aborted) return null
    pendingDraft = draft
    return pendingDraft
  }

  /** Continues with the changes of a draft. */
  async function restoreDraft(draft = pendingDraft) {
    if (!draft) {
      return false
    }

    const { signal } = core
    for (const [key, data] of Object.entries(draft.files ?? {})) {
      if (!core.files.has(key)) {
        const { entry } = await core.loadFile(data, { key })

        if (signal.aborted) return false
        void core.readSizes(entry)
      }
    }

    const { state } = draft

    if (
      [state.source, ...state.pages.map(({ source }) => source)].some(
        (key) => key !== null && !core.files.has(key),
      )
    ) {
      return false
    }

    core.commit('draft:restore', draft.state)
    pendingDraft = null

    return true
  }

  const open = (source: PdfSource, request: PdfOpenRequest = {}) =>
    core.open(source, {
      name: toValue(options.fileName),
      password: toValue(options.password),
      ...request,
    })

  if (options.source !== undefined && typeof window !== 'undefined') {
    watch(
      () => toValue(options.source),
      (source) => {
        void (source ? open(source) : core.close())
      },
      { immediate: true },
    )
  }

  /** Runs a task, and shows what went wrong instead of throwing an error. */
  async function attempt<T>(task: () => T | Promise<T>): Promise<T | undefined> {
    try {
      return await task()
    } catch (error) {
      core.fail(error)

      return undefined
    }
  }

  const controller = {
    status: core.status,
    error: core.error,
    progress: core.progress,
    name: core.name,
    state: core.state,
    pageList: core.pages,
    pageCount: () => core.pages.value.length,
    busy: core.busy,
    isDirty: core.isDirty,
    readOnly: core.readOnly,
    user: core.user,
    passwordRequest: core.passwordRequest,

    open,
    create: core.create,
    close: core.close,
    can: (
      permission: PdfPermission,
      ...rest: Parameters<typeof core.can> extends [any, ...infer R] ? R : never
    ) => core.can(permission, ...rest),
    on: events.on,
    attempt,

    /** Accepts a change of another user, see `createPdfCollaboration`. */
    applyRemoteChange: core.applyRemoteChange,

    view,
    annotations,
    forms,
    pages,
    content,
    text,
    search,
    security,
    signatures,
    output,
    speech,
    history: {
      canUndo: () => core.history.value.undo.length > 0 && !core.readOnly.value,
      canRedo: () => core.history.value.redo.length > 0 && !core.readOnly.value,
      undo: core.undo,
      redo: core.redo,
      entries: core.history,
    },
    drafts: {
      find: findDraft,
      restore: restoreDraft,
      remove: removeDraft,
      save: writeDraft,
    },

    /** Everything below the public parts. May change between versions. */
    core,
  }
  // Server-rendered components never unmount to dispose plugin timers and connections.
  const isServer = typeof window === 'undefined' && getCurrentInstance() !== null
  const teardown = (isServer ? [] : (options.plugins ?? [])).map((plugin) => {
    try {
      return plugin.setup(controller)
    } catch (error) {
      events.emit('error', toError(error))

      return undefined
    }
  })

  void signatures.loadSaved()

  if (getCurrentScope()) {
    onScopeDispose(() => {
      clearTimeout(draftTimer)
      teardown.forEach((stop) => stop?.())
    })
  }

  return controller
}

export type PdfController = ReturnType<typeof usePdfViewer>
