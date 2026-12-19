import type { VNode, VNodeChild } from 'vue'
import type {
  BoxMod,
  BoxProps,
  Factory,
  MantineColor,
  MantineSize,
  StylesApiProps,
} from '../../core'
import type { StatCountdown } from './StatCountdown/StatCountdown'
import type { StatDiff } from './StatDiff/StatDiff'
import type {
  StatDiffDirection,
  StatDiffLabels,
  StatDiffStylesNames,
} from './StatDiff/StatDiff.types'
import type { StatIcon } from './StatIcon/StatIcon'
import type { StatIconStylesNames } from './StatIcon/StatIcon.types'
import type { StatLabel } from './StatLabel/StatLabel'
import type { StatLabelStylesNames } from './StatLabel/StatLabel.types'
import type { StatValue } from './StatValue/StatValue'
import type { StatValueStylesNames } from './StatValue/StatValue.types'

export type StatStylesNames =
  | 'root'
  | 'body'
  | StatIconStylesNames
  | StatLabelStylesNames
  | StatValueStylesNames
  | StatDiffStylesNames

export type StatCssVariables = {
  root: '--stat-gap' | '--stat-value-fz' | '--stat-label-fz' | '--stat-diff-fz' | '--stat-icon-size'
}

export interface StatSlots {
  /** Custom content, replaces the default composition built from shorthand props */
  default?: () => VNodeChild

  /** Caption displayed above the value, takes precedence over the `label` prop */
  label?: () => VNodeChild

  /** Leading icon or illustration displayed next to the value, takes precedence over the `icon` prop */
  icon?: () => VNodeChild

  /** Content rendered before the value, takes precedence over the `prefix` prop */
  prefix?: () => VNodeChild

  /** Content rendered after the value, takes precedence over the `suffix` prop */
  suffix?: () => VNodeChild
}

/** Props declared by `Stat` itself. See `StatProps` for the full public type. */
export interface StatOwnProps extends StylesApiProps<StatFactory> {
  /** Caption displayed above the value */
  label?: string | VNode

  /** The metric value. Numbers and numeric strings are formatted with `NumberFormatter`, other strings (`'12k'`, `'N/A'`) are rendered as is */
  value?: number | string

  /** Limits the number of digits displayed after the decimal point */
  decimalScale?: number

  /** If set, trailing zeros are added to match `decimalScale` @default false */
  fixedDecimalScale?: boolean

  /** Character used as a decimal separator @default '.' */
  decimalSeparator?: string

  /** Character used to separate thousands, set to `true` for `,` */
  thousandSeparator?: string | boolean

  /** Content rendered before the value (units, currency), use the `prefix` slot for icons */
  prefix?: string

  /** Content rendered after the value (units, `%`), use the `suffix` slot for icons */
  suffix?: string

  /** A function to fully customize the value rendering, overrides `decimalScale`, separators and animation */
  formatter?: (value: number | string) => VNodeChild

  /** Trend delta. Positive renders an up indicator, negative a down indicator. With the default formatter a delta that rounds to `0%` is neutral */
  diff?: number

  /** Direction colored as an improvement. Set to `'none'` to keep all changes dimmed. @default 'up' */
  positiveDirection?: StatDiffDirection

  /** A function to format the rendered delta. By default the delta is rounded to at most 1 decimal and rendered as a signed percentage, for example `+12.4%` */
  diffFormatter?: (diff: number) => VNodeChild

  /** Visually hidden direction texts announced after the delta, used to localize the default `increase`, `decrease` and `no change` */
  diffLabels?: StatDiffLabels

  /** If set, the up/down arrow is displayed next to the delta @default true */
  withDiffIcon?: boolean

  /** If set, value changes are animated with `RollingNumber` (only applies to numeric values) @default false */
  animate?: boolean

  /** Animation duration in milliseconds, applied when `animate` is set @default 600 */
  animationDuration?: number

  /** If set, a `Skeleton` is displayed in place of the value, the diff is hidden and `aria-busy` is set on the root @default false */
  loading?: boolean

  /** Key of `theme.colors` or any valid CSS color to set the value color */
  color?: MantineColor

  /** Leading icon or illustration displayed next to the value */
  icon?: string | VNode

  /** Controls label, value, diff and icon sizes and the gap between the icon and the body @default 'md' */
  size?: MantineSize

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod
}

export interface StatProps extends Omit<BoxProps, keyof StatOwnProps>, StatOwnProps {}

export type StatFactory = Factory<{
  props: StatProps
  ref: HTMLDivElement
  slots: StatSlots
  exposed: { rootElement: Element | null }
  element: 'div'
  stylesNames: StatStylesNames
  vars: StatCssVariables
  staticComponents: {
    Label: typeof StatLabel
    Value: typeof StatValue
    Diff: typeof StatDiff
    Icon: typeof StatIcon
    Countdown: typeof StatCountdown
  }
}>
