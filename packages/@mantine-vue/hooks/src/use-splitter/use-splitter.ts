import {
  computed,
  onBeforeUnmount,
  ref,
  type ComponentPublicInstance,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import { useUncontrolled } from '../use-uncontrolled/use-uncontrolled'

export interface UseSplitterPanel {
  /** Initial size as percentage (0-100). All panels must sum to 100. */
  defaultSize: number
  /** Minimum size percentage, `0` by default */
  min?: number
  /** Maximum size percentage, `100` by default */
  max?: number
  /** Whether this panel can be collapsed, `false` by default */
  collapsible?: boolean
  /** Size below which the panel snaps to collapsed (percentage), defaults to `min` */
  collapseThreshold?: number
}

export interface UseSplitterRedistributeInput {
  /** Current sizes before applying delta */
  sizes: number[]
  /** Panel configurations */
  panels: UseSplitterPanel[]
  /** Index of the handle being dragged */
  handleIndex: number
  /** Requested size change in percentage (positive = grow before-panel) */
  delta: number
}

export type UseSplitterRedistributeFn = (input: UseSplitterRedistributeInput) => number[]

export interface UseSplitterOptions {
  /** Panel configuration array (minimum 2 panels) */
  panels: UseSplitterPanel[]
  /** Layout direction, `'horizontal'` by default */
  orientation?: 'horizontal' | 'vertical'
  /** Controlled sizes (percentages summing to 100) */
  sizes?: MaybeRefOrGetter<number[] | undefined>
  /** Called during resize with updated sizes */
  onSizeChange?: (sizes: number[]) => void
  /** Called when drag starts */
  onResizeStart?: (handleIndex: number) => void
  /** Called when drag ends */
  onResizeEnd?: (handleIndex: number, sizes: number[]) => void
  /** Called when a panel collapses or expands */
  onCollapseChange?: (panelIndex: number, collapsed: boolean) => void
  /** How to borrow space from non-adjacent panels when the immediate neighbor is at its min/max.
   * `'nearest'` takes from the nearest panel in the drag direction first.
   * `'equal'` distributes equally among all panels in the drag direction.
   * A function receives sizes, panels, handleIndex and delta, and returns new sizes.
   * When not set, only the two adjacent panels are affected. */
  redistribute?: 'nearest' | 'equal' | UseSplitterRedistributeFn
  /** Keyboard step size in percentage, `1` by default */
  step?: number
  /** Shift+arrow step size in percentage, `10` by default */
  shiftStep?: number
  /** Text direction for keyboard nav, `'ltr'` by default */
  dir?: 'ltr' | 'rtl'
  /** Restore the two panels adjacent to a handle to their default ratio (preserving their combined size) when the handle is double-clicked, `true` by default */
  resetOnDoubleClick?: boolean
  /** Enable/disable the hook, `true` by default */
  enabled?: boolean
}

export interface UseSplitterReturnValue {
  /** Ref callback for the container element */
  ref: (node: Element | ComponentPublicInstance | null) => void
  /** Current panel sizes as percentages */
  sizes: Ref<number[]>
  /** Which panels are currently collapsed */
  collapsed: Ref<boolean[]>
  /** Index of handle being dragged, or -1 */
  activeHandle: Ref<number>
  /** Get props to spread on each resize handle, optionally disabling its pointer and keyboard interactions */
  getHandleProps: (input: { index: number; disabled?: boolean }) => {
    ref: (node: Element | ComponentPublicInstance | null) => void
    role: 'separator'
    'aria-orientation': 'horizontal' | 'vertical'
    'aria-valuenow': number
    'aria-valuemin': number
    'aria-valuemax': number
    'aria-disabled': boolean | undefined
    tabIndex: number
    onKeyDown: (event: KeyboardEvent) => void
    onDoubleClick: (event: MouseEvent) => void
    'data-active': boolean | undefined
    'data-orientation': 'horizontal' | 'vertical'
    'data-index': number
    'data-disabled': boolean | undefined
  }
  /** Programmatically set sizes */
  setSizes: (sizes: number[]) => void
  /** Collapse a panel */
  collapse: (panelIndex: number) => void
  /** Expand a collapsed panel */
  expand: (panelIndex: number) => void
  /** Toggle collapse of a panel */
  toggleCollapse: (panelIndex: number) => void
  /** Reset the two panels adjacent to a handle to their default ratio, preserving
   * their combined size */
  reset: (handleIndex: number) => void
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function getMin(panel: UseSplitterPanel): number {
  return panel.min ?? 0
}

function getMax(panel: UseSplitterPanel): number {
  return panel.max ?? 100
}

function getCollapseThreshold(panel: UseSplitterPanel): number {
  return panel.collapseThreshold ?? getMin(panel)
}

interface SplitterInternalState {
  isDragging: boolean
  handleIndex: number
  startPointer: number
  containerSize: number
  startSizes: number[]
  preCollapseSizes: number[]
}

function createInitialInternalState(): SplitterInternalState {
  return {
    isDragging: false,
    handleIndex: -1,
    startPointer: 0,
    containerSize: 0,
    startSizes: [],
    preCollapseSizes: [],
  }
}

function checkCollapse(
  sizes: number[],
  panels: UseSplitterPanel[],
  handleIndex: number,
  delta: number,
): number[] | null {
  const beforeIdx = handleIndex
  const afterIdx = handleIndex + 1
  const beforePanel = panels[beforeIdx]
  const afterPanel = panels[afterIdx]

  const rawBefore = sizes[beforeIdx] + delta
  const rawAfter = sizes[afterIdx] - delta

  if (
    beforePanel.collapsible &&
    rawBefore < getCollapseThreshold(beforePanel) &&
    rawBefore < sizes[beforeIdx]
  ) {
    const result = [...sizes]
    result[afterIdx] += result[beforeIdx]
    result[beforeIdx] = 0
    return result
  }

  if (
    afterPanel.collapsible &&
    rawAfter < getCollapseThreshold(afterPanel) &&
    rawAfter < sizes[afterIdx]
  ) {
    const result = [...sizes]
    result[beforeIdx] += result[afterIdx]
    result[afterIdx] = 0
    return result
  }

  return null
}

function applyAdjacentOnly(
  sizes: number[],
  panels: UseSplitterPanel[],
  handleIndex: number,
  delta: number,
): number[] {
  const result = [...sizes]
  const beforeIdx = handleIndex
  const afterIdx = handleIndex + 1

  const total = result[beforeIdx] + result[afterIdx]
  const effectiveBeforeMax = Math.min(getMax(panels[beforeIdx]), total - getMin(panels[afterIdx]))
  const effectiveBeforeMin = Math.max(getMin(panels[beforeIdx]), total - getMax(panels[afterIdx]))
  const newBefore = clamp(result[beforeIdx] + delta, effectiveBeforeMin, effectiveBeforeMax)
  result[beforeIdx] = newBefore
  result[afterIdx] = total - newBefore
  return result
}

function redistributeNearest(
  sizes: number[],
  panels: UseSplitterPanel[],
  handleIndex: number,
  delta: number,
): number[] {
  const result = [...sizes]

  if (delta > 0) {
    const growIdx = handleIndex
    const maxGrow = getMax(panels[growIdx]) - result[growIdx]
    const wantedGrow = Math.min(delta, maxGrow)

    let taken = 0
    for (let i = handleIndex + 1; i < result.length && taken < wantedGrow; i += 1) {
      const canGive = result[i] - getMin(panels[i])
      const take = Math.min(canGive, wantedGrow - taken)
      result[i] -= take
      taken += take
    }

    result[growIdx] += taken
  } else if (delta < 0) {
    const growIdx = handleIndex + 1
    const maxGrow = getMax(panels[growIdx]) - result[growIdx]
    const wantedGrow = Math.min(Math.abs(delta), maxGrow)

    let taken = 0
    for (let i = handleIndex; i >= 0 && taken < wantedGrow; i -= 1) {
      const canGive = result[i] - getMin(panels[i])
      const take = Math.min(canGive, wantedGrow - taken)
      result[i] -= take
      taken += take
    }

    result[growIdx] += taken
  }

  return result
}

function redistributeEqual(
  sizes: number[],
  panels: UseSplitterPanel[],
  handleIndex: number,
  delta: number,
): number[] {
  const result = [...sizes]

  if (delta > 0) {
    const growIdx = handleIndex
    const maxGrow = getMax(panels[growIdx]) - result[growIdx]
    const wantedGrow = Math.min(delta, maxGrow)

    const donors: number[] = []
    for (let i = handleIndex + 1; i < result.length; i += 1) {
      if (result[i] > getMin(panels[i])) {
        donors.push(i)
      }
    }

    let remaining = wantedGrow
    while (remaining > 0.001 && donors.length > 0) {
      const perDonor = remaining / donors.length
      const exhausted: number[] = []

      for (let d = 0; d < donors.length; d += 1) {
        const idx = donors[d]
        const canGive = result[idx] - getMin(panels[idx])
        const take = Math.min(canGive, perDonor)
        result[idx] -= take
        remaining -= take
        if (canGive <= perDonor + 0.001) {
          exhausted.push(d)
        }
      }

      for (let i = exhausted.length - 1; i >= 0; i -= 1) {
        donors.splice(exhausted[i], 1)
      }

      if (exhausted.length === 0) {
        break
      }
    }

    result[growIdx] += wantedGrow - remaining
  } else if (delta < 0) {
    const growIdx = handleIndex + 1
    const maxGrow = getMax(panels[growIdx]) - result[growIdx]
    const wantedGrow = Math.min(Math.abs(delta), maxGrow)

    const donors: number[] = []
    for (let i = handleIndex; i >= 0; i -= 1) {
      if (result[i] > getMin(panels[i])) {
        donors.push(i)
      }
    }

    let remaining = wantedGrow
    while (remaining > 0.001 && donors.length > 0) {
      const perDonor = remaining / donors.length
      const exhausted: number[] = []

      for (let d = 0; d < donors.length; d += 1) {
        const idx = donors[d]
        const canGive = result[idx] - getMin(panels[idx])
        const take = Math.min(canGive, perDonor)
        result[idx] -= take
        remaining -= take
        if (canGive <= perDonor + 0.001) {
          exhausted.push(d)
        }
      }

      for (let i = exhausted.length - 1; i >= 0; i -= 1) {
        donors.splice(exhausted[i], 1)
      }

      if (exhausted.length === 0) {
        break
      }
    }

    result[growIdx] += wantedGrow - remaining
  }

  return result
}

function applyConstraints(
  sizes: number[],
  panels: UseSplitterPanel[],
  handleIndex: number,
  delta: number,
  redistribute?: 'nearest' | 'equal' | UseSplitterRedistributeFn,
): number[] {
  if (typeof redistribute === 'function') {
    return redistribute({ sizes: [...sizes], panels, handleIndex, delta })
  }

  if (redistribute === 'nearest' || redistribute === 'equal') {
    const strategy = redistribute === 'nearest' ? redistributeNearest : redistributeEqual
    const result = strategy(sizes, panels, handleIndex, delta)

    const beforeIdx = handleIndex
    const afterIdx = handleIndex + 1
    const beforePanel = panels[beforeIdx]
    const afterPanel = panels[afterIdx]

    if (
      beforePanel.collapsible &&
      result[beforeIdx] < getCollapseThreshold(beforePanel) &&
      result[beforeIdx] < sizes[beforeIdx]
    ) {
      const freed = result[beforeIdx]
      result[afterIdx] += freed
      result[beforeIdx] = 0
    } else if (
      afterPanel.collapsible &&
      result[afterIdx] < getCollapseThreshold(afterPanel) &&
      result[afterIdx] < sizes[afterIdx]
    ) {
      const freed = result[afterIdx]
      result[beforeIdx] += freed
      result[afterIdx] = 0
    }

    return result
  }

  const collapsedResult = checkCollapse(sizes, panels, handleIndex, delta)
  if (collapsedResult) {
    return collapsedResult
  }

  return applyAdjacentOnly(sizes, panels, handleIndex, delta)
}

export function useSplitter<T extends HTMLElement = any>(
  options: UseSplitterOptions,
): UseSplitterReturnValue {
  const {
    panels,
    orientation = 'horizontal',
    sizes: controlledSizes,
    onSizeChange,
    onResizeStart,
    onResizeEnd,
    onCollapseChange,
    redistribute,
    step = 1,
    shiftStep = 10,
    dir = 'ltr',
    resetOnDoubleClick = true,
    enabled = true,
  } = options

  const defaultSizes = panels.map((p) => p.defaultSize)

  const [currentSizes, setCurrentSizesRaw] = useUncontrolled<number[]>({
    value: controlledSizes,
    defaultValue: defaultSizes,
    finalValue: defaultSizes,
    onChange: onSizeChange,
  })

  const activeHandle = ref(-1) as Ref<number>

  const internalState: SplitterInternalState = createInitialInternalState()
  let containerNode: T | null = null
  let documentController: AbortController | null = null
  let frame = 0
  let preCollapseSizes: number[] = [...defaultSizes]

  const collapsed = computed(() => currentSizes.value.map((size) => size === 0)) as Ref<boolean[]>

  const updateSizes = (newSizes: number[]) => {
    setCurrentSizesRaw(newSizes)
  }

  const collapsePanel = (panelIndex: number) => {
    if (!panels[panelIndex]?.collapsible) {
      return
    }
    const sizesNow = currentSizes.value
    if (sizesNow[panelIndex] === 0) {
      return
    }

    preCollapseSizes = [...sizesNow]
    const newSizes = [...sizesNow]
    const freedSize = newSizes[panelIndex]
    newSizes[panelIndex] = 0

    const neighbor = panelIndex === 0 ? 1 : panelIndex - 1
    newSizes[neighbor] += freedSize

    updateSizes(newSizes)
    onCollapseChange?.(panelIndex, true)
  }

  const expandPanel = (panelIndex: number) => {
    if (!panels[panelIndex]?.collapsible) {
      return
    }
    const sizesNow = currentSizes.value
    if (sizesNow[panelIndex] !== 0) {
      return
    }

    const restoreSize = preCollapseSizes[panelIndex] || panels[panelIndex].defaultSize
    const newSizes = [...sizesNow]

    const neighbor = panelIndex === 0 ? 1 : panelIndex - 1
    const available = Math.max(0, newSizes[neighbor] - getMin(panels[neighbor]))
    const actualRestore = Math.min(restoreSize, available)

    if (actualRestore <= 0) {
      return
    }

    newSizes[panelIndex] = actualRestore
    newSizes[neighbor] -= actualRestore

    updateSizes(newSizes)
    onCollapseChange?.(panelIndex, false)
  }

  const toggleCollapsePanel = (panelIndex: number) => {
    if (currentSizes.value[panelIndex] === 0) {
      expandPanel(panelIndex)
    } else {
      collapsePanel(panelIndex)
    }
  }

  const emitCollapseTransitions = (
    prev: number[],
    next: number[],
    indices: number[],
    preCollapseSnapshot: number[],
  ) => {
    for (const idx of indices) {
      const wasCollapsed = prev[idx] === 0
      const nowCollapsed = next[idx] === 0
      if (!wasCollapsed && nowCollapsed) {
        preCollapseSizes = [...preCollapseSnapshot]
        onCollapseChange?.(idx, true)
      } else if (wasCollapsed && !nowCollapsed) {
        onCollapseChange?.(idx, false)
      }
    }
  }

  const reset = (handleIndex: number) => {
    const prev = currentSizes.value

    const beforeIdx = handleIndex
    const afterIdx = handleIndex + 1
    if (beforeIdx < 0 || afterIdx >= prev.length) {
      return
    }

    const total = prev[beforeIdx] + prev[afterIdx]
    const defBefore = panels[beforeIdx].defaultSize
    const defAfter = panels[afterIdx].defaultSize
    const defTotal = defBefore + defAfter
    const targetBefore = defTotal === 0 ? total / 2 : total * (defBefore / defTotal)

    const next = applyAdjacentOnly(prev, panels, beforeIdx, targetBefore - prev[beforeIdx])
    emitCollapseTransitions(prev, next, [beforeIdx, afterIdx], prev)
    updateSizes(next)
  }

  const containerRefCallback = (node: Element | ComponentPublicInstance | null) => {
    containerNode = node instanceof HTMLElement ? (node as T) : null
  }

  const handleRefCallbacks = new Map<
    string,
    (node: Element | ComponentPublicInstance | null) => void
  >()
  const handleElementControllers = new Map<number, AbortController>()

  const stopDragging = () => {
    const s = internalState
    if (!s.isDragging) {
      return
    }

    cancelAnimationFrame(frame)
    s.isDragging = false
    const finishedHandle = s.handleIndex
    s.handleIndex = -1

    activeHandle.value = -1
    document.body.style.userSelect = ''
    document.body.style.webkitUserSelect = ''
    document.body.style.cursor = ''

    documentController?.abort()
    documentController = null

    onResizeEnd?.(finishedHandle, [...currentSizes.value])
  }

  const getHandleRefCallback = (
    handleIndex: number,
    disabled: boolean,
  ): ((node: Element | ComponentPublicInstance | null) => void) => {
    const key = `${handleIndex}-${disabled}`
    const cached = handleRefCallbacks.get(key)
    if (cached) {
      return cached
    }

    const callback = (rawNode: Element | ComponentPublicInstance | null) => {
      const existingController = handleElementControllers.get(handleIndex)
      if (existingController) {
        existingController.abort()
        handleElementControllers.delete(handleIndex)
      }

      const node = rawNode instanceof HTMLElement ? rawNode : null

      if (!node) {
        if (internalState.handleIndex === handleIndex) {
          stopDragging()
        }
        return
      }

      const elementController = new AbortController()
      handleElementControllers.set(handleIndex, elementController)

      const flushResize = (pointerEvent: PointerEvent) => {
        const s = internalState
        if (!s.containerSize || disabled || enabled === false) {
          return
        }
        const isHorizontal = orientation === 'horizontal'
        const isRtl = isHorizontal && dir === 'rtl'
        const pointerPos = isHorizontal ? pointerEvent.clientX : pointerEvent.clientY
        const pixelDelta = pointerPos - s.startPointer
        const percentDelta = ((isRtl ? -pixelDelta : pixelDelta) / s.containerSize) * 100

        const newSizes = applyConstraints(
          s.startSizes,
          panels,
          s.handleIndex,
          percentDelta,
          redistribute,
        )

        const prevSizes = currentSizes.value
        emitCollapseTransitions(
          prevSizes,
          newSizes,
          [s.handleIndex, s.handleIndex + 1],
          s.startSizes,
        )

        setCurrentSizesRaw(newSizes)
      }

      const onPointerMove = (event: PointerEvent) => {
        const s = internalState
        if (!s.isDragging) {
          return
        }

        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
          flushResize(event)
        })
      }

      const onPointerUp = (event: PointerEvent) => {
        const s = internalState
        if (!s.isDragging) {
          return
        }

        cancelAnimationFrame(frame)
        flushResize(event)
        stopDragging()
      }

      const onPointerDown = (event: PointerEvent) => {
        if (disabled || enabled === false) {
          return
        }
        if (event.button !== 0) {
          return
        }

        const container = containerNode
        if (!container) {
          return
        }

        const rect = container.getBoundingClientRect()
        const isHorizontal = orientation === 'horizontal'
        const containerSize = isHorizontal ? rect.width : rect.height
        const pointerPos = isHorizontal ? event.clientX : event.clientY

        internalState.isDragging = true
        internalState.handleIndex = handleIndex
        internalState.startPointer = pointerPos
        internalState.containerSize = containerSize
        internalState.startSizes = [...currentSizes.value]
        internalState.preCollapseSizes = [...preCollapseSizes]

        activeHandle.value = handleIndex
        document.body.style.userSelect = 'none'
        document.body.style.webkitUserSelect = 'none'
        document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize'

        onResizeStart?.(handleIndex)

        documentController?.abort()
        documentController = new AbortController()
        const sig = documentController.signal

        document.addEventListener('pointermove', onPointerMove, { signal: sig })
        document.addEventListener('pointerup', onPointerUp, { signal: sig })
        document.addEventListener('pointercancel', onPointerUp, { signal: sig })
      }

      node.addEventListener('pointerdown', onPointerDown, { signal: elementController.signal })
    }

    handleRefCallbacks.set(key, callback)
    return callback
  }

  const getHandleProps = (input: { index: number; disabled?: boolean }) => {
    const { index } = input
    const disabled = !enabled || !!input.disabled
    const orient = orientation
    const beforeSize = currentSizes.value[index] ?? 0
    const beforePanel = panels[index]
    const afterPanel = panels[index + 1]

    return {
      ref: getHandleRefCallback(index, disabled),
      role: 'separator' as const,
      'aria-orientation': orient,
      'aria-valuenow': Math.round(beforeSize),
      'aria-valuemin': Math.round(getMin(beforePanel)),
      'aria-valuemax': Math.round(getMax(beforePanel)),
      'aria-disabled': disabled || undefined,
      tabIndex: disabled ? -1 : 0,
      onKeyDown: (event: KeyboardEvent) => {
        if (disabled) {
          return
        }

        const isHorizontal = orient === 'horizontal'
        const isRtl = dir === 'rtl'

        let delta = 0
        const currentStep = event.shiftKey ? shiftStep : step

        switch (event.key) {
          case 'ArrowLeft': {
            if (!isHorizontal) {
              return
            }
            delta = isRtl ? currentStep : -currentStep
            break
          }
          case 'ArrowRight': {
            if (!isHorizontal) {
              return
            }
            delta = isRtl ? -currentStep : currentStep
            break
          }
          case 'ArrowUp': {
            if (isHorizontal) {
              return
            }
            delta = -currentStep
            break
          }
          case 'ArrowDown': {
            if (isHorizontal) {
              return
            }
            delta = currentStep
            break
          }
          case 'Home': {
            delta = -(currentSizes.value[index] - getMin(beforePanel))
            break
          }
          case 'End': {
            delta = getMax(beforePanel) - currentSizes.value[index]
            break
          }
          case 'Enter': {
            const beforeCollapsible = beforePanel?.collapsible
            const afterCollapsible = afterPanel?.collapsible

            if (beforeCollapsible && currentSizes.value[index] <= currentSizes.value[index + 1]) {
              toggleCollapsePanel(index)
              event.preventDefault()
              return
            }
            if (afterCollapsible) {
              toggleCollapsePanel(index + 1)
              event.preventDefault()
              return
            }
            if (beforeCollapsible) {
              toggleCollapsePanel(index)
              event.preventDefault()
              return
            }
            return
          }
          default:
            return
        }

        event.preventDefault()

        if (delta !== 0) {
          const newSizes = applyConstraints(currentSizes.value, panels, index, delta, redistribute)
          emitCollapseTransitions(
            currentSizes.value,
            newSizes,
            [index, index + 1],
            currentSizes.value,
          )
          updateSizes(newSizes)
        }
      },
      onDoubleClick: () => {
        if (disabled || !resetOnDoubleClick) {
          return
        }
        reset(index)
      },
      'data-active': activeHandle.value === index || undefined,
      'data-orientation': orient,
      'data-index': index,
      'data-disabled': disabled || undefined,
    }
  }

  onBeforeUnmount(() => {
    documentController?.abort()
    documentController = null
    handleElementControllers.forEach((controller) => controller.abort())
    handleElementControllers.clear()
    cancelAnimationFrame(frame)

    if (internalState.isDragging) {
      internalState.isDragging = false
      document.body.style.userSelect = ''
      document.body.style.webkitUserSelect = ''
      document.body.style.cursor = ''
    }
  })

  return {
    ref: containerRefCallback,
    sizes: currentSizes,
    collapsed,
    activeHandle,
    getHandleProps,
    setSizes: updateSizes,
    collapse: collapsePanel,
    expand: expandPanel,
    toggleCollapse: toggleCollapsePanel,
    reset,
  }
}
