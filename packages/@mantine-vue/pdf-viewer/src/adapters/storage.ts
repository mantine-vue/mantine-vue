import type { PdfSignatureStorage } from '../composables/create-signatures'
import type { PdfDraft, PdfDraftStorage } from '../composables/use-pdf-viewer'
import type { PdfSavedSignature } from '../types'

export interface PdfIndexedDbOptions {
  /** @default 'mantine-pdf-viewer' */
  database?: string

  /**
   * Days before a draft that nobody restored is removed.
   *
   * @default 30
   */
  maxAge?: number
}

const STORE = 'drafts'

const toPromise = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/**
 * Keeps unsaved changes in the browser. The content is not encrypted, so leave it out where
 * documents must not stay on the device.
 */
export function createIndexedDbDrafts({
  database = 'mantine-pdf-viewer',
  maxAge = 30,
}: PdfIndexedDbOptions = {}): PdfDraftStorage & { clear: () => Promise<void> } {
  let connection: Promise<IDBDatabase> | null = null

  const removeOld = async (db: IDBDatabase) => {
    const oldest = new Date(Date.now() - maxAge * 86_400_000).toISOString()
    const store = db.transaction(STORE, 'readwrite').objectStore(STORE)
    const [keys, drafts] = await Promise.all([
      toPromise(store.getAllKeys()),
      toPromise<PdfDraft[]>(store.getAll()),
    ])

    drafts.forEach((draft, index) => draft.savedAt < oldest && store.delete(keys[index]!))
  }

  const connect = () => {
    connection ??= (async () => {
      const request = indexedDB.open(database, 1)

      request.onupgradeneeded = () => request.result.createObjectStore(STORE)

      const db = await toPromise(request)

      // Another tab may want to remove the database.
      db.onversionchange = () => {
        db.close()
        connection = null
      }
      await removeOld(db).catch(() => {})

      return db
    })().catch((error) => {
      connection = null
      throw error
    })

    return connection
  }

  const run = async <T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> => {
    const db = await connect()

    return toPromise(action(db.transaction(STORE, mode).objectStore(STORE)))
  }

  return {
    load: async (key) =>
      (await run<PdfDraft | undefined>('readonly', (store) => store.get(key))) ?? null,
    save: async (key, draft) => {
      // Reactive objects cannot be stored.
      const copy: PdfDraft = { ...draft, state: JSON.parse(JSON.stringify(draft.state)) }

      await run('readwrite', (store) => store.put(copy, key))
    },
    remove: async (key) => {
      await run('readwrite', (store) => store.delete(key))
    },
    clear: async () => {
      await run('readwrite', (store) => store.clear())
    },
  }
}

const isSignature = (value: any): value is PdfSavedSignature =>
  typeof value?.id === 'string' &&
  typeof value.image === 'string' &&
  value.image.startsWith('data:image/') &&
  Number.isFinite(value.width) &&
  Number.isFinite(value.height)

/**
 * Keeps signatures of the user in `localStorage`. Anybody who uses the same browser profile can
 * use them, so a storage on a server is the better choice for shared computers.
 */
export function createLocalSignatureStorage(key = 'mantine-pdf-signatures'): PdfSignatureStorage {
  return {
    load() {
      try {
        const list = JSON.parse(localStorage.getItem(key) ?? '[]')

        return Array.isArray(list) ? list.filter(isSignature) : []
      } catch {
        return []
      }
    },
    save(signatures) {
      try {
        localStorage.setItem(key, JSON.stringify(signatures))
      } catch {
        // The storage is full or turned off. The signatures stay available until the page closes.
      }
    },
  }
}
