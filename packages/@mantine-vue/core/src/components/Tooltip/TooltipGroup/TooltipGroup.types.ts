import type { VNodeChild } from 'vue'

export interface TooltipGroupContextValue {
  /** Always `true`; lets a child detect that it is inside a group. */
  withinGroup: boolean

  /** Shared open delay in ms. */
  openDelay: number

  /** Shared close delay in ms. */
  closeDelay: number

  /** Id of the tooltip of the group that is currently open, `null` when none is. */
  currentId: string | null

  /** Marks a tooltip of the group as the open one. */
  setCurrentId: (id: string | null) => void
}

export interface TooltipGroupSlots {
  /** `Tooltip` components that share the group delays. */
  default?: () => VNodeChild
}

/** Props declared by `TooltipGroup` itself. */
export interface TooltipGroupProps {
  /**
   * Delay in ms before the tooltip is opened.
   *
   * @default 0
   */
  openDelay?: number

  /**
   * Delay in ms before the tooltip is closed.
   *
   * @default 0
   */
  closeDelay?: number
}
