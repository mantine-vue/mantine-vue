import type { VNodeChild } from 'vue'
import type { SplitterPaneSize } from '@mantine-vue/hooks'
import type { BoxMod, BoxProps, Factory } from '../../../core'

export type SplitterPaneStylesNames = 'pane'

export interface SplitterPaneSlots {
  /** Pane content. */
  default?: () => VNodeChild
}

/** Props declared by `SplitterPane` itself. See `SplitterPaneProps` for the full public type. */
export interface SplitterPaneOwnProps {
  /**
   * Size the pane starts at. A `number` or `%` is a flexible size that shares the leftover
   * space, `px` and `rem` are fixed sizes. A bare number is treated as a percentage.
   */
  defaultSize: SplitterPaneSize

  /**
   * Smallest size the pane can be resized to, in the same units as `defaultSize`.
   *
   * @default 0
   */
  min?: SplitterPaneSize

  /** Largest size the pane can be resized to, in the same units as `defaultSize`. */
  max?: SplitterPaneSize

  /**
   * If set, the pane can be collapsed by dragging it below `collapseThreshold`.
   *
   * @default false
   */
  collapsible?: boolean

  /** Size below which a collapsible pane snaps closed, `min` by default. */
  collapseThreshold?: SplitterPaneSize

  /** Position of this pane within the splitter, assigned by the parent `Splitter`. */
  __index?: number

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod

  /** Class names applied to the compound selectors the pane renders. */
  classNames?: Partial<Record<SplitterPaneStylesNames, string>> | ((...args: any[]) => any)

  /** Inline styles applied to the compound selectors the pane renders. */
  styles?: Partial<Record<SplitterPaneStylesNames, any>> | ((...args: any[]) => any)

  /** CSS variables applied to the compound selectors the pane renders. */
  vars?: any
}

export interface SplitterPaneProps
  extends Omit<BoxProps, keyof SplitterPaneOwnProps>, SplitterPaneOwnProps {}

export type SplitterPaneFactory = Factory<{
  props: SplitterPaneProps
  ref: HTMLDivElement
  slots: SplitterPaneSlots
  element: 'div'
  stylesNames: SplitterPaneStylesNames
}>
