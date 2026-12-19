import { factory } from '../../core'
import { TiltLayer } from './TiltLayer/TiltLayer'
import TiltComponent, { varsResolver } from './Tilt.vue'
import type { TiltFactory } from './Tilt.types'
import classes from './Tilt.module.css'

export const Tilt = factory<TiltFactory>(TiltComponent, {
  classes,
  varsResolver,
  Layer: TiltLayer,
})

export type {
  TiltCssVariables,
  TiltFactory,
  TiltOwnProps,
  TiltProps,
  TiltSlots,
  TiltStylesNames,
} from './Tilt.types'
