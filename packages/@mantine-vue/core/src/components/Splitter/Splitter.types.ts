import type { SplitterPane } from './SplitterPane/SplitterPane'
import type { VNodeChild } from 'vue'
import type { SplitterPaneSize, SplitterStep, VueRefTarget } from '@mantine-vue/hooks'
import type { BoxMod, BoxProps, StylesApiProps, Factory } from '../../core'
import type { UseSplitterRedistributeFn, UseSplitterReturnValue } from './use-splitter'

export type SplitterStylesNames = 'root' | 'handle' | 'thumb' | 'pane'

export type SplitterCssVariables = '--splitter-line-size' | '--splitter-handle-color'

export interface SplitterSlots {
  /** `Splitter.Pane` children. Resize handles are inserted between them. */
  default?: () => VNodeChild

  /** Icon rendered inside every resize handle. Alternative to the `handleIcon` prop. */
  handleIcon?: () => VNodeChild
}

/** Props returned by `getHandleProps` and applied to an individual resize handle. */
export interface SplitterHandleProps {
  /** Determines whether the thumb with grip icon is displayed, overrides the root `withHandle` prop */
  withHandle?: boolean

  /** Disables dragging, keyboard resizing and double-click reset for this handle */
  disabled?: boolean

  /** Class added to the handle element */
  class?: any

  /** Style added to the handle element */
  style?: any

  /** Element modifiers transformed into `data-` attributes */
  mod?: BoxMod

  /** Any other attribute, `data-*` attribute or event listener passed to the handle element */
  [key: string]: any
}

/** Props declared by `Splitter` itself. See `SplitterProps` for the full public type. */
export interface SplitterOwnProps extends StylesApiProps<SplitterFactory> {
  /**
   * Direction the panes are laid out in.
   *
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical'

  /**
   * Sizes of the panes, bound with `v-model:sizes`. Each value keeps the unit it was
   * declared in: a `number` or `%` is a flexible size, `px` and `rem` are fixed sizes.
   * The splitter is uncontrolled when not set.
   */
  sizes?: SplitterPaneSize[]

  /**
   * How the space freed by a resize is distributed across the other panes. `nearest`
   * gives it to the adjacent pane, `equal` shares it between all of them.
   */
  redistribute?: 'nearest' | 'equal' | UseSplitterRedistributeFn

  /**
   * Distance a handle moves by with each arrow key press. A `number` or `%` is a
   * percentage of the splitter, `px` and `rem` are resolved to pixels.
   *
   * @default 1
   */
  step?: SplitterStep

  /**
   * Distance a handle moves by when an arrow key is pressed with `Shift`. A `number` or
   * `%` is a percentage of the splitter, `px` and `rem` are resolved to pixels.
   *
   * @default 10
   */
  shiftStep?: SplitterStep

  /**
   * Thickness of the line between two panes.
   *
   * @default 2
   */
  lineSize?: number | string

  /** Key of `theme.colors` or any valid CSS color used by the handle. */
  handleColor?: string

  /**
   * Icon rendered inside every resize handle.
   * Can also be set with the `handleIcon` slot – the slot takes precedence.
   */
  handleIcon?: VNodeChild

  /**
   * If set, a grip thumb is rendered in the middle of every handle.
   *
   * @default true
   */
  withHandle?: boolean

  /** Returns props for the handle between panes at `index` and `index + 1` */
  getHandleProps?: (index: number) => SplitterHandleProps

  /**
   * If set, double clicking a handle resets the adjacent panes to their default sizes.
   *
   * @default true
   */
  resetOnDoubleClick?: boolean

  /** Ref assigned the splitter controller, for driving the panes from the outside. */
  splitterRef?: VueRefTarget<UseSplitterReturnValue>

  /** Element modifiers transformed into `data-` attributes, for example, `{ 'data-size': 'xl' }`, falsy values are removed */
  mod?: BoxMod
}

export interface SplitterProps extends Omit<BoxProps, keyof SplitterOwnProps>, SplitterOwnProps {}

export interface SplitterEmits {
  /** Emitted with the next sizes whenever a handle is moved, bound with `v-model:sizes`. */
  'update:sizes': [sizes: SplitterPaneSize[]]

  /** Emitted with the next sizes whenever a handle is moved. */
  'size-change': [sizes: SplitterPaneSize[]]

  /** Emitted with the handle index when a resize starts. */
  'resize-start': [handleIndex: number]

  /** Emitted with the handle index and the final sizes when a resize ends. */
  'resize-end': [handleIndex: number, sizes: SplitterPaneSize[]]

  /** Emitted when a collapsible pane is collapsed or expanded. */
  'collapse-change': [panelIndex: number, collapsed: boolean]
}

export type SplitterFactory = Factory<{
  props: SplitterProps
  ref: HTMLDivElement
  slots: SplitterSlots
  emits: SplitterEmits
  element: 'div'
  stylesNames: SplitterStylesNames
  vars: { root: SplitterCssVariables }
  staticComponents: {
    Pane: typeof SplitterPane
  }
}>
