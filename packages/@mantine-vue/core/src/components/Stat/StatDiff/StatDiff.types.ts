import type { VNodeChild } from 'vue'
import type { BoxMod, BoxProps, Factory, StylesApiProps } from '../../../core'

export type StatDiffStylesNames = 'diff' | 'diffIcon'

export type StatDiffDirection = 'up' | 'down' | 'none'

export interface StatDiffLabels {
  /** Text announced to screen readers after a positive delta @default 'increase' */
  increase?: string

  /** Text announced to screen readers after a negative delta @default 'decrease' */
  decrease?: string

  /** Text announced to screen readers after a zero delta @default 'no change' */
  neutral?: string
}

export interface StatDiffSlots {
  /** Custom content, replaces the formatted delta */
  default?: () => VNodeChild
}

/** Props declared by `StatDiff` itself. See `StatDiffProps` for the full public type. */
export interface StatDiffOwnProps {
  /** Trend delta value. Its sign selects the direction: positive → up, negative → down, zero → neutral. With the default formatter the sign of the rounded delta is used, so a delta that rounds to `0%` is neutral */
  value?: number

  /** Direction colored as an improvement. Inherits from `Stat`. Set to `'none'` to keep all changes dimmed. @default 'up' */
  positiveDirection?: StatDiffDirection

  /** A function to format the delta text. By default the delta is rounded to at most 1 decimal and rendered as a signed percentage, for example `+12.4%` */
  formatter?: (value: number) => VNodeChild

  /** If set, the up/down arrow is displayed next to the delta @default true */
  withIcon?: boolean

  /** Visually hidden direction texts announced after the delta, used to localize the default `increase`, `decrease` and `no change` */
  labels?: StatDiffLabels

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod

  /** Class names applied to Stat elements. */
  classNames?: StylesApiProps<StatDiffFactory>['classNames']

  /** Inline styles applied to Stat elements. */
  styles?: StylesApiProps<StatDiffFactory>['styles']

  /** CSS variables applied to Stat elements. */
  vars?: StylesApiProps<StatDiffFactory>['vars']
}

export interface StatDiffProps extends Omit<BoxProps, keyof StatDiffOwnProps>, StatDiffOwnProps {}

export type StatDiffFactory = Factory<{
  props: StatDiffProps
  ref: HTMLDivElement
  slots: StatDiffSlots
  element: 'div'
  stylesNames: StatDiffStylesNames
  compound: true
}>
