import type { TransitionOverride } from '../Transition.types'

type MinimalTransitionOverride = TransitionOverride &
  Required<Pick<TransitionOverride, 'duration' | 'transition'>>

const defaultTransition: MinimalTransitionOverride = {
  duration: 100,
  transition: 'fade',
}

/** Merges component-level transition defaults and user `transitionProps` over the base fade. */
export function getTransitionProps(
  transitionProps: TransitionOverride | undefined,
  componentTransition: TransitionOverride | undefined,
): MinimalTransitionOverride {
  return { ...defaultTransition, ...componentTransition, ...transitionProps }
}
