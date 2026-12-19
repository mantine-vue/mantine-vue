import type { VNodeChild } from 'vue'

/** Content that `DownloadTrigger` downloads: a string, `Blob`, `File` or a function that returns/resolves to a `Blob` or string */
export type DownloadTriggerData =
  | string
  | Blob
  | File
  | (() => Promise<Blob | string> | Blob | string)

export interface DownloadTriggerPayload {
  /** Function that must be called to trigger the download */
  download: () => void

  /** `true` while an async `data` function is resolving */
  loading: boolean
}

/** Props declared by `DownloadTrigger` itself. See `DownloadTriggerProps` for the full public type. */
export interface DownloadTriggerOwnProps {
  /** Content to download: a string, `Blob`, `File` or a function that returns/resolves to a `Blob` or string. The function is called when the download is triggered, which is useful for data that must be fetched or generated lazily. */
  data: DownloadTriggerData

  /** Suggested name of the downloaded file, set as the `download` attribute of the underlying anchor. Defaults to `file.name` when `data` is (or resolves to) a `File` */
  fileName?: string

  /** MIME type used to create a `Blob` when `data` is a string, for example, `'text/csv'` or `'application/json'` */
  mimeType?: string

  /** Called when the download is dispatched to the browser, not when the browser finishes saving the file */
  onDownloadComplete?: () => void

  /** Called when resolving `data` or dispatching the download fails. If not set, the error is rethrown */
  onError?: (error: unknown) => void
}

export type DownloadTriggerProps = DownloadTriggerOwnProps

export interface DownloadTriggerSlots {
  /** Renderless component content, receives the `download` handler and `loading` state */
  default?: (payload: DownloadTriggerPayload) => VNodeChild
}
