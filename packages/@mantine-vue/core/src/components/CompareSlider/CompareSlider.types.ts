import type { VNodeChild } from 'vue'
import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../core'

export type CompareSliderStylesNames = 'root' | 'before' | 'after' | 'divider' | 'handle'

export type CompareSliderCssVariables = {
  root: '--compare-divider-width' | '--compare-divider-color' | '--compare-handle-size'
}

export interface CompareSliderSlots {
  /** Content of the first (before) layer, displayed on the left/top side of the divider */
  before?: () => VNodeChild

  /** Content of the second (after) layer, displayed on the right/bottom side of the divider */
  after?: () => VNodeChild

  /** Custom divider handle content */
  handle?: () => VNodeChild
}

export interface CompareSliderEmits {
  /** Emitted with the new divider position, used by `v-model:position` */
  'update:position': [position: number]

  /** Called when the divider position changes */
  positionChange: [position: number]
}

/** Props declared by `CompareSlider` itself. See `CompareSliderProps` for the full public type. */
export interface CompareSliderOwnProps extends StylesApiProps<CompareSliderFactory> {
  /**
   * Divider direction
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical'

  /** Controlled divider position, number between 0 and 100. Bound with `v-model:position`. */
  position?: number

  /**
   * Uncontrolled divider default position, number between 0 and 100
   * @default 50
   */
  defaultPosition?: number

  /**
   * If set, the divider handle is displayed
   * @default true
   */
  withHandle?: boolean

  /**
   * If set, the divider position follows the pointer on hover, without requiring a drag
   * @default false
   */
  changePositionOnHover?: boolean

  /**
   * Arrow keys position increment/decrement in %
   * @default 5
   */
  keyboardStep?: number

  /**
   * Enables position change animation, number is used as animation duration in ms (`150` when set to `true`). The animation is disabled while the divider is dragged and when `changePositionOnHover` is set.
   * @default false
   */
  transition?: boolean | number

  /** Sets `data-disabled` attribute, disables interactions */
  disabled?: boolean

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod
}

export interface CompareSliderProps
  extends Omit<BoxProps, keyof CompareSliderOwnProps>, CompareSliderOwnProps {}

export type CompareSliderFactory = Factory<{
  props: CompareSliderProps
  ref: HTMLDivElement
  slots: CompareSliderSlots
  emits: CompareSliderEmits
  element: 'div'
  stylesNames: CompareSliderStylesNames
  vars: CompareSliderCssVariables
}>
