import type { BoxProps, ClassNames, Factory, Styles } from '@mantine-vue/core'
import type { PdfController } from '../../composables/use-pdf-viewer'
import type { PdfRenderEngine } from '../../engine/types'
import type { PdfError, PdfRect, PdfSource } from '../../types'

export type PdfPageStylesNames = 'root' | 'canvas' | 'textLayer' | 'error'

export interface PdfPageOwnProps {
  /** Document to show. Not needed together with `controller`. */
  source?: PdfSource | null

  /** Controller of a document that is open already, for example for several pages of one file. */
  controller?: PdfController

  /** Draws the page. PDF.js by default. */
  engine?: PdfRenderEngine

  /** Password of the document. */
  password?: string

  /**
   * Number of the page, starting at `1`.
   *
   * @default 1
   */
  page?: number

  /** Width in pixels. The page fills the width of its container by default. */
  width?: number

  /** Additional rotation in degrees. */
  rotation?: 0 | 90 | 180 | 270

  /** Whether the text can be selected and read by screen readers. */
  withTextLayer?: boolean

  /** Description of the page for screen readers. */
  label?: string

  /**
   * Largest number of pixels of the canvas.
   *
   * @default 16000000
   */
  maxCanvasPixels?: number
  classNames?: ClassNames<PdfPageFactory>
  styles?: Styles<PdfPageFactory>
  unstyled?: boolean
}

export interface PdfPageEmits {
  load: [payload: { pageCount: number }]
  render: []
  error: [error: PdfError]
}

export interface PdfPageSlotPayload {
  /** Pixels for each point. */
  scale: number

  /** Converts a rectangle in the coordinates of the page to its place on the screen. */
  toStyle: (rect: PdfRect) => Record<string, string>
}

export interface PdfPageSlots {
  /** Content on top of the page. */
  default?: (payload: PdfPageSlotPayload) => any
}

export interface PdfPageProps extends Omit<BoxProps, keyof PdfPageOwnProps>, PdfPageOwnProps {}

export type PdfPageFactory = Factory<{
  props: PdfPageProps
  ref: HTMLDivElement
  element: 'div'
  stylesNames: PdfPageStylesNames
}>
