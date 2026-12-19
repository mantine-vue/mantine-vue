import type { InjectionKey } from 'vue'
import { createSafeContext } from '../../core'
export interface MenuContextValue {
  opened: boolean
  hasSearch: boolean
  withInitialFocusPlaceholder: boolean
  registerSearch: () => () => void
  setSearchExitClear: (callback: (() => void) | null) => void
  toggleDropdown: () => void
  openDropdown: () => void
  closeDropdown: () => void
  closeDropdownImmediately: () => void
  /** Registers how to find the element that receives focus back when an item closes the menu. */
  setTargetElement: (getter: () => HTMLElement | null) => void
  /** Registers how to find the dropdown element. */
  setDropdownElement: (getter: () => HTMLElement | null) => void
  /** Registers an opened submenu; returns its unregister function. */
  registerOpenSub: (close: () => void) => () => void
  openedViaClick: boolean
  setOpenedViaClick: (value: boolean) => void
  closeOnItemClick: boolean
  loop: boolean
  trigger: 'click' | 'hover' | 'click-hover'
  menuItemTabIndex: -1 | 0
  getStyles: any
  unstyled?: boolean
  alignItemsLabels: 'all' | 'with-indicators' | 'none'
  checkIcon?: any
}
export const [provideMenuContext, useMenuContext, MenuContextKey] =
  createSafeContext<MenuContextValue>('Menu component was not found in the tree')

/** Provided by `Menu.Sub`, so its inner `Menu` knows it is a submenu of the enclosing one. */
export const MenuSubMarkerKey: InjectionKey<boolean> = Symbol('MenuSubMarker')
