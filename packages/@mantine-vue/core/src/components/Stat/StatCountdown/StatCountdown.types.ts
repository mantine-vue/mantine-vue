import type { BoxProps, Factory, StylesApiProps } from '../../../core'
import type { StatFactory, StatOwnProps, StatSlots } from '../Stat.types'

export type StatCountdownSlots = Pick<StatSlots, 'label' | 'icon' | 'prefix' | 'suffix'>

export interface StatCountdownEmits {
  /** Emitted once when the target time is reached */
  finish: []

  /** Emitted on every tick with the remaining time in milliseconds */
  tick: [remainingMs: number]
}

/** Props declared by `StatCountdown` itself. See `StatCountdownProps` for the full public type. */
export interface StatCountdownOwnProps
  extends
    StylesApiProps<StatFactory>,
    Pick<StatOwnProps, 'label' | 'prefix' | 'suffix' | 'color' | 'icon' | 'size' | 'mod'> {
  /** Target time to count down to, a `Date` or a timestamp in milliseconds. A new target restarts the countdown */
  value?: number | Date

  /** dayjs-style format for the remaining time (`D`, `H`, `m`, `s`, `S`). Larger units roll into the leading token, `S` is tenths, `SS` hundredths and `SSS` milliseconds. Literals can be escaped with square brackets @default 'HH:mm:ss' */
  format?: string
}

export interface StatCountdownProps
  extends Omit<BoxProps, keyof StatCountdownOwnProps>, StatCountdownOwnProps {}

export type StatCountdownFactory = Factory<{
  props: StatCountdownProps
  ref: HTMLDivElement
  slots: StatCountdownSlots
  emits: StatCountdownEmits
  element: 'div'
}>
