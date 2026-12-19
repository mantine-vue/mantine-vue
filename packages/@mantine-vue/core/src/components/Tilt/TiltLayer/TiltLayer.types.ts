import type { VNodeChild } from 'vue'
import type { BoxProps, Factory, StylesApiProps } from '../../../core'

export type TiltLayerStylesNames = 'layer'

export interface TiltLayerSlots {
  /** Content of the layer */
  default?: () => VNodeChild
}

/** Props declared by `TiltLayer` itself. See `TiltLayerProps` for the full public type. */
export interface TiltLayerOwnProps {
  /** Class names applied to Tilt elements. */
  classNames?: StylesApiProps<TiltLayerFactory>['classNames']

  /** Inline styles applied to Tilt elements. */
  styles?: StylesApiProps<TiltLayerFactory>['styles']

  /** CSS variables applied to Tilt elements. */
  vars?: StylesApiProps<TiltLayerFactory>['vars']

  /**
   * Controls how far the layer shifts relative to the tilt, `0` – static, `1` – full shift
   * @default 1
   */
  depth?: number

  /**
   * Distance in px the layer shifts at the edges when `depth={1}`
   * @default 20
   */
  shift?: number
}

export interface TiltLayerProps
  extends Omit<BoxProps, keyof TiltLayerOwnProps>, TiltLayerOwnProps {}

export type TiltLayerFactory = Factory<{
  props: TiltLayerProps
  ref: HTMLDivElement
  slots: TiltLayerSlots
  element: 'div'
  stylesNames: TiltLayerStylesNames
  compound: true
}>
