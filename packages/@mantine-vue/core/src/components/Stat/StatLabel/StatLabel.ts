import { factory } from '../../../core'
import StatLabelComponent from './StatLabel.vue'
import type { StatLabelFactory } from './StatLabel.types'

export const StatLabel = factory<StatLabelFactory>(StatLabelComponent)

export type {
  StatLabelFactory,
  StatLabelOwnProps,
  StatLabelProps,
  StatLabelSlots,
  StatLabelStylesNames,
} from './StatLabel.types'
