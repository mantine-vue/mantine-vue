import { withStaticApi } from '../../core'
import OptionalPortalComponent from './OptionalPortal.vue'

export const OptionalPortal = withStaticApi(OptionalPortalComponent, {})
export type {
  OptionalPortalOwnProps,
  OptionalPortalProps,
  OptionalPortalSlots,
} from './OptionalPortal.types'
