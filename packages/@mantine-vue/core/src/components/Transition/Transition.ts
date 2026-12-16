import TransitionComponent from './Transition.vue'

export const Transition = TransitionComponent

export type {
  TransitionEmits,
  TransitionOverride,
  TransitionProps,
  TransitionSlots,
} from './Transition.types'
export type { MantineTransition } from './transitions'
export { getTransitionProps } from './get-transition-props/get-transition-props'
