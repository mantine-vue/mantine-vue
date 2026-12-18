import { factory } from '../../../core'
import StatCountdownComponent from './StatCountdown.vue'
import type { StatCountdownFactory } from './StatCountdown.types'

export const StatCountdown = factory<StatCountdownFactory>(StatCountdownComponent)

export type {
  StatCountdownEmits,
  StatCountdownFactory,
  StatCountdownOwnProps,
  StatCountdownProps,
  StatCountdownSlots,
} from './StatCountdown.types'
