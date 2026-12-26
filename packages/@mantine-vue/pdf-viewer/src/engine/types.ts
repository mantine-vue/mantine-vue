import type { PdfPageText } from '../core/search'
import type {
  PdfAnnotation,
  PdfAttachment,
  PdfDocumentPermissions,
  PdfDocumentState,
  PdfFieldValue,
  PdfFormField,
  PdfMetadata,
  PdfOutlineItem,
  PdfPageInfo,
  PdfPoint,
  PdfRect,
  PdfSignatureInfo,
} from '../types'

/* Rendering */

export interface PdfRenderSource {
  url?: string
  headers?: Record<string, string>
  withCredentials?: boolean

  /** Content of the file. The engine may take ownership of it. */
  data?: Uint8Array
  password?: string
}

export interface PdfOpenOptions {
  /** Called with the share of the file that was loaded, if its size is known. */
  onProgress?: (progress: { loaded: number; total: number | null }) => void

  /** Asks for a password. `null` gives up. */
  onPassword?: (reason: 'required' | 'incorrect') => Promise<string | null>
  signal?: AbortSignal
}

export interface PdfRenderOptions {
  pageIndex: number
  /** Gets the size of the page or the tile. */
  canvas: HTMLCanvasElement

  /** Visible part of the page. */
  box: PdfRect
  rotation: number

  /** Pixels of the canvas for each point. */
  scale: number

  /** Part of the page in pixels of the canvas. The whole page by default. */
  tile?: { x: number; y: number; width: number; height: number }

  /** Ids of annotations that are not drawn, in the format of the engine. */
  hiddenAnnotations?: ReadonlySet<string>

  /** Whether annotations and fields are drawn at all. */
  annotations?: boolean
  background?: string
  intent?: 'display' | 'print'
}

export interface PdfRenderTask {
  promise: Promise<void>
  cancel: () => void
}

export interface PdfTextLayerOptions {
  pageIndex: number
  container: HTMLElement
}

export interface PdfTextLayer {
  promise: Promise<void>

  /** Elements of the text in the order of `PdfPageText.items`. */
  elements: HTMLElement[]
  cancel: () => void
}

export interface PdfPageAnnotations {
  /** Annotations without `pageId`, with the reference of the engine as `id`. */
  annotations: Omit<PdfAnnotation, 'pageId'>[]
  fields: PdfEngineWidget[]
}

/** Field on a page, before the widgets of a field are joined. */
export interface PdfEngineWidget {
  ref: string
  index: number
  rect: PdfRect
  exportValue?: string
  value: PdfFieldValue
  rotation: number
  field: Omit<PdfFormField, 'id' | 'widgets'>
}

export interface PdfLayer {
  id: string
  name: string
  visible: boolean
}

/** A document that is open for rendering. */
export interface PdfRenderDocument {
  readonly pageCount: number

  /** Identifies the file, for example to restore a draft. */
  readonly fingerprint: string
  getPageInfo: (pageIndex: number) => Promise<PdfPageInfo>
  render: (options: PdfRenderOptions) => PdfRenderTask
  renderTextLayer: (options: PdfTextLayerOptions) => PdfTextLayer
  getText: (pageIndex: number) => Promise<PdfPageText>
  getAnnotations: (pageIndex: number) => Promise<PdfPageAnnotations>

  /** Picture of one annotation as the file describes it, or `null`. */
  renderAnnotation: (pageIndex: number, ref: string, scale: number) => Promise<string | null>

  /** Indexes of the pages with form fields. */
  getFieldPages: () => Promise<number[]>
  getOutline: (getPageId: (pageIndex: number) => string | undefined) => Promise<PdfOutlineItem[]>
  getDestination: (
    name: string,
  ) => Promise<{ pageIndex: number; top?: number; left?: number } | null>
  getMetadata: () => Promise<PdfMetadata & { version?: string; fileSize?: number }>
  getPageLabels: () => Promise<string[] | null>

  /** Restrictions of the file, `null` for none. */
  getPermissions: () => Promise<PdfDocumentPermissions | null>
  getAttachments: () => Promise<PdfAttachment[]>
  getAttachmentContent: (name: string) => Promise<Uint8Array | null>
  getLayers: () => Promise<PdfLayer[]>
  setLayerVisible: (id: string, visible: boolean) => Promise<void>

  /** Password the document was opened with. */
  getPassword: () => string | undefined

  /** The whole file. Loads what is missing. */
  getData: () => Promise<Uint8Array>

  /** Frees memory that can be recreated, such as decoded images. */
  cleanup: () => Promise<void>
  destroy: () => Promise<void>
}

export interface PdfRenderEngine {
  open: (source: PdfRenderSource, options?: PdfOpenOptions) => Promise<PdfRenderDocument>
}

/* Processing */

export interface PdfProcessorSource {
  data: Uint8Array
  password?: string
}

export interface PdfImageContent {
  /** PNG or JPEG. */
  data: Uint8Array
  width: number
  height: number
}

/** Fonts for text that the built-in fonts of PDF cannot show. TrueType or OpenType. */
export type PdfFontSource = Partial<Record<'sans' | 'serif' | 'mono', Uint8Array>>

export interface PdfWriteOptions {
  /** Files the pages come from by key. `state.source` is the document itself. */
  sources: Record<string, PdfProcessorSource>
  state: PdfDocumentState

  /** Pages to include by id. All by default. */
  pageIds?: string[]

  /** Draws annotations into the page, so that they cannot be changed anymore. */
  flattenAnnotations?: boolean

  /** Draws fields into the page. */
  flattenForms?: boolean

  /** Leaves annotations out. */
  withoutAnnotations?: boolean

  /**
   * Appends the changes to the file, which keeps existing signatures intact. Falls back to a
   * complete file when the changes do not allow it. Sanitizing always rewrites the file.
   */
  incremental?: boolean

  /** Removes metadata, scripts, attachments and other hidden information. */
  sanitize?: PdfSanitizeOptions | boolean

  /** Reduces the size of the file. */
  optimize?: PdfOptimizeOptions | boolean

  /** Ignores `state.protection` and saves without a password. */
  withoutProtection?: boolean

  /** Fields of the document that are not in `state`, needed for calculations and flattening. */
  fields?: PdfFormField[]

  /**
   * Fonts for text outside of the Latin alphabet. Without one, and for scripts that need shaping
   * such as Arabic, the text is embedded as an image.
   */
  fonts?: PdfFontSource
  title?: string

  /** Date in headers and footers. */
  date?: string
}

export interface PdfSanitizeOptions {
  metadata?: boolean
  scripts?: boolean
  attachments?: boolean
  annotations?: boolean
  links?: boolean
  outline?: boolean
}

export interface PdfOptimizeOptions {
  /** Largest width or height of images in pixels. */
  maxImageSize?: number

  /** Quality of images from `0` to `1`. */
  imageQuality?: number
}

export interface PdfInspection {
  encrypted: boolean

  /** Whether changes can be appended without rewriting the file. */
  incremental: boolean
  permissions: PdfDocumentPermissions

  /** Whether the restrictions do not apply, since the owner password was used. */
  isOwner: boolean
  /** Names of the signature fields that hold a digital signature. */
  signedFields: string[]

  /** Details of annotations that a renderer does not report, by their reference. */
  annotations: Record<string, Partial<Omit<PdfAnnotation, 'id' | 'pageId'>>>
}

/** Signer of `@libpdf/core`: `P12Signer`, `CryptoKeySigner` or an own one, such as an HSM. */
export interface PdfSigner {
  readonly certificate: Uint8Array
  readonly certificateChain?: Uint8Array[]
  readonly keyType: 'RSA' | 'EC'
  readonly signatureAlgorithm: 'RSASSA-PKCS1-v1_5' | 'RSA-PSS' | 'ECDSA'
  sign: (data: Uint8Array, algorithm: 'SHA-256' | 'SHA-384' | 'SHA-512') => Promise<Uint8Array>
}

export interface PdfTimestampAuthority {
  timestamp: (
    digest: Uint8Array,
    algorithm: 'SHA-256' | 'SHA-384' | 'SHA-512',
  ) => Promise<Uint8Array>
}

export interface PdfSignOptions {
  /** A signer, or a certificate file (`.p12` or `.pfx`) with its password. */
  signer: PdfSigner | { certificate: Uint8Array; password: string }

  /** Name of the signature field. A new one is added when it does not exist. */
  fieldName?: string
  reason?: string
  location?: string
  contactInfo?: string

  /**
   * Level of the signature. `B-T` and above need a timestamp authority, `B-LT` and above add the
   * data that is needed to verify the signature in the future.
   *
   * @default 'B-B'
   */
  level?: 'B-B' | 'B-T' | 'B-LT' | 'B-LTA'

  /** Timestamp authority, as an object or the URL of an RFC 3161 service. */
  timestampAuthority?: PdfTimestampAuthority | string

  /** Where a new field is placed. Without it, a new signature is not visible on a page. */
  placement?: { pageIndex: number; rect: PdfRect }

  /** Look of the signature: a PNG or JPEG as data URL, and lines of text next to it. */
  appearance?: { image?: string; text?: string }
}

export interface PdfSignResult {
  data: Uint8Array
  warnings: string[]
}

export interface PdfVerifyOptions {
  /** Certificates that are trusted, as DER or PEM. */
  trustedCertificates?: (Uint8Array | string)[]
  password?: string
}

/** Reads and writes files. Replace it to run the work on a server. */
export interface PdfProcessor {
  write: (options: PdfWriteOptions) => Promise<Uint8Array>
  inspect: (source: PdfProcessorSource) => Promise<PdfInspection>
  sign: (source: PdfProcessorSource, options: PdfSignOptions) => Promise<PdfSignResult>
  verify: (data: Uint8Array, options?: PdfVerifyOptions) => Promise<PdfSignatureInfo[]>

  /** Creates a document from images, one for each page. */
  createFromImages: (
    images: PdfImageContent[],
    options?: { pageSize?: { width: number; height: number }; margin?: number },
  ) => Promise<Uint8Array>

  /** Adds invisible text, such as the result of a text recognition. */
  addTextLayer: (source: PdfProcessorSource, pages: PdfRecognizedPage[]) => Promise<Uint8Array>
}

/* Content */

export interface PdfContentObject {
  /** Position in the list of objects of the page. */
  index: number
  type: 'text' | 'image' | 'path' | 'shading' | 'form'
  rect: PdfRect
  text?: string
  fontSize?: number
  fontName?: string
  color?: string
}

export type PdfContentEdit =
  | {
      type: 'setText'
      pageIndex: number
      index: number
      text: string
      color?: string
      fontSize?: number
    }
  | { type: 'move'; pageIndex: number; index: number; dx: number; dy: number }
  | { type: 'resize'; pageIndex: number; index: number; rect: PdfRect }
  | { type: 'remove'; pageIndex: number; index: number }
  | {
      type: 'addText'
      pageIndex: number
      text: string
      at: PdfPoint
      fontSize: number
      color: string
      fontFamily?: 'sans' | 'serif' | 'mono'
    }

export interface PdfContentEditResult {
  data: Uint8Array

  /** Edits that needed another font, since the one of the document lacks characters. */
  replacedFonts: number
}

export interface PdfRedactionArea {
  pageIndex: number
  rects: PdfRect[]

  /** Color of the area as `#rrggbb`. */
  color?: string
  overlayText?: string
}

export interface PdfRedactOptions {
  areas: PdfRedactionArea[]

  /**
   * How a page is treated when drawings reach into an area, which cannot be cut.
   *
   * - `auto` turns the page into an image if a drawing other than a line or box is affected
   * - `always` turns every page with an area into an image, which leaves nothing hidden
   * - `never` removes such drawings as a whole
   *
   * @default 'auto'
   */
  rasterize?: 'auto' | 'always' | 'never'

  /**
   * Resolution of pages that become images.
   *
   * @default 200
   */
  dpi?: number
}

export interface PdfRedactResult {
  data: Uint8Array

  /** Pages that became images. */
  rasterizedPages: number[]
}

/** Changes the content of pages. Loaded when it is needed for the first time. */
export interface PdfContentEngine {
  getObjects: (source: PdfProcessorSource, pageIndex: number) => Promise<PdfContentObject[]>
  edit: (source: PdfProcessorSource, edits: PdfContentEdit[]) => Promise<PdfContentEditResult>
  redact: (source: PdfProcessorSource, options: PdfRedactOptions) => Promise<PdfRedactResult>

  /** Exact rectangles for ranges of the text of a page. */
  getTextRects: (
    source: PdfProcessorSource,
    pageIndex: number,
    pattern: { source: string; flags: string },
  ) => Promise<{ text: string; rects: PdfRect[] }[]>
  destroy?: () => void
}

/* Text recognition */

export interface PdfRecognizedWord {
  text: string

  /** Bounds in the coordinates of the page. */
  rect: PdfRect
  confidence?: number
}

export interface PdfRecognizedPage {
  pageIndex: number
  words: PdfRecognizedWord[]
}

/** Turns a picture of a page into text, for example with Tesseract or a cloud service. */
export interface PdfOcrEngine {
  destroy?: () => void
  recognize: (
    image: HTMLCanvasElement,
    options: { languages: string[]; signal?: AbortSignal; onProgress?: (share: number) => void },
  ) => Promise<
    {
      text: string
      confidence?: number
      bbox: { x0: number; y0: number; x1: number; y1: number }
    }[]
  >
}
