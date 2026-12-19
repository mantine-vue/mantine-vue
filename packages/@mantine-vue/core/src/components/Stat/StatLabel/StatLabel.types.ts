import type { VNodeChild } from 'vue'
import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../../core'

export type StatLabelStylesNames = 'label'

export interface StatLabelSlots {
  /** Label content */
  default?: () => VNodeChild
}

/** Props declared by `StatLabel` itself. See `StatLabelProps` for the full public type. */
export interface StatLabelOwnProps {
  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod

  /** Class names applied to Stat elements. */
  classNames?: StylesApiProps<StatLabelFactory>['classNames']

  /** Inline styles applied to Stat elements. */
  styles?: StylesApiProps<StatLabelFactory>['styles']

  /** CSS variables applied to Stat elements. */
  vars?: StylesApiProps<StatLabelFactory>['vars']
}

export interface StatLabelProps
  extends Omit<BoxProps, keyof StatLabelOwnProps>, StatLabelOwnProps {}

export type StatLabelFactory = Factory<{
  props: StatLabelProps
  ref: HTMLDivElement
  slots: StatLabelSlots
  element: 'div'
  stylesNames: StatLabelStylesNames
  compound: true
}>
