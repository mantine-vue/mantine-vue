import { withStaticApi } from '../../../core'
import { InputWrapper } from '../../Input'
import RadioGroupComponent from './RadioGroup.vue'

export const RadioGroup = withStaticApi(RadioGroupComponent, {
  classes: InputWrapper.classes,
})

export { RadioGroupContextKey, useRadioGroupContext } from './RadioGroup.context'
export type {
  RadioGroupContextValue,
  RadioGroupOwnProps,
  RadioGroupProps,
  RadioGroupSlots,
} from './RadioGroup.types'
