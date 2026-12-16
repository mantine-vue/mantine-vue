import { withStaticApi } from '../../core'
import { Combobox } from '../Combobox'
import { InputBase } from '../InputBase'
import SelectComponent from './Select.vue'

export const Select = withStaticApi(SelectComponent, {
  classes: { ...InputBase.classes, ...Combobox.classes },
})

export type {
  SelectEmits,
  SelectOptionRenderPayload,
  SelectProps,
  SelectSlots,
  SelectStylesNames,
} from './Select.types'
