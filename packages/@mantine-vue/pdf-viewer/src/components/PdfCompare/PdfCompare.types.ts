import type { BoxProps, ClassNames, Factory, MantineRadius, Styles, Vars } from '@mantine-vue/core'
import type { PdfCompareState, PdfTextChange } from '../../composables/use-pdf-compare'
import type { PdfController } from '../../composables/use-pdf-viewer'
import type { PdfRenderEngine } from '../../engine/types'
import type { PdfLabelsOverride } from '../../labels'
import type { PdfSource } from '../../types'

export type PdfCompareStylesNames =
  | 'root'
  | 'toolbar'
  | 'body'
  | 'pages'
  | 'row'
  | 'cell'
  | 'title'
  | 'page'
  | 'mark'
  | 'overlay'
  | 'list'
  | 'change'
  | 'kind'
  | 'message'

export type PdfCompareCssVariables = { root: '--pdf-radius' }

/** `text` marks changed words side by side. `overlay` draws one page above the other. */
export type PdfCompareMode = 'text' | 'overlay'

export interface PdfCompareOwnProps {
  /** Old document, or the controller of one that is open already. */
  before?: PdfSource | PdfController | null

  /** New document, or the controller of one that is open already. */
  after?: PdfSource | PdfController | null

  /** Draws the pages. PDF.js by default. */
  engine?: PdfRenderEngine

  /** View of the comparison, can be used with `v-model:mode`. */
  mode?: PdfCompareMode

  /**
   * View that an uncontrolled comparison starts with.
   *
   * @default 'text'
   */
  defaultMode?: PdfCompareMode

  /** Whether upper and lower case letters are the same. */
  ignoreCase?: boolean

  /**
   * Whether the list of changes is visible.
   *
   * @default true
   */
  withList?: boolean

  /**
   * Radius of the parts.
   *
   * @default theme.defaultRadius
   */
  radius?: MantineRadius

  /** Texts of the interface. */
  labels?: PdfLabelsOverride
  classNames?: ClassNames<PdfCompareFactory>
  styles?: Styles<PdfCompareFactory>
  vars?: Vars<PdfCompareFactory>
  unstyled?: boolean
}

export interface PdfCompareEmits {
  'update:mode': [mode: PdfCompareMode]

  /** Called when the comparison is done. */
  complete: [changes: PdfTextChange[]]
}

export interface PdfCompareExposed {
  compare: PdfCompareState
}

export interface PdfCompareProps
  extends Omit<BoxProps, keyof PdfCompareOwnProps>, PdfCompareOwnProps {}

export type PdfCompareFactory = Factory<{
  props: PdfCompareProps
  ref: HTMLDivElement
  element: 'div'
  stylesNames: PdfCompareStylesNames
  vars: PdfCompareCssVariables
}>
