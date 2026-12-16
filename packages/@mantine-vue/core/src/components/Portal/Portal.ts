import { withStaticApi } from '../../core'
import PortalComponent from './Portal.vue'

export const Portal = withStaticApi(PortalComponent, {})

export type { PortalOwnProps, PortalProps, PortalSlots } from './Portal.types'
