import { createSafeContext } from '../../core'

export interface TabsContextValue {
  id: string
  value: string | null
  orientation?: 'horizontal' | 'vertical'
  loop?: boolean
  activateTabWithKeyboard?: boolean
  allowTabDeactivation?: boolean
  onChange: (value: string | null) => void
  getTabId: (value: string) => string
  getPanelId: (value: string) => string

  /** Registers a mounted panel for `value`, returns the function that unregisters it. */
  registerPanel: (value: string) => () => void

  /** Whether a panel for `value` is mounted, so its tab can point `aria-controls` at it. */
  hasPanel: (value: string) => boolean
  variant?: string
  color?: string
  radius?: string | number
  inverted?: boolean
  keepMounted?: boolean
  placement?: 'right' | 'left'
  unstyled?: boolean
  getStyles: (
    selector: string,
    options?: {
      className?: any
      style?: any
      classNames?: any
      styles?: any
      props?: any
      variant?: string
    },
  ) => any
}

export const [provideTabsContext, useTabsContext] = createSafeContext<TabsContextValue>(
  'Tabs component was not found in the tree',
)
