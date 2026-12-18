import { factory } from '../../../core'
import TiltLayerComponent from './TiltLayer.vue'
import type { TiltLayerFactory } from './TiltLayer.types'
import classes from '../Tilt.module.css'

export const TiltLayer = factory<TiltLayerFactory>(TiltLayerComponent, {
  classes,
})

export type {
  TiltLayerFactory,
  TiltLayerOwnProps,
  TiltLayerProps,
  TiltLayerSlots,
  TiltLayerStylesNames,
} from './TiltLayer.types'
