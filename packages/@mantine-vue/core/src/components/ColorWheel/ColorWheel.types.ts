import type { InputHTMLAttributes } from 'vue'
import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../core'

export type ColorWheelStylesNames = 'root' | 'thumb'

export type ColorWheelCssVariables = {
  root: '--cw-size' | '--cw-thickness' | '--cw-thumb-size' | '--cw-ring-background'
}

export interface ColorWheelEmits {
  /** Emitted with the new hue, used by `v-model` */
  'update:modelValue': [value: number]

  /** Called on value change */
  change: [value: number]

  /** Called after the selection is finished */
  'change-end': [value: number]

  /** Called in `mousedown` and `touchstart` */
  'scrub-start': []

  /** Called in `mouseup` and `touchend` */
  'scrub-end': []
}

/** Props declared by `ColorWheel` itself. See `ColorWheelProps` for the full public type. */
export interface ColorWheelOwnProps extends StylesApiProps<ColorWheelFactory> {
  /**
   * Step between values
   * @default 1
   */
  step?: number

  /** Hue in degrees (0–360), bound with `v-model` */
  modelValue?: number

  /**
   * Uncontrolled component default value, hue in degrees (0–360)
   * @default 0
   */
  defaultValue?: number

  /**
   * Wheel outer diameter
   * @default 180
   */
  size?: number | string

  /**
   * Ring thickness in px
   * @default 24
   */
  thickness?: number

  /** Size of the thumb in px. Calculated based on the `thickness` value by default. */
  thumbSize?: number

  /**
   * Saturation (0–100) used to render the ring colors
   * @default 100
   */
  saturation?: number

  /**
   * Lightness (0–100) used to render the ring colors
   * @default 50
   */
  lightness?: number

  /**
   * If set, the thumb indicator is displayed
   * @default true
   */
  withThumbIndicator?: boolean

  /** Sets `data-disabled` attribute, disables interactions */
  disabled?: boolean

  /** Props passed down to the hidden input */
  hiddenInputProps?: InputHTMLAttributes

  /** Hidden input name, use with uncontrolled component */
  name?: string

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod
}

export interface ColorWheelProps
  extends Omit<BoxProps, keyof ColorWheelOwnProps>, ColorWheelOwnProps {}

export type ColorWheelFactory = Factory<{
  props: ColorWheelProps
  ref: HTMLDivElement
  emits: ColorWheelEmits
  element: 'div'
  stylesNames: ColorWheelStylesNames
  vars: ColorWheelCssVariables
}>
