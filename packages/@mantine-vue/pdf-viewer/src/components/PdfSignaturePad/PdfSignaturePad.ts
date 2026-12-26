import { withStaticApi } from '@mantine-vue/core'
import PdfSignaturePadComponent, { varsResolver } from './PdfSignaturePad.vue'
import classes from './PdfSignaturePad.module.css'

export const PdfSignaturePad = withStaticApi(PdfSignaturePadComponent, { classes, varsResolver })
