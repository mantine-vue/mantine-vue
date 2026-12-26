import { withStaticApi } from '@mantine-vue/core'
import PdfCompareComponent, { varsResolver } from './PdfCompare.vue'
import classes from './PdfCompare.module.css'

export const PdfCompare = withStaticApi(PdfCompareComponent, { classes, varsResolver })
