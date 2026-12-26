import type {
  BoxProps,
  ClassNames,
  Factory,
  MantineColor,
  MantineRadius,
  Styles,
  Vars,
} from '@mantine-vue/core'
import type { VNodeChild } from 'vue'
import type { PdfAction, PdfMenuItem, PdfShortcuts } from '../../actions'
import type { PdfChangeEvent } from '../../composables/create-core'
import type { PdfSignatureStorage } from '../../composables/create-signatures'
import type {
  PdfMode,
  PdfNotice,
  PdfSidebarPanel,
  PdfSidePanel,
  PdfTool,
  PdfUi,
} from '../../composables/create-ui'
import type { PdfViewDefaults } from '../../composables/create-view'
import type { PdfController, PdfDraftStorage, PdfPlugin } from '../../composables/use-pdf-viewer'
import type { PdfDetector } from '../../core/detect'
import type { PdfScrollMode, PdfSpread, PdfZoom } from '../../core/layout'
import type {
  PdfContentEngine,
  PdfFontSource,
  PdfOcrEngine,
  PdfProcessor,
  PdfRenderEngine,
  PdfSignOptions,
} from '../../engine/types'
import type { PdfLabelsOverride } from '../../labels'
import type { PdfIconOverrides, PdfSections, PdfStamp } from '../../PdfViewer.context'
import type {
  PdfActivity,
  PdfAnnotation,
  PdfError,
  PdfPage,
  PdfPermissions,
  PdfRotation,
  PdfSource,
  PdfUser,
} from '../../types'

export type PdfViewerStylesNames =
  | 'root'
  | 'portal'
  | 'toolbar'
  | 'toolbarGroup'
  | 'toolRow'
  | 'toolGroup'
  | 'hint'
  | 'pageNavigation'
  | 'pageCount'
  | 'zoom'
  | 'zoomValue'
  | 'banner'
  | 'body'
  | 'sidebar'
  | 'panel'
  | 'resizer'
  | 'sidebarContent'
  | 'sidebarTabs'
  | 'panelHeader'
  | 'panelTitle'
  | 'panelBody'
  | 'panelFill'
  | 'panelForm'
  | 'panelFooter'
  | 'main'
  | 'viewport'
  | 'pages'
  | 'page'
  | 'canvas'
  | 'pageError'
  | 'marks'
  | 'textLayer'
  | 'annotations'
  | 'overlay'
  | 'link'
  | 'selection'
  | 'handle'
  | 'textEditor'
  | 'marquee'
  | 'guide'
  | 'ghost'
  | 'crop'
  | 'fieldBox'
  | 'field'
  | 'fieldButton'
  | 'fieldError'
  | 'designField'
  | 'contentObject'
  | 'contentEditor'
  | 'selectionMenu'
  | 'swatch'
  | 'colorTitle'
  | 'colorNone'
  | 'pageList'
  | 'pageItem'
  | 'pageLabel'
  | 'thumbnail'
  | 'outlineList'
  | 'outlineItem'
  | 'outlineToggle'
  | 'outlineTitle'
  | 'outlineMenu'
  | 'listItem'
  | 'listText'
  | 'empty'
  | 'card'
  | 'cardHeader'
  | 'cardIcon'
  | 'cardMeta'
  | 'cardActions'
  | 'quote'
  | 'commentText'
  | 'reply'
  | 'replyActions'
  | 'problems'
  | 'groupTitle'
  | 'searchStatus'
  | 'searchResult'
  | 'propertyRow'
  | 'form'
  | 'organizer'
  | 'organizerHint'
  | 'sizeSlider'
  | 'details'
  | 'results'
  | 'stampGrid'
  | 'stamp'
  | 'signatureGrid'
  | 'savedSignature'
  | 'signatureFonts'
  | 'signaturePreview'
  | 'notices'
  | 'message'
  | 'busy'
  | 'drop'

export type PdfViewerCssVariables = {
  root: '--pdf-accent' | '--pdf-accent-light' | '--pdf-radius'
  portal: '--pdf-accent' | '--pdf-accent-light' | '--pdf-radius'
}

export interface PdfViewerOwnProps {
  /**
   * Document to open: a URL, `File`, `Blob`, `ArrayBuffer`, `Uint8Array`, stream, or an object with
   * a URL and request headers.
   */
  source?: PdfSource | null

  /** Name of the document. Taken from the source by default. */
  fileName?: string

  /** Password of the document. Without it, the user is asked. */
  password?: string

  /** Controller of `usePdfViewer`. Replaces the props that open and change the document. */
  controller?: PdfController

  /* Engines */

  /** Draws the pages. PDF.js by default. */
  engine?: PdfRenderEngine

  /** Reads and writes files. LibPDF by default, or a server. */
  processor?: PdfProcessor

  /** Edits and redacts the content of pages, see `createPdfiumEngine`. */
  contentEngine?: PdfContentEngine

  /** Recognizes text on scanned pages, see `createTesseractOcr`. */
  ocr?: PdfOcrEngine

  /** Fonts for text outside of the Latin alphabet. */
  fonts?: PdfFontSource

  /** Extensions of the controller, for example for collaboration or an audit log. */
  plugins?: PdfPlugin[]

  /* User and permissions */

  /** User that annotations, comments and signatures belong to. */
  user?: PdfUser

  /** Users that can be mentioned in comments. */
  users?: PdfUser[]

  /** What the user may do, as flags or a function. */
  permissions?: PdfPermissions

  /** Whether the document cannot be changed. */
  readOnly?: boolean

  /**
   * Whether the restrictions that the document contains apply.
   *
   * @default true
   */
  enforceDocumentPermissions?: boolean

  /** Largest file in bytes that is opened. */
  maxFileSize?: number

  /**
   * Number of changes that can be undone.
   *
   * @default 100
   */
  historyLimit?: number

  /** Loads a file that a change of another user refers to, such as inserted pages. */
  resolveSource?: (key: string) => Promise<Uint8Array>

  /** Keeps unsaved changes, see `createIndexedDbDrafts`. */
  drafts?: PdfDraftStorage

  /**
   * Milliseconds without changes before a draft is saved.
   *
   * @default 1500
   */
  draftDelay?: number

  /* Signatures */

  /** Keeps the signatures of the user, see `createLocalSignatureStorage`. */
  signatureStorage?: PdfSignatureStorage

  /** Certificates that signatures are trusted with, as DER or PEM. */
  trustedCertificates?: (Uint8Array | string)[]

  /** Options for digital signatures, such as the signer or a timestamp authority. */
  signOptions?: Partial<PdfSignOptions>

  /* View */

  /** Page number that starts with `1`, can be used with `v-model:page`. */
  page?: number

  /** Factor, `'page-width'` or `'page-fit'`, can be used with `v-model:zoom`. */
  zoom?: PdfZoom

  /** Rotation of the view, can be used with `v-model:rotation`. */
  rotation?: PdfRotation

  /** Pages next to each other, can be used with `v-model:spread`. */
  spread?: PdfSpread

  /** Can be used with `v-model:scrollMode`. */
  scrollMode?: PdfScrollMode

  /** Whether pages have inverted colors, can be used with `v-model:nightMode`. */
  nightMode?: boolean

  /** View that an uncontrolled viewer starts with. */
  defaultView?: PdfViewDefaults

  /* Interface */

  /** Group of tools that is active, can be used with `v-model:mode`. */
  mode?: PdfMode

  /** Panel at the start that is open, can be used with `v-model:sidebar`. */
  sidebar?: PdfSidebarPanel | null

  /** Panel at the end that is open, can be used with `v-model:panel`. */
  panel?: PdfSidePanel | null

  /** Whether the viewer fills the screen, can be used with `v-model:fullscreen`. */
  fullscreen?: boolean

  /** Color of active and selected parts, the primary color by default. */
  color?: MantineColor

  /**
   * Radius of the parts.
   *
   * @default 'sm'
   */
  radius?: MantineRadius

  /** Parts of the interface that are turned on or off. */
  sections?: PdfSections

  /** Groups of tools in the order in which they are offered. */
  modes?: PdfMode[]

  /** Tools for annotations that are offered. All by default. */
  tools?: PdfTool[]

  /** Stamps that replace the built-in ones. */
  stamps?: PdfStamp[]

  /** Colors that are offered in the color pickers. */
  colors?: string[]

  /** Icons that replace the built-in ones. */
  icons?: PdfIconOverrides

  /** Items of the menu with more actions. */
  moreMenu?: PdfMenuItem[]

  /** Additional actions for menus and shortcuts, or ones that replace built-in ones. */
  actions?: PdfAction[]

  /** Shortcuts by the id of the action. `false` turns off all of them. */
  shortcuts?: PdfShortcuts | false

  /** Finds sensitive information in the text of a page, in addition to the built-in formats. */
  detector?: PdfDetector

  /** Languages that are offered for the recognition of text. */
  languages?: { value: string; label: string }[]

  /**
   * Whether the user is asked before a link of the document is opened.
   *
   * @default true
   */
  confirmLinks?: boolean

  /** Opens links of the document. They are opened in a new tab by default. */
  openLink?: (url: string) => void

  /**
   * Whether files can be dropped on the viewer to open them.
   *
   * @default true
   */
  withDropzone?: boolean

  /** Texts of the interface. */
  labels?: PdfLabelsOverride

  /**
   * Locale of dates and numbers.
   *
   * @default 'en'
   */
  locale?: string

  /**
   * Layout of the interface. `auto` depends on the width of the viewer.
   *
   * @default 'auto'
   */
  layout?: 'auto' | 'desktop' | 'compact'

  /**
   * Width in pixels below which the layout for small screens is used.
   *
   * @default 720
   */
  compactBreakpoint?: number

  /**
   * Largest number of pixels of the drawing of a page. A larger zoom draws the visible part only.
   *
   * @default 16000000
   */
  maxCanvasPixels?: number

  /**
   * Number of pixels that are kept of pages that are not on the screen. Each takes 4 bytes.
   *
   * @default 32000000
   */
  maxCachePixels?: number

  classNames?: ClassNames<PdfViewerFactory>
  styles?: Styles<PdfViewerFactory>
  vars?: Vars<PdfViewerFactory>
  unstyled?: boolean
}

export interface PdfViewerEmits {
  'update:page': [page: number]
  'update:zoom': [zoom: PdfZoom]
  'update:rotation': [rotation: PdfRotation]
  'update:spread': [spread: PdfSpread]
  'update:scrollMode': [mode: PdfScrollMode]
  'update:nightMode': [active: boolean]
  'update:mode': [mode: PdfMode]
  'update:sidebar': [panel: PdfSidebarPanel | null]
  'update:panel': [panel: PdfSidePanel | null]
  'update:fullscreen': [active: boolean]

  /** A document was opened. */
  open: [payload: { name: string; pageCount: number }]
  close: []

  /** The document was changed, by the user or another one. */
  change: [event: PdfChangeEvent]

  /** Something happened that an audit log should contain. */
  activity: [activity: PdfActivity]
  error: [error: PdfError]

  /** `controller.output.save` was called. */
  save: [payload: { data: Uint8Array; name: string }]
  notice: [notice: PdfNotice]

  /** A button of the form was pressed. */
  fieldClick: [payload: { name: string }]
  selectionChange: [annotations: PdfAnnotation[]]
}

interface PdfSlotPayload {
  controller: PdfController
}

interface PdfUiSlotPayload extends PdfSlotPayload {
  ui: PdfUi
}

export interface PdfViewerSlots {
  /** Replaces the layout. Compose it from the parts such as `PdfViewer.Toolbar`. */
  default?: (payload: PdfUiSlotPayload & { compact: boolean }) => VNodeChild

  /** Start of the toolbar. */
  toolbarStart?: (payload: PdfUiSlotPayload) => VNodeChild

  /** End of the toolbar, before the built-in buttons. */
  toolbarEnd?: (payload: PdfUiSlotPayload) => VNodeChild

  /** End of the second row of the toolbar. */
  tools?: (payload: PdfUiSlotPayload & { mode: PdfMode }) => VNodeChild

  /** Replaces the content of the sidebar. */
  sidebar?: (payload: PdfUiSlotPayload & { panel: PdfSidebarPanel }) => VNodeChild

  /** Replaces the content of the panel at the end. */
  panel?: (payload: PdfUiSlotPayload & { panel: PdfSidePanel }) => VNodeChild

  /** Replaces the card of an annotation in the list of comments. */
  comment?: (payload: PdfSlotPayload & { annotation: PdfAnnotation }) => VNodeChild

  /** End of the menu next to a selection. */
  selectionMenu?: (
    payload: PdfSlotPayload & { annotations: PdfAnnotation[]; text: { text: string } | null },
  ) => VNodeChild

  /** On top of every page. */
  pageOverlay?: (
    payload: PdfSlotPayload & { page: PdfPage; index: number; scale: number },
  ) => VNodeChild

  /** Shown without a document. */
  empty?: (payload: PdfSlotPayload) => VNodeChild

  /** Shown when a document could not be opened. */
  error?: (payload: PdfSlotPayload & { error: PdfError }) => VNodeChild

  /** Shown while a document is opened. */
  loading?: (payload: PdfSlotPayload & { progress: number | null }) => VNodeChild
}

export interface PdfViewerExposed {
  controller: PdfController
  ui: PdfUi
  toggleFullscreen: () => void

  /** Runs an action by its id, such as `download`. */
  runAction: (id: string) => void
}

export interface PdfViewerProps
  extends Omit<BoxProps, keyof PdfViewerOwnProps>, PdfViewerOwnProps {}

export type PdfViewerFactory = Factory<{
  props: PdfViewerProps
  ref: HTMLDivElement
  element: 'div'
  stylesNames: PdfViewerStylesNames
  vars: PdfViewerCssVariables
  slots: PdfViewerSlots
  emits: PdfViewerEmits
  exposed: PdfViewerExposed
}>
