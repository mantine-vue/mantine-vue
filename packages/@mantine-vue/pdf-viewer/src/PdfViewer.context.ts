import type { Component, ComputedRef, Ref } from 'vue'
import { createSafeContext } from '@mantine-vue/core'
import type { PdfAction, PdfActionContext, PdfMenuItem, PdfShortcuts } from './actions'
import type { PdfMode, PdfTool, PdfUi } from './composables/create-ui'
import type { PdfInteraction } from './composables/create-tools'
import type { PdfController, PdfDraft } from './composables/use-pdf-viewer'
import type { PdfDetector } from './core/detect'
import type { PdfCanvasCache, PdfQueue } from './core/queue'
import type { PdfIconName } from './icons/icon-paths'
import type { PdfLabels } from './labels'
import type { PdfSignOptions } from './engine/types'
import type { PdfUser } from './types'

/** Parts of the interface that can be turned off. */
export interface PdfSections {
  toolbar?: boolean

  /** Second row of the toolbar with the tools of the mode. */
  tools?: boolean
  sidebar?: boolean
  thumbnails?: boolean
  outline?: boolean
  attachments?: boolean
  layers?: boolean
  signatures?: boolean
  search?: boolean
  comments?: boolean
  pageNavigation?: boolean
  zoom?: boolean
  viewMenu?: boolean

  /** Undo and redo. */
  history?: boolean
  modes?: boolean

  /** Button that opens another file. */
  open?: boolean
  download?: boolean
  print?: boolean
  more?: boolean
  fullscreen?: boolean

  /** Menu next to selected text and annotations. */
  selectionMenu?: boolean
}

export interface PdfStamp {
  id: string

  /** Text of the stamp, or its description when it is an image. */
  label: string
  color?: string

  /** Data URL of a PNG or JPEG. */
  image?: string
  width?: number
  height?: number
}

export type PdfIconOverrides = Partial<Record<PdfIconName, Component>>

export interface PdfConfig {
  sections: Required<PdfSections>
  modes: PdfMode[]

  /** Tools that are offered. All that are possible by default. */
  tools?: PdfTool[]
  stamps?: PdfStamp[]
  users: PdfUser[]
  locale: string
  colors: string[]
  icons: PdfIconOverrides
  moreMenu: PdfMenuItem[]
  actions: ReadonlyMap<string, PdfAction>
  shortcuts: PdfShortcuts
  detector?: PdfDetector
  languages: { value: string; label: string }[]
  signOptions?: Partial<PdfSignOptions>
  confirmLinks: boolean
  openLink?: (url: string) => void
  maxCanvasPixels: number
}

export interface PdfContextValue {
  controller: PdfController
  ui: PdfUi
  tools: PdfInteraction
  labels: ComputedRef<PdfLabels>
  config: ComputedRef<PdfConfig>

  /** Whether the layout for small screens is active. */
  compact: ComputedRef<boolean>
  isRtl: () => boolean
  fullscreen: Ref<boolean>

  /** Changes that were not saved the last time. */
  draft: Ref<PdfDraft | null>

  /** Styles API of the root component. */
  getStyles: (selector: any, options?: any) => any

  /** Runs the drawing of pages and thumbnails one after the other. */
  queue: PdfQueue
  cache: PdfCanvasCache

  /** Id of the element with the instructions for the keyboard. */
  instructionsId: string

  /** Slots of the root component, for the parts that render inside nested components. */
  slots: Record<string, ((payload: any) => any) | undefined>

  /** What the actions of menus and shortcuts run with. */
  actionContext: ComputedRef<PdfActionContext>

  /** Runs an action by its id. */
  runAction: (id: string) => void
  followLink: (annotationId: string) => void

  /** Opens an address of the document, after asking if that is configured. */
  openUrl: (url: string) => void
}

export const [providePdfContext, usePdfContext] = createSafeContext<PdfContextValue>(
  'PdfViewer parts must be rendered inside a PdfViewer',
)
