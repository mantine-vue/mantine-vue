import { withStaticApi } from '../../core'
import TourComponent, { varsResolver } from './Tour.vue'
import TourRootComponent from './TourRoot.vue'
import TourStepComponent from './TourStep.vue'
import TourOverlayComponent from './TourOverlay.vue'
import TourTooltipComponent from './TourTooltip.vue'
import TourBeaconComponent from './TourBeacon.vue'
import TourTitleComponent from './TourTitle.vue'
import TourBodyComponent from './TourBody.vue'
import TourCloseButtonComponent from './TourCloseButton.vue'
import TourNavigationComponent from './TourNavigation.vue'
import classes from './Tour.module.css'

const TourRoot = withStaticApi(TourRootComponent, { classes, varsResolver })
const TourStep = withStaticApi(TourStepComponent, {})
const TourOverlay = withStaticApi(TourOverlayComponent, {})
const TourTooltip = withStaticApi(TourTooltipComponent, { classes })
const TourBeacon = withStaticApi(TourBeaconComponent, { classes })
const TourTitle = withStaticApi(TourTitleComponent, { classes })
const TourBody = withStaticApi(TourBodyComponent, { classes })
const TourCloseButton = withStaticApi(TourCloseButtonComponent, {})
const TourNavigation = withStaticApi(TourNavigationComponent, {})

export {
  TourRoot,
  TourStep,
  TourOverlay,
  TourTooltip,
  TourBeacon,
  TourTitle,
  TourBody,
  TourCloseButton,
  TourNavigation,
}
export const Tour = withStaticApi(TourComponent, {
  classes,
  varsResolver,
  Root: TourRoot,
  Step: TourStep,
  Overlay: TourOverlay,
  Tooltip: TourTooltip,
  Beacon: TourBeacon,
  Title: TourTitle,
  Body: TourBody,
  CloseButton: TourCloseButton,
  Navigation: TourNavigation,
})
export type * from './Tour.types'
