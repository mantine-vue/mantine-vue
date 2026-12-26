import { withStaticApi } from '@mantine-vue/core'
import PdfPageComponent from './PdfPage.vue'
import classes from './PdfPage.module.css'

export const PdfPage = withStaticApi(PdfPageComponent, { classes })
