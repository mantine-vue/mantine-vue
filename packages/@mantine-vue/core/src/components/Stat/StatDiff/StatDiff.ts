import { factory } from '../../../core'
import StatDiffComponent from './StatDiff.vue'
import type { StatDiffFactory } from './StatDiff.types'

export const StatDiff = factory<StatDiffFactory>(StatDiffComponent)

export type {
  StatDiffDirection,
  StatDiffFactory,
  StatDiffLabels,
  StatDiffOwnProps,
  StatDiffProps,
  StatDiffSlots,
  StatDiffStylesNames,
} from './StatDiff.types'
