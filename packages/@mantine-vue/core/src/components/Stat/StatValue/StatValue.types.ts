import type { VNodeChild } from 'vue'
import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../../core'

export type StatValueStylesNames = 'value' | 'prefix' | 'suffix'

export interface StatValueSlots {
  /** Value content */
  default?: () => VNodeChild

  /** Content rendered before the value, takes precedence over the `prefix` prop */
  prefix?: () => VNodeChild

  /** Content rendered after the value, takes precedence over the `suffix` prop */
  suffix?: () => VNodeChild
}

/** Props declared by `StatValue` itself. See `StatValueProps` for the full public type. */
export interface StatValueOwnProps {
  /** Content rendered before the value */
  prefix?: string

  /** Content rendered after the value */
  suffix?: string

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod

  /** Class names applied to Stat elements. */
  classNames?: StylesApiProps<StatValueFactory>['classNames']

  /** Inline styles applied to Stat elements. */
  styles?: StylesApiProps<StatValueFactory>['styles']

  /** CSS variables applied to Stat elements. */
  vars?: StylesApiProps<StatValueFactory>['vars']
}

export interface StatValueProps
  extends Omit<BoxProps, keyof StatValueOwnProps>, StatValueOwnProps {}

export type StatValueFactory = Factory<{
  props: StatValueProps
  ref: HTMLDivElement
  slots: StatValueSlots
  element: 'div'
  stylesNames: StatValueStylesNames
  compound: true
}>
