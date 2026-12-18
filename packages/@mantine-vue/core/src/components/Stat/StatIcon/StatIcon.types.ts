import type { VNodeChild } from 'vue'
import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../../core'

export type StatIconStylesNames = 'icon'

export interface StatIconSlots {
  /** Icon content */
  default?: () => VNodeChild
}

/** Props declared by `StatIcon` itself. See `StatIconProps` for the full public type. */
export interface StatIconOwnProps {
  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod

  /** Class names applied to Stat elements. */
  classNames?: StylesApiProps<StatIconFactory>['classNames']

  /** Inline styles applied to Stat elements. */
  styles?: StylesApiProps<StatIconFactory>['styles']

  /** CSS variables applied to Stat elements. */
  vars?: StylesApiProps<StatIconFactory>['vars']
}

export interface StatIconProps extends Omit<BoxProps, keyof StatIconOwnProps>, StatIconOwnProps {}

export type StatIconFactory = Factory<{
  props: StatIconProps
  ref: HTMLDivElement
  slots: StatIconSlots
  element: 'div'
  stylesNames: StatIconStylesNames
  compound: true
}>
