import {
  useSplitter as useSplitterHook,
  type SplitterPaneSize,
  type SplitterStep,
  type UseSplitterPanel,
  type UseSplitterRedistributeFn,
} from '@mantine-vue/hooks'

export type {
  SplitterPaneSize,
  SplitterStep,
  UseSplitterPanel,
  UseSplitterRedistributeFn,
  UseSplitterRedistributeInput,
  UseSplitterResolvedPanel,
} from '@mantine-vue/hooks'

export type SplitterOrientation = 'horizontal' | 'vertical'

export interface UseSplitterOptions {
  panels: () => UseSplitterPanel[]
  orientation: () => SplitterOrientation
  sizes: () => SplitterPaneSize[] | undefined
  onSizeChange: (sizes: SplitterPaneSize[]) => void
  onResizeStart?: (handleIndex: number) => void
  onResizeEnd?: (handleIndex: number, sizes: SplitterPaneSize[]) => void
  onCollapseChange?: (panelIndex: number, collapsed: boolean) => void
  redistribute: () => 'nearest' | 'equal' | UseSplitterRedistributeFn | undefined
  step: () => SplitterStep | undefined
  shiftStep: () => SplitterStep | undefined
  dir: () => 'ltr' | 'rtl'
  resetOnDoubleClick: () => boolean
}

export interface UseSplitterReturnValue {
  /** Current pane sizes, each value keeps the unit it was declared in */
  readonly sizes: SplitterPaneSize[]
  /** Whether sizes are tracked in pixels because any size or step uses a fixed `px`/`rem` unit */
  readonly pixelMode: boolean
  readonly collapsed: boolean[]
  readonly activeHandle: number
  setContainer: (node: any) => void
  getHandleProps: (index: number, disabled?: boolean) => Record<string, any>
  setSizes: (sizes: SplitterPaneSize[]) => void
  collapse: (panelIndex: number) => void
  expand: (panelIndex: number) => void
  toggleCollapse: (panelIndex: number) => void
  reset: (handleIndex: number) => void
}

/** Adapts `useSplitter` from `@mantine-vue/hooks` to props and template listeners of `Splitter`. */
export function useSplitter(options: UseSplitterOptions): UseSplitterReturnValue {
  const splitter = useSplitterHook({
    get panels() {
      return options.panels()
    },
    get orientation() {
      return options.orientation()
    },
    get redistribute() {
      return options.redistribute()
    },
    get step() {
      return options.step()
    },
    get shiftStep() {
      return options.shiftStep()
    },
    get dir() {
      return options.dir()
    },
    get resetOnDoubleClick() {
      return options.resetOnDoubleClick()
    },
    sizes: options.sizes,
    onSizeChange: options.onSizeChange,
    onResizeStart: options.onResizeStart,
    onResizeEnd: options.onResizeEnd,
    onCollapseChange: options.onCollapseChange,
  })

  return {
    get sizes() {
      return splitter.sizes.value
    },
    get pixelMode() {
      return splitter.pixelMode.value
    },
    get collapsed() {
      return splitter.collapsed.value
    },
    get activeHandle() {
      return splitter.activeHandle.value
    },
    setContainer: splitter.ref,
    getHandleProps: (index, disabled) => {
      const { tabIndex, onKeyDown, onDoubleClick, ...handleProps } = splitter.getHandleProps({
        index,
        disabled,
      })
      return {
        ...handleProps,
        tabindex: tabIndex,
        onKeydown: onKeyDown,
        onDblclick: onDoubleClick,
      }
    },
    setSizes: splitter.setSizes,
    collapse: splitter.collapse,
    expand: splitter.expand,
    toggleCollapse: splitter.toggleCollapse,
    reset: splitter.reset,
  }
}
