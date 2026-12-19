import { factory } from '../../core'
import { StatCountdown } from './StatCountdown/StatCountdown'
import { StatDiff } from './StatDiff/StatDiff'
import { StatIcon } from './StatIcon/StatIcon'
import { StatLabel } from './StatLabel/StatLabel'
import { StatValue } from './StatValue/StatValue'
import StatComponent, { varsResolver } from './Stat.vue'
import type { StatFactory } from './Stat.types'
import classes from './Stat.module.css'

export const Stat = factory<StatFactory>(StatComponent, {
  classes,
  varsResolver,
  Label: StatLabel,
  Value: StatValue,
  Diff: StatDiff,
  Icon: StatIcon,
  Countdown: StatCountdown,
})

export type {
  StatCssVariables,
  StatFactory,
  StatOwnProps,
  StatProps,
  StatSlots,
  StatStylesNames,
} from './Stat.types'
