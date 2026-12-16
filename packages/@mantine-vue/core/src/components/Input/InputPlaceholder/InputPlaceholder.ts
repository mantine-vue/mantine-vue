import { factory } from '../../../core'
import InputPlaceholderComponent from './InputPlaceholder.vue'
import type { InputPlaceholderFactory } from './InputPlaceholder.types'
import classes from '../Input.module.css'

export const InputPlaceholder = factory<InputPlaceholderFactory>(InputPlaceholderComponent, {
  classes,
})
export type {
  InputPlaceholderOwnProps,
  InputPlaceholderProps,
  InputPlaceholderSlots,
  InputPlaceholderStylesNames,
  InputPlaceholderFactory,
} from './InputPlaceholder.types'
