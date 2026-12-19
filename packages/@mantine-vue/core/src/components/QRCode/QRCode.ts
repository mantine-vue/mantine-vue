import { factory } from '../../core'
import QRCodeComponent, { varsResolver } from './QRCode.vue'
import type { QRCodeFactory } from './QRCode.types'
import classes from './QRCode.module.css'

export const QRCode = factory<QRCodeFactory>(QRCodeComponent, {
  classes,
  varsResolver,
})

export type {
  QRCodeCssVariables,
  QRCodeFactory,
  QRCodeOwnProps,
  QRCodeProps,
  QRCodeSlots,
  QRCodeStylesNames,
} from './QRCode.types'
