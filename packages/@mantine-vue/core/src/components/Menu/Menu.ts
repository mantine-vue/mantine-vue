import { withStaticApi } from '../../core'
import MenuComponent from './Menu.vue'
import MenuCheckboxItemComponent from './MenuCheckboxItem.vue'
import MenuContextMenuComponent from './MenuContextMenu.vue'
import MenuDividerComponent from './MenuDivider.vue'
import MenuDropdownComponent from './MenuDropdown.vue'
import MenuItemComponent from './MenuItem.vue'
import MenuLabelComponent from './MenuLabel.vue'
import MenuRadioItemComponent from './MenuRadioItem.vue'
import MenuSearchComponent from './MenuSearch.vue'
import MenuSubComponent from './MenuSub.vue'
import MenuSubDropdownComponent from './MenuSubDropdown.vue'
import MenuSubItemComponent from './MenuSubItem.vue'
import MenuSubTargetComponent from './MenuSubTarget.vue'
import MenuTargetComponent from './MenuTarget.vue'
import { createMenuSelectGroup } from './create-menu-select-group'
import { MenuCheckboxGroupKey, MenuRadioGroupKey } from './Menu.select-context'
import classes from './Menu.module.css'

export const MenuTarget = withStaticApi(MenuTargetComponent, {})
export const MenuDropdown = withStaticApi(MenuDropdownComponent, { classes })
export const MenuItem = withStaticApi(MenuItemComponent, { classes })
export const MenuLabel = withStaticApi(MenuLabelComponent, { classes })
export const MenuDivider = withStaticApi(MenuDividerComponent, { classes })
export const MenuSearch = MenuSearchComponent
export const MenuCheckboxItem = MenuCheckboxItemComponent
export const MenuRadioItem = MenuRadioItemComponent
export const MenuContextMenu = MenuContextMenuComponent
export const MenuSubTarget = withStaticApi(MenuSubTargetComponent, {})
export const MenuSubDropdown = withStaticApi(MenuSubDropdownComponent, { classes })
export const MenuSubItem = withStaticApi(MenuSubItemComponent, { classes })

export const MenuCheckboxGroup = createMenuSelectGroup(MenuCheckboxGroupKey, true)
export const MenuRadioGroup = createMenuSelectGroup(MenuRadioGroupKey, false)

export const MenuSub = withStaticApi(MenuSubComponent, {
  Target: MenuSubTarget,
  Dropdown: MenuSubDropdown,
  Item: MenuSubItem,
})

export const Menu = withStaticApi(MenuComponent, {
  classes,
  Item: MenuItem,
  Label: MenuLabel,
  Dropdown: MenuDropdown,
  Target: MenuTarget,
  Divider: MenuDivider,
  Search: MenuSearch,
  Sub: MenuSub,
  CheckboxItem: MenuCheckboxItem,
  CheckboxGroup: MenuCheckboxGroup,
  RadioItem: MenuRadioItem,
  RadioGroup: MenuRadioGroup,
  ContextMenu: MenuContextMenu,
})

export type {
  MenuCheckIconSlotProps,
  MenuCheckboxGroupProps,
  MenuCheckboxItemProps,
  MenuCheckboxItemSlots,
  MenuContextMenuProps,
  MenuDividerProps,
  MenuDropdownProps,
  MenuItemProps,
  MenuItemSlots,
  MenuLabelProps,
  MenuProps,
  MenuRadioGroupProps,
  MenuRadioItemProps,
  MenuRadioItemSlots,
  MenuSearchProps,
  MenuSlots,
  MenuStylesNames,
  MenuSubDropdownProps,
  MenuSubItemProps,
  MenuSubProps,
  MenuSubTargetProps,
  MenuTargetProps,
} from './Menu.types'
