import { withStaticApi } from '../../../core'
import InputWrapperComponent, { varsResolver } from './InputWrapper.vue'
import classes from '../Input.module.css'

export const InputWrapper = withStaticApi(InputWrapperComponent, { classes, varsResolver })

export type {
  InputWrapperCssVariables,
  InputWrapperOwnProps,
  InputWrapperProps,
  InputWrapperSlots,
  InputWrapperStylesNames,
} from './InputWrapper.types'
