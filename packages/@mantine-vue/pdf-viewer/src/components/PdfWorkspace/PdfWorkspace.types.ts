import type { BoxProps, ClassNames, Factory, Styles } from '@mantine-vue/core'
import type { PdfController, UsePdfViewerOptions } from '../../composables/use-pdf-viewer'
import type { PdfLabelsOverride } from '../../labels'
import type { PdfSource } from '../../types'
import type { PdfViewerProps } from '../PdfViewer/PdfViewer.types'

export type PdfWorkspaceStylesNames =
  | 'root'
  | 'tabs'
  | 'tab'
  | 'tabButton'
  | 'tabName'
  | 'unsaved'
  | 'content'
  | 'empty'

export interface PdfWorkspaceDocument {
  id: string
  name: string
  source: PdfSource
  password?: string

  /** @default true */
  closable?: boolean
}

export interface PdfWorkspaceOwnProps {
  /** Open documents, supports `v-model:documents`. */
  documents: PdfWorkspaceDocument[]

  /** Id of the visible document, supports `v-model:active`. */
  active?: string | null

  /** Options of the controller of each document, such as the user, engines and permissions. */
  options?:
    | Omit<UsePdfViewerOptions, 'source' | 'fileName' | 'password'>
    | ((
        document: PdfWorkspaceDocument,
      ) => Omit<UsePdfViewerOptions, 'source' | 'fileName' | 'password'>)

  /** Props of the viewer that concern its appearance, such as `color`, `modes` and `toolbar`. */
  viewerProps?: Omit<PdfViewerProps, 'controller' | 'source'>

  /** Texts of the interface. */
  labels?: PdfLabelsOverride
  classNames?: ClassNames<PdfWorkspaceFactory>
  styles?: Styles<PdfWorkspaceFactory>
  unstyled?: boolean
}

export interface PdfWorkspaceEmits {
  'update:documents': [documents: PdfWorkspaceDocument[]]
  'update:active': [id: string | null]

  /** Called before a document closes that was changed. Prevent it with `event.preventDefault()`. */
  beforeClose: [
    event: {
      document: PdfWorkspaceDocument
      controller: PdfController
      preventDefault: () => void
    },
  ]
}

export interface PdfWorkspaceSlots {
  /** Shown when no document is open. */
  empty?: () => any

  /** Content after the tabs, such as a button that opens a file. */
  tabsEnd?: () => any

  /** Replaces the viewer of a document. */
  default?: (payload: { document: PdfWorkspaceDocument; controller: PdfController }) => any
}

export interface PdfWorkspaceExposed {
  /** Controller of an open document that was visible at least once. */
  getController: (id: string) => PdfController | undefined
  close: (id: string) => void
}

export interface PdfWorkspaceProps
  extends Omit<BoxProps, keyof PdfWorkspaceOwnProps>, PdfWorkspaceOwnProps {}

export type PdfWorkspaceFactory = Factory<{
  props: PdfWorkspaceProps
  ref: HTMLDivElement
  element: 'div'
  stylesNames: PdfWorkspaceStylesNames
}>
