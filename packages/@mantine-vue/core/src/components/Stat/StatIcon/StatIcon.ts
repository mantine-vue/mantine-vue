import { factory } from '../../../core'
import StatIconComponent from './StatIcon.vue'
import type { StatIconFactory } from './StatIcon.types'

export const StatIcon = factory<StatIconFactory>(StatIconComponent)

export type {
  StatIconFactory,
  StatIconOwnProps,
  StatIconProps,
  StatIconSlots,
  StatIconStylesNames,
} from './StatIcon.types'
