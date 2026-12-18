import type { VNodeChild } from 'vue'
import type { BoxProps, Factory, MantineColor, StylesApiProps } from '../../core'
import type { QRCodeErrorCorrectionLevel } from './encode-qr'

export type QRCodeStylesNames = 'root' | 'svg' | 'logo'

export type QRCodeCssVariables = {
  root: '--qr-size' | '--qr-color'
}

export interface QRCodeSlots {
  /** Content rendered as a centered overlay, usually a logo. Pair with `errorCorrectionLevel="H"` to keep the code scannable */
  logo?: () => VNodeChild
}

/** Props declared by `QRCode` itself. See `QRCodeProps` for the full public type. */
export interface QRCodeOwnProps extends StylesApiProps<QRCodeFactory> {
  /** Value encoded into the QR code */
  value: string

  /** Width and height of the QR code, numbers are converted to rem, `160` by default */
  size?: number | string

  /**
   * Error correction level, higher levels keep the code scannable when it is partially damaged or covered by a logo
   * @default 'M'
   */
  errorCorrectionLevel?: QRCodeErrorCorrectionLevel

  /** Color of the dark modules, key of `theme.colors` or any valid CSS color value, `var(--mantine-color-black)` by default */
  color?: MantineColor

  /**
   * Quiet zone width around the code in modules, `4` is the specification minimum
   * @default 4
   */
  margin?: number
}

export interface QRCodeProps extends Omit<BoxProps, keyof QRCodeOwnProps>, QRCodeOwnProps {}

export type QRCodeFactory = Factory<{
  props: QRCodeProps
  ref: HTMLDivElement
  slots: QRCodeSlots
  element: 'div'
  stylesNames: QRCodeStylesNames
  vars: QRCodeCssVariables
}>
