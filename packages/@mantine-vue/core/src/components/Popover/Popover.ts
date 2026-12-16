import { withStaticApi } from '../../core'
import PopoverComponent, { varsResolver } from './Popover.vue'
import PopoverContextMenuComponent from './PopoverContextMenu.vue'
import PopoverDropdownComponent from './PopoverDropdown.vue'
import PopoverTargetComponent from './PopoverTarget.vue'
import classes from './Popover.module.css'

export const PopoverTarget = withStaticApi(PopoverTargetComponent, {})
export const PopoverDropdown = withStaticApi(PopoverDropdownComponent, { classes })
export const PopoverContextMenu = withStaticApi(PopoverContextMenuComponent, {})

export const Popover = withStaticApi(PopoverComponent, {
  classes,
  varsResolver,
  Target: PopoverTarget,
  Dropdown: PopoverDropdown,
  ContextMenu: PopoverContextMenu,
})

export type {
  PopoverContextMenuProps,
  PopoverContextMenuSlots,
  PopoverCssVariables,
  PopoverDropdownProps,
  PopoverDropdownSlots,
  PopoverMiddlewares,
  PopoverProps,
  PopoverSlots,
  PopoverStylesNames,
  PopoverTargetProps,
  PopoverTargetSlots,
  PopoverWidth,
} from './Popover.types'
