import { factory } from '../../core'
import ColorWheelComponent, { varsResolver } from './ColorWheel.vue'
import type { ColorWheelFactory } from './ColorWheel.types'
import classes from './ColorWheel.module.css'

export const ColorWheel = factory<ColorWheelFactory>(ColorWheelComponent, {
  classes,
  varsResolver,
})

export type {
  ColorWheelCssVariables,
  ColorWheelEmits,
  ColorWheelFactory,
  ColorWheelOwnProps,
  ColorWheelProps,
  ColorWheelStylesNames,
} from './ColorWheel.types'
