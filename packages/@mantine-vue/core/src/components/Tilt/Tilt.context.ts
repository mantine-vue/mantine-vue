import { createSafeContext } from '../../core'

export interface TiltContextValue {
  getStyles: (
    selector: string,
    options?: { className?: any; style?: any; classNames?: any; styles?: any },
  ) => any
  readonly roll: number
  readonly tilt: number
  readonly transition: string
}

export const [provideTiltContext, useTiltContext] = createSafeContext<TiltContextValue>(
  'Tilt component was not found in tree',
)
