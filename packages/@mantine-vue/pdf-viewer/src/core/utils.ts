export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))

export const round = (value: number, digits = 2) => {
  const factor = 10 ** digits

  return Math.round(value * factor) / factor
}

let counter = 0

/** Unique id. `crypto.randomUUID` is missing on pages without HTTPS. */
export function createId(prefix = 'pdf') {
  counter += 1

  return globalThis.crypto?.randomUUID
    ? `${prefix}-${globalThis.crypto.randomUUID()}`
    : `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

const CHUNK = 0x8000

export function toBase64(bytes: Uint8Array) {
  let binary = ''

  for (let index = 0; index < bytes.length; index += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(index, index + CHUNK))
  }

  return btoa(binary)
}

export function fromBase64(value: string) {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}

export interface ParsedDataUrl {
  mimeType: string
  bytes: Uint8Array
}

/** Content of a base64 data URL, or `null` for anything else. */
export function parseDataUrl(url: string | undefined): ParsedDataUrl | null {
  const match = /^data:([\w.+-]+\/[\w.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(url ?? '')

  return match ? { mimeType: match[1]!.toLowerCase(), bytes: fromBase64(match[2]!) } : null
}

/** Only PNG and JPEG can be embedded in a document. */
export const isEmbeddableImage = (url: string | undefined) =>
  /^data:image\/(png|jpe?g);base64,/i.test(url ?? '')

/** Images of files and other users must not load anything from the network. */
export const getSafeImage = (url: string | undefined) =>
  /^(data:image\/|blob:)/i.test(url ?? '') ? url : undefined

/** Links that are safe to open. Rules out `javascript:` and `data:` links of untrusted files. */
export function getSafeUrl(url: string | undefined | null): string | null {
  if (!url) {
    return null
  }

  try {
    const parsed = new URL(url.trim())

    return ['http:', 'https:', 'mailto:', 'tel:', 'ftp:'].includes(parsed.protocol)
      ? parsed.href
      : null
  } catch {
    return null
  }
}

/** A name without folders and characters that file systems reject. */
export function getSafeFileName(name: string, fallback = 'document') {
  const cleaned = [...(name.split(/[\\/]/).pop() ?? '')]
    .filter((character) => character.charCodeAt(0) > 31 && !'<>:"|?*'.includes(character))
    .join('')
    .replace(/^\.+/, '')
    .trim()

  return cleaned || fallback
}

export const toArray = <T>(value: T | T[]) => (Array.isArray(value) ? value : [value])

export function shallowEqual(a: unknown, b: unknown) {
  if (Object.is(a, b)) {
    return true
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => Object.is(item, b[index]))
  }

  return false
}

/** Rejects as soon as the signal is aborted. */
export function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('Aborted', 'AbortError')
  }
}

export const isAbortError = (error: unknown) =>
  (error as Error | undefined)?.name === 'AbortError' ||
  (error as Error | undefined)?.name === 'RenderingCancelledException'

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
