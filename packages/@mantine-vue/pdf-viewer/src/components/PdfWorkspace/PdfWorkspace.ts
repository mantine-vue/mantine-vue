import { withStaticApi } from '@mantine-vue/core'
import PdfWorkspaceComponent from './PdfWorkspace.vue'
import classes from './PdfWorkspace.module.css'

export const PdfWorkspace = withStaticApi(PdfWorkspaceComponent, { classes })
