import { createVueDemo } from '@/demo'
import UsageDemo from './QRCode.demo.usage.vue'
import usageCode from './QRCode.demo.usage.vue?raw'
import SizesDemo from './QRCode.demo.sizes.vue'
import sizesCode from './QRCode.demo.sizes.vue?raw'
import ColorsDemo from './QRCode.demo.colors.vue'
import colorsCode from './QRCode.demo.colors.vue?raw'
import ErrorCorrectionDemo from './QRCode.demo.errorCorrection.vue'
import errorCorrectionCode from './QRCode.demo.errorCorrection.vue?raw'
import LogoDemo from './QRCode.demo.logo.vue'
import logoCode from './QRCode.demo.logo.vue?raw'
import CustomRenderDemo from './QRCode.demo.customRender.vue'
import customRenderCode from './QRCode.demo.customRender.vue?raw'

export const CoreQRCodeDemos = {
  usage: createVueDemo(UsageDemo, usageCode, { centered: true }),
  sizes: createVueDemo(SizesDemo, sizesCode, { centered: true }),
  colors: createVueDemo(ColorsDemo, colorsCode, { centered: true }),
  errorCorrection: createVueDemo(ErrorCorrectionDemo, errorCorrectionCode, { centered: true }),
  logo: createVueDemo(LogoDemo, logoCode, { centered: true }),
  customRender: createVueDemo(CustomRenderDemo, customRenderCode, { centered: true }),
}
