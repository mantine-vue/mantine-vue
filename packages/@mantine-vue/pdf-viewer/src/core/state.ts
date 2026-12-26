import type { PdfChangeSet, PdfDocumentState } from '../types'

const COLLECTIONS = ['annotations', 'fields', 'values', 'attachments'] as const
const VALUES = ['source', 'pages', 'outline', 'metadata', 'decorations', 'protection'] as const

export const createDocumentState = (state: Partial<PdfDocumentState> = {}): PdfDocumentState => ({
  source: null,
  pages: [],
  annotations: {},
  fields: {},
  values: {},
  outline: null,
  metadata: null,
  decorations: [],
  attachments: {},
  protection: null,
  ...state,
})

/** Changes that lead from one state to another. States are compared by identity. */
export function diffStates(from: PdfDocumentState, to: PdfDocumentState): PdfChangeSet {
  const change: PdfChangeSet = {}

  for (const key of COLLECTIONS) {
    const before: Record<string, any> = from[key]
    const after: Record<string, any> = to[key]

    if (before === after) {
      continue
    }

    const set = Object.fromEntries(
      Object.entries(after).filter(([id, value]) => !(id in before) || before[id] !== value),
    )
    const unset = Object.keys(before).filter((id) => !(id in after))

    if (Object.keys(set).length > 0 || unset.length > 0) {
      change[key] = {
        ...(Object.keys(set).length > 0 ? { set } : undefined),
        ...(unset.length > 0 ? { unset } : undefined),
      } as any
    }
  }

  for (const key of VALUES) {
    if (from[key] !== to[key]) {
      ;(change as any)[key] = to[key]
    }
  }

  return change
}

export const isEmptyChange = (change: PdfChangeSet) => Object.keys(change).length === 0

export function applyChange(state: PdfDocumentState, change: PdfChangeSet): PdfDocumentState {
  const next: any = { ...state }

  for (const key of COLLECTIONS) {
    const collection = change[key]

    if (collection) {
      const value: Record<string, unknown> = { ...state[key], ...collection.set }

      collection.unset?.forEach((id) => delete value[id])
      next[key] = value
    }
  }

  for (const key of VALUES) {
    if (key in change) {
      next[key] = change[key]
    }
  }

  return next
}

export interface PdfHistoryEntry {
  label: string
  undo: PdfChangeSet
  redo: PdfChangeSet

  /** Entries with the same key that follow each other are merged, such as steps of a drag. */
  mergeKey?: string
}

export interface PdfHistoryState {
  undo: PdfHistoryEntry[]
  redo: PdfHistoryEntry[]
}

/**
 * Adds a change to the history. Entries only contain what changed, so undoing one leaves the
 * changes of other users alone.
 */
export function pushHistory(
  history: PdfHistoryState,
  label: string,
  before: PdfDocumentState,
  after: PdfDocumentState,
  { limit = 100, mergeKey }: { limit?: number; mergeKey?: string } = {},
): PdfHistoryState {
  const previous = history.undo.at(-1)

  if (mergeKey && previous?.mergeKey === mergeKey) {
    const start = applyChange(before, previous.undo)

    return {
      undo: [
        ...history.undo.slice(0, -1),
        { label, mergeKey, undo: diffStates(after, start), redo: diffStates(start, after) },
      ],
      redo: [],
    }
  }

  return {
    undo: [
      ...history.undo.slice(Math.max(0, history.undo.length - limit + 1)),
      { label, mergeKey, undo: diffStates(after, before), redo: diffStates(before, after) },
    ],
    redo: [],
  }
}
