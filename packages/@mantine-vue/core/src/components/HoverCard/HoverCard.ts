import { withStaticApi } from '../../core'
import HoverCardComponent from './HoverCard.vue'
import { HoverCardDropdown } from './HoverCardDropdown/HoverCardDropdown'
import { HoverCardGroup } from './HoverCardGroup/HoverCardGroup'
import { HoverCardTarget } from './HoverCardTarget/HoverCardTarget'

/** `Popover` whose open state is driven by hovering the target. */
export const HoverCard = withStaticApi(HoverCardComponent, {
  Target: HoverCardTarget,
  Dropdown: HoverCardDropdown,
  Group: HoverCardGroup,
})

export type {
  HoverCardEvents,
  HoverCardOwnProps,
  HoverCardProps,
  HoverCardSlots,
} from './HoverCard.types'
