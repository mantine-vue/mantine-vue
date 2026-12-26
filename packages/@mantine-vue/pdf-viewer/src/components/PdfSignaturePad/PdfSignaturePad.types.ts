import type { BoxProps, ClassNames, Factory, Styles, Vars } from '@mantine-vue/core'
import type { PdfSignatureImage } from '../../core/signature-image'

export type PdfSignaturePadStylesNames = 'root' | 'canvas' | 'line'
export type PdfSignaturePadCssVariables = { root: '--pdf-pad-height' }

export interface PdfSignaturePadOwnProps {
  /**
   * Color of the ink.
   *
   * @default '#1a1a1a'
   */
  color?: string

  /**
   * Width of the line in pixels.
   *
   * @default 2.5
   */
  lineWidth?: number

  /**
   * Height in pixels.
   *
   * @default 180
   */
  height?: number

  /**
   * Description for screen readers.
   *
   * @default 'Drawing area for the signature'
   */
  label?: string

  /** Whether nothing can be drawn. */
  disabled?: boolean
  classNames?: ClassNames<PdfSignaturePadFactory>
  styles?: Styles<PdfSignaturePadFactory>
  vars?: Vars<PdfSignaturePadFactory>
  unstyled?: boolean
}

export interface PdfSignaturePadEmits {
  /** Called after every line, with `null` when the pad is empty. */
  change: [signature: PdfSignatureImage | null]
}

export interface PdfSignaturePadExposed {
  clear: () => void
  undo: () => void
  isEmpty: () => boolean
  getImage: () => PdfSignatureImage | null
}

export interface PdfSignaturePadProps
  extends Omit<BoxProps, keyof PdfSignaturePadOwnProps>, PdfSignaturePadOwnProps {}

export type PdfSignaturePadFactory = Factory<{
  props: PdfSignaturePadProps
  ref: HTMLDivElement
  element: 'div'
  stylesNames: PdfSignaturePadStylesNames
  vars: PdfSignaturePadCssVariables
}>
