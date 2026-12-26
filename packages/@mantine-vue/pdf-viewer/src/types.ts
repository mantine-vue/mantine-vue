/** Point in the coordinates of a page: PDF points, with the origin at the bottom left. */
export interface PdfPoint {
  x: number
  y: number
}

/** Rectangle in the coordinates of a page. `x` and `y` are the bottom left corner. */
export interface PdfRect extends PdfPoint {
  width: number
  height: number
}

export type PdfRotation = 0 | 90 | 180 | 270

/** Anything a document can be opened from. */
export type PdfSource =
  | string
  | URL
  | Blob
  | ArrayBuffer
  | Uint8Array
  | ReadableStream<Uint8Array>
  | PdfUrlSource

export interface PdfUrlSource {
  url: string | URL

  /** Additional request headers, such as `Authorization`. */
  headers?: Record<string, string>

  /** Whether cookies are sent to another origin. */
  withCredentials?: boolean

  /** Name of the file, used for downloads. */
  name?: string
}

/** One page of the document as it is right now, which may differ from the file it came from. */
export interface PdfPage {
  id: string

  /** Key of the file the page comes from, `null` for a blank page. */
  source: string | null

  /** Index of the page in its file. */
  index: number

  /** Rotation added to the one that is stored in the file. */
  rotation: PdfRotation

  /** Visible part of the page, in the coordinates of the page. */
  crop?: PdfRect

  /** Size of a blank page in points. */
  size?: { width: number; height: number }

  /** Label shown instead of the page number, such as `iv`. */
  label?: string
}

/** Size and rotation of a page as stored in its file. */
export interface PdfPageInfo {
  /** Crop box. */
  box: PdfRect
  rotation: PdfRotation

  /** Whether the size is known. Until the page was read, it is assumed to be like the first one. */
  loaded: boolean
}

/* Annotations */

export type PdfAnnotationType =
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'squiggly'
  | 'ink'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'polyline'
  | 'polygon'
  | 'note'
  | 'text'
  | 'stamp'
  | 'image'
  | 'signature'
  | 'link'
  | 'redaction'
  | 'attachment'
  | 'other'

export type PdfLineEnding =
  | 'none'
  | 'arrow'
  | 'closedArrow'
  | 'circle'
  | 'square'
  | 'diamond'
  | 'butt'

export type PdfReviewStatus = 'none' | 'accepted' | 'rejected' | 'cancelled' | 'completed'

export interface PdfUser {
  id: string
  name: string

  /** Color of the user in the presence of a shared session. */
  color?: string
  avatar?: string
}

export interface PdfComment {
  id: string
  text: string
  author: string
  authorId?: string

  /** ISO 8601 date. */
  createdAt: string

  /** Ids of the mentioned users. */
  mentions?: string[]
}

export interface PdfAnnotationStyle {
  /** Color of lines and text as `#rrggbb`. */
  color: string

  /** Fill as `#rrggbb`, `null` for none. */
  fill: string | null

  /** From `0` to `1`. */
  opacity: number

  /** Width of lines in points. */
  strokeWidth: number

  /** Lengths of dashes and gaps in points. */
  dash: number[] | null

  /** Whether the outline is drawn as a cloud. */
  cloudy: boolean

  /** Ends of a line. */
  lineEndings: [PdfLineEnding, PdfLineEnding]
  fontSize: number
  fontFamily: 'sans' | 'serif' | 'mono'
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
}

export type PdfLinkTarget =
  | { type: 'url'; url: string }
  | { type: 'page'; pageId: string }
  | { type: 'named'; name: string }

export type PdfMeasurementKind = 'distance' | 'perimeter' | 'area'

/** How lengths on a drawing relate to real lengths. */
export interface PdfMeasurementScale {
  /** Length of one point in `unit`. */
  factor: number
  unit: string

  /** Decimal places. */
  precision: number
}

export interface PdfAnnotation {
  id: string
  type: PdfAnnotationType
  pageId: string

  /** Bounds before the rotation. */
  rect: PdfRect

  /** Clockwise rotation around the center in degrees, for text, stamps, images and signatures. */
  rotation?: number

  /** Lines of ink, or the single line of a line, polyline or polygon. */
  paths?: PdfPoint[][]

  /** Marked rectangles of a text markup or redaction. */
  rects?: PdfRect[]
  style: PdfAnnotationStyle

  /** Comment of the annotation, or the text of a text box, note or stamp. */
  text?: string

  /** Text of the document that a markup covers. */
  markedText?: string

  /** Data URL of an image, stamp or signature. PNG or JPEG. */
  image?: string
  link?: PdfLinkTarget
  measurement?: { kind: PdfMeasurementKind; scale: PdfMeasurementScale }

  /** Text on top of a redacted area. */
  overlayText?: string

  /** Name of an attached file. */
  fileName?: string
  author?: string
  authorId?: string
  createdAt?: string
  modifiedAt?: string
  status?: PdfReviewStatus
  replies?: PdfComment[]
  locked?: boolean
  hidden?: boolean

  /** Whether it appears on printed documents. */
  printable?: boolean

  /** Where an annotation of the original file is stored. */
  origin?: { ref: string; index: number }

  /** Whether the file contains the exact look of the annotation. */
  hasAppearance?: boolean

  /** Anything the application stores with the annotation. Saved in the document. */
  data?: Record<string, unknown>
}

export interface PdfAnnotationInput extends Partial<Omit<PdfAnnotation, 'style'>> {
  type: PdfAnnotationType
  pageId: string
  style?: Partial<PdfAnnotationStyle>
}

/* Forms */

export type PdfFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'checkbox'
  | 'radio'
  | 'dropdown'
  | 'listbox'
  | 'signature'
  | 'button'

export type PdfFieldValue = string | boolean | string[] | null

export interface PdfFieldOption {
  value: string
  label: string
}

/** Place of a field on a page. Radio buttons have one for each option. */
export interface PdfFieldWidget {
  id: string
  pageId: string
  rect: PdfRect

  /** Value of a check box or radio button. */
  value?: string
  rotation?: PdfRotation
  origin?: { ref: string; index: number }
}

export type PdfFieldOperator =
  | 'equals'
  | 'notEquals'
  | 'contains'
  | 'greater'
  | 'less'
  | 'filled'
  | 'empty'

export interface PdfFieldCondition {
  field: string
  operator: PdfFieldOperator
  value?: string
}

export interface PdfFieldCalculation {
  operation: 'sum' | 'product' | 'average' | 'min' | 'max' | 'expression'

  /** Names of the fields that are added, multiplied or compared. */
  fields?: string[]

  /** Formula with field names in braces, such as `{price} * {quantity}`. */
  expression?: string
}

export interface PdfFieldValidation {
  min?: number
  max?: number
  minLength?: number

  /** Regular expression the whole value has to match. */
  pattern?: string

  /** Shown instead of the built-in message. */
  message?: string
}

export interface PdfFieldFormat {
  kind: 'number' | 'percent' | 'date'
  decimals?: number
  currency?: string

  /** Format of dates such as `yyyy-mm-dd`. */
  pattern?: string
}

export interface PdfFieldStyle {
  /** Size of the text in points, `0` to fit the field. */
  fontSize: number
  color: string
  background: string | null
  borderColor: string | null
  borderWidth: number
  align: 'left' | 'center' | 'right'
}

export interface PdfFormField {
  id: string

  /** Unique name in the document. */
  name: string
  type: PdfFieldType
  widgets: PdfFieldWidget[]

  /** Description for the user and screen readers. */
  label?: string
  defaultValue?: PdfFieldValue
  required?: boolean
  readOnly?: boolean
  hidden?: boolean
  multiline?: boolean
  password?: boolean
  maxLength?: number

  /** Whether characters are spread evenly over `maxLength` cells. */
  comb?: boolean
  options?: PdfFieldOption[]
  multiple?: boolean

  /** Whether a dropdown accepts other values. */
  editable?: boolean
  style: PdfFieldStyle
  format?: PdfFieldFormat
  validation?: PdfFieldValidation
  calculation?: PdfFieldCalculation

  /** The field is only shown while the condition is met. */
  visibleWhen?: PdfFieldCondition

  /** Position in the tab order. */
  tabIndex?: number

  /** Who has to fill in the field, for documents with several signers. */
  signer?: string

  /** Whether a signature field holds a digital signature already. */
  signed?: boolean
  origin?: { name: string }
}

/* Document */

export interface PdfOutlineItem {
  id: string
  title: string

  /** Page the bookmark points to. */
  pageId?: string

  /** Height on the page to scroll to. */
  top?: number
  url?: string
  bold?: boolean
  italic?: boolean
  color?: string
  expanded?: boolean
  children: PdfOutlineItem[]
}

export interface PdfMetadata {
  title?: string
  author?: string
  subject?: string
  keywords?: string[]
  creator?: string
  producer?: string
  createdAt?: string
  modifiedAt?: string
  language?: string
}

export type PdfDecorationPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

/** Watermark, header, footer or page number. */
export interface PdfDecoration {
  id: string
  kind: 'watermark' | 'header' | 'footer' | 'pageNumber' | 'bates'

  /**
   * Text with placeholders: `{page}`, `{pages}`, `{label}`, `{date}`, `{title}` and `{number}`,
   * which counts up from `start`.
   */
  text?: string

  /** Data URL of a PNG or JPEG. Replaces the text. */
  image?: string
  position: PdfDecorationPosition

  /** Pages such as `1-3, 5, odd`. All pages by default. */
  pages?: string
  color: string
  opacity: number
  fontSize: number
  rotation: number

  /** Distance to the edge of the page in points. */
  margin: number

  /** First number of `{number}`. */
  start?: number

  /** Digits of `{number}`, filled with zeros. */
  digits?: number
}

export interface PdfAttachment {
  name: string
  description?: string
  size?: number
  mimeType?: string
}

export interface PdfDocumentPermissions {
  print: boolean
  copy: boolean
  modify: boolean
  annotate: boolean
  fillForms: boolean
  assemble: boolean
}

/** Password and permissions the document is saved with. */
export interface PdfProtection {
  /** Password that opens the document. */
  userPassword?: string

  /** Password that lifts the restrictions. */
  ownerPassword?: string
  permissions?: Partial<PdfDocumentPermissions>
}

/** Every change that was made to the document since it was opened. */
export interface PdfDocumentState {
  /** Key of the file that the changes belong to, `null` for a new document. */
  source: string | null
  pages: PdfPage[]

  /** New and changed annotations by id. `null` is a removed annotation of the file. */
  annotations: Record<string, PdfAnnotation | null>

  /** New and changed fields by id. `null` is a removed field of the file. */
  fields: Record<string, PdfFormField | null>

  /** Values of fields by name. */
  values: Record<string, PdfFieldValue>

  /** `null` as long as the bookmarks are those of the file. */
  outline: PdfOutlineItem[] | null
  metadata: PdfMetadata | null
  decorations: PdfDecoration[]

  /** Added files by name as base64, `null` for removed ones. */
  attachments: Record<string, PdfAttachmentContent | null>

  /** `null` keeps the protection of the file, `false` removes it. */
  protection: PdfProtection | false | null
}

export interface PdfAttachmentContent extends PdfAttachment {
  /** Content as base64. */
  data: string
}

interface PdfCollectionChange<T> {
  set?: Record<string, T | null>
  unset?: string[]
}

/** Difference between two states. Can be applied, reverted and sent to other users as JSON. */
export interface PdfChangeSet {
  source?: string | null
  pages?: PdfPage[]
  annotations?: PdfCollectionChange<PdfAnnotation>
  fields?: PdfCollectionChange<PdfFormField>
  values?: PdfCollectionChange<PdfFieldValue>
  attachments?: PdfCollectionChange<PdfAttachmentContent>
  outline?: PdfOutlineItem[] | null
  metadata?: PdfMetadata | null
  decorations?: PdfDecoration[]
  protection?: PdfProtection | false | null
}

/* Signatures */

export type PdfSignatureStatus = 'valid' | 'invalid' | 'unknown'

export interface PdfSignatureInfo {
  fieldName: string

  /**
   * `valid` when the signed bytes and the signature match and the certificate leads to a trusted
   * one, `unknown` when only the trust is missing.
   */
  status: PdfSignatureStatus

  /** Whether the signed bytes are unchanged. */
  intact: boolean

  /** Whether the certificate leads to one of the trusted certificates. */
  trusted: boolean

  /** Whether the certificate was valid at the time of the signature. */
  certificateValid: boolean

  /** Whether the signature covers the document up to its end. */
  coversWholeDocument: boolean

  /** `timestamp` is a timestamp of the whole document without a signer. */
  kind: 'signature' | 'timestamp'
  signer?: string
  issuer?: string
  reason?: string
  location?: string
  signedAt?: string

  /** Time that a timestamp authority confirmed. */
  timestamp?: string
  validFrom?: string
  validTo?: string
  subFilter?: string

  /** Why the signature is not valid. */
  problems: PdfSignatureProblem[]
}

export type PdfSignatureProblem =
  | 'modified'
  | 'signature-mismatch'
  | 'untrusted'
  | 'expired'
  | 'changed-after-signing'
  | 'timestamp-invalid'
  | 'unsupported'

/** Reusable signature, initials or stamp of the user. */
export interface PdfSavedSignature {
  id: string
  kind: 'signature' | 'initials'

  /** Data URL of a PNG. */
  image: string
  width: number
  height: number
  label?: string
}

/* Search */

export interface PdfSearchOptions {
  caseSensitive?: boolean
  wholeWord?: boolean

  /** Whether the query is a regular expression. */
  regex?: boolean

  /** Whether accents make a difference. */
  matchDiacritics?: boolean
}

export interface PdfSearchMatch {
  id: string
  pageId: string
  pageIndex: number

  /** Range in the text of the page. */
  start: number
  end: number
  text: string

  /** Text around the match. */
  before: string
  after: string
}

/* Permissions, activity and errors */

export type PdfPermission =
  | 'print'
  | 'copy'
  | 'download'
  | 'export'
  | 'open'
  | 'annotate'
  | 'comment'
  | 'annotation:edit'
  | 'annotation:delete'
  | 'fillForms'
  | 'designForms'
  | 'organizePages'
  | 'editContent'
  | 'redact'
  | 'sign'
  | 'protect'
  | 'metadata'

/** Either a set of flags or a function. Everything is allowed unless it is denied. */
export type PdfPermissions =
  | Partial<Record<PdfPermission, boolean>>
  | ((permission: PdfPermission, annotation?: PdfAnnotation) => boolean | undefined)

export type PdfActivityType =
  | 'open'
  | 'close'
  | 'change'
  | 'undo'
  | 'redo'
  | 'save'
  | 'download'
  | 'print'
  | 'export'
  | 'copy'
  | 'search'
  | 'redact'
  | 'sign'
  | 'verify'
  | 'protect'
  | 'denied'

/** Entry of an audit log. */
export interface PdfActivity {
  type: PdfActivityType

  /** ISO 8601 date. */
  at: string
  user?: PdfUser
  document?: string

  /** What was done, such as the name of an operation. */
  detail?: string
  pageIds?: string[]
  annotationIds?: string[]
}

export type PdfErrorCode =
  | 'password-required'
  | 'password-incorrect'
  | 'invalid'
  | 'network'
  | 'not-found'
  | 'permission-denied'
  | 'unsupported'
  | 'missing-engine'
  | 'too-large'
  | 'conflict'
  | 'failed'

/** Error of the viewer with a code that applications can react to. */
export class PdfError extends Error {
  readonly code: PdfErrorCode

  constructor(code: PdfErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'PdfError'
    this.code = code
  }
}
