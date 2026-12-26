import type { PdfPlugin } from '../composables/use-pdf-viewer'
import type { PdfActivity } from '../types'

export interface PdfAuditEntry extends PdfActivity {
  /** Position in the log, starting at `0`. */
  index: number

  /** Hash of the entry before, empty for the first one. */
  previous: string

  /** SHA-256 of this entry together with the hash of the one before. */
  hash: string
}

export interface PdfAuditLogOptions {
  /** Called for each entry, for example to send it to a server. */
  onEntry?: (entry: PdfAuditEntry) => void | Promise<void>
  onError?: (error: unknown) => void

  /** Entries that exist already. The log continues after the last one. */
  entries?: readonly PdfAuditEntry[]
}

/** Text with the same order of properties, however an entry was created. */
const serialize = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(serialize).join()}]`
  }

  if (value && typeof value === 'object') {
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, item]) => `${JSON.stringify(name)}:${serialize(item)}`)
      .join()}}`
  }

  return JSON.stringify(value)
}

async function getHash({ hash: _hash, ...entry }: Omit<PdfAuditEntry, 'hash'> & { hash?: string }) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialize(entry)))

  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Records what users do with a document. Each entry contains the hash of the one before, so that
 * changes in the middle can be found with `verifyPdfAuditLog`.
 *
 * A log that only exists in the browser can be replaced as a whole. For evidence, store each entry
 * on a server that adds its own time.
 */
export function createPdfAuditLog({ onEntry, onError, entries = [] }: PdfAuditLogOptions = {}) {
  const log: PdfAuditEntry[] = [...entries]
  let queue: Promise<void> = Promise.resolve()

  const add = (activity: PdfActivity) => {
    queue = queue
      .then(async () => {
        const last = log.at(-1)
        const entry = {
          ...activity,
          index: last ? last.index + 1 : 0,
          previous: last?.hash ?? '',
        }
        const complete = { ...entry, hash: await getHash(entry) }

        log.push(complete)
        await onEntry?.(complete)
      })
      .catch((error) => onError?.(error))

    return queue
  }

  const plugin: PdfPlugin = {
    name: 'audit-log',
    setup: (controller) => controller.on('activity', (activity) => void add(activity)),
  }

  return {
    /** Pass it to `plugins` of the viewer. */
    plugin,
    add,

    /** Entries so far, including those that are still being written. */
    async getEntries(): Promise<PdfAuditEntry[]> {
      await queue

      return [...log]
    },
  }
}

/** Index of the first entry that was changed, added or removed later, or `null` for none. */
export async function verifyPdfAuditLog(entries: readonly PdfAuditEntry[]): Promise<number | null> {
  let previous = ''

  for (const [position, entry] of entries.entries()) {
    if (
      entry.previous !== previous ||
      entry.index !== entries[0]!.index + position ||
      entry.hash !== (await getHash(entry))
    ) {
      return position
    }

    previous = entry.hash
  }

  return null
}
