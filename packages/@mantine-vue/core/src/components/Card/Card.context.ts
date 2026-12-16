import { createSafeContext } from '../../core'

export interface CardContextValue {
  getStyles: (
    selector: string,
    options?: { className?: any; style?: any; classNames?: any; styles?: any },
  ) => any
}

export const [provideCardContext, useCardContext] = createSafeContext<CardContextValue>(
  'Card component was not found in tree',
)
