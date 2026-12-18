import { createSafeContext } from '../../core'
import type { StatDiffDirection } from './StatDiff/StatDiff.types'

export interface StatContextValue {
  getStyles: (
    selector: string,
    options?: { className?: any; style?: any; classNames?: any; styles?: any },
  ) => any
  readonly unstyled: boolean | undefined
  readonly positiveDirection: StatDiffDirection | undefined
}

export const [provideStatContext, useStatContext] = createSafeContext<StatContextValue>(
  'Stat component was not found in tree',
)
