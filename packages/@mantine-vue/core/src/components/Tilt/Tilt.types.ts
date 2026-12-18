import type { VNodeChild } from 'vue'
import type { BoxMod, BoxProps, Factory, MantineRadius, StylesApiProps } from '../../core'
import type { TiltLayer } from './TiltLayer/TiltLayer'
import type { TiltLayerStylesNames } from './TiltLayer/TiltLayer.types'

export type TiltStylesNames = 'root' | 'content' | 'glare' | TiltLayerStylesNames

export type TiltCssVariables = {
  root: '--tilt-perspective' | '--tilt-radius'
}

export interface TiltSlots {
  /** Content of the component, usually `Tilt.Layer` components for a layered depth effect */
  default?: () => VNodeChild
}

/** Props declared by `Tilt` itself. See `TiltProps` for the full public type. */
export interface TiltOwnProps extends StylesApiProps<TiltFactory> {
  /** Key of `theme.radius` or any valid CSS value to set `border-radius` of the content and glare, numbers are converted to rem */
  radius?: MantineRadius

  /**
   * Maximum rotation in degrees applied to the content at the edges
   * @default 15
   */
  maxRotate?: number

  /**
   * Perspective distance of the 3D container, numbers are converted to rem
   * @default 1000
   */
  perspective?: number | string

  /**
   * Transition duration in ms while the pointer moves over the element
   * @default 150
   */
  transitionDuration?: number

  /** Transition duration in ms when the element returns to its neutral position, `transitionDuration * 2` by default */
  resetTransitionDuration?: number

  /**
   * If set, the component reacts to the pointer position anywhere on the page
   * @default false
   */
  trackWindow?: boolean

  /**
   * If set, the content returns to its neutral position when the pointer leaves the element. Ignored when `trackWindow` is set
   * @default true
   */
  resetOnLeave?: boolean

  /**
   * If set, a light glare that follows the pointer is displayed over the content
   * @default false
   */
  withGlare?: boolean

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod
}

export interface TiltProps extends Omit<BoxProps, keyof TiltOwnProps>, TiltOwnProps {}

export type TiltFactory = Factory<{
  props: TiltProps
  ref: HTMLDivElement
  slots: TiltSlots
  element: 'div'
  stylesNames: TiltStylesNames
  vars: TiltCssVariables
  staticComponents: {
    Layer: typeof TiltLayer
  }
}>
