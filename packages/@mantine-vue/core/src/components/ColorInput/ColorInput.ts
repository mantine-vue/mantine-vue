import { withStaticApi } from '../../core'
import { InputBase } from '../InputBase'
import ColorInputComponent, { varsResolver } from './ColorInput.vue'
import classes from './ColorInput.module.css'

export const ColorInput = withStaticApi(ColorInputComponent, {
  classes: { ...InputBase.classes, ...classes },
  varsResolver,
})

export type { ColorInputProps, ColorInputSlots, ColorInputStylesNames } from './ColorInput.types'
