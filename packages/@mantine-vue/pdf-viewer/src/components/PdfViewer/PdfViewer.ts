import { withStaticApi, type MantineComponentStaticProperties } from '@mantine-vue/core'
import PdfAnnotationProperties from '../parts/PdfAnnotationProperties.vue'
import PdfAttachments from '../parts/PdfAttachments.vue'
import PdfBody from '../parts/PdfBody.vue'
import PdfButton from '../parts/PdfButton.vue'
import PdfComments from '../parts/PdfComments.vue'
import PdfFieldList from '../parts/PdfFieldList.vue'
import PdfFieldProperties from '../parts/PdfFieldProperties.vue'
import PdfLayers from '../parts/PdfLayers.vue'
import PdfMoreMenu from '../parts/PdfMoreMenu.vue'
import PdfOrganizer from '../parts/PdfOrganizer.vue'
import PdfOutline from '../parts/PdfOutline.vue'
import PdfPageNavigation from '../parts/PdfPageNavigation.vue'
import PdfPages from '../parts/PdfPages.vue'
import PdfSearchPanel from '../parts/PdfSearchPanel.vue'
import PdfSignatureList from '../parts/PdfSignatureList.vue'
import PdfThumbnails from '../parts/PdfPageList.vue'
import PdfToolbar from '../parts/PdfToolbar.vue'
import PdfToolRow from '../parts/PdfToolRow.vue'
import PdfViewMenu from '../parts/PdfViewMenu.vue'
import PdfZoomControls from '../parts/PdfZoomControls.vue'
import PdfViewerComponent from './PdfViewer.vue'
import type { PdfViewerFactory } from './PdfViewer.types'
import classes from './PdfViewer.module.css'

const parts = {
  Toolbar: PdfToolbar,
  Tools: PdfToolRow,
  Body: PdfBody,
  Pages: PdfPages,
  Organizer: PdfOrganizer,
  Thumbnails: PdfThumbnails,
  Outline: PdfOutline,
  Attachments: PdfAttachments,
  Layers: PdfLayers,
  Signatures: PdfSignatureList,
  Search: PdfSearchPanel,
  Comments: PdfComments,
  AnnotationProperties: PdfAnnotationProperties,
  FieldProperties: PdfFieldProperties,
  Fields: PdfFieldList,
  PageNavigation: PdfPageNavigation,
  ZoomControls: PdfZoomControls,
  ViewMenu: PdfViewMenu,
  MoreMenu: PdfMoreMenu,
  Button: PdfButton,
}

export const PdfViewer = withStaticApi(PdfViewerComponent, {
  classes,
  ...parts,
}) as unknown as typeof PdfViewerComponent &
  MantineComponentStaticProperties<PdfViewerFactory> &
  typeof parts
