import { factory } from '../../../core'
import StatValueComponent from './StatValue.vue'
import type { StatValueFactory } from './StatValue.types'

export const StatValue = factory<StatValueFactory>(StatValueComponent)

export type {
  StatValueFactory,
  StatValueOwnProps,
  StatValueProps,
  StatValueSlots,
  StatValueStylesNames,
} from './StatValue.types'
