import {
  computed,
  onBeforeUnmount,
  ref,
  shallowRef,
  toValue,
  watch,
  type ComponentPublicInstance,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'

/** Pane size expressed in CSS units. A bare `number` or `%` string is a flexible size (shares
 * the leftover space), `px`/`rem` strings are fixed sizes that keep their pixel size when the
 * container is resized. */
export type SplitterPaneSize = number | `${number}%` | `${number}px` | `${number}rem`

/** Keyboard step expressed in CSS units. A bare `number` or `%` string is a percentage of the
 * container, `px`/`rem` strings are resolved to pixels. */
export type SplitterStep = number | `${number}%` | `${number}px` | `${number}rem`

export interface UseSplitterPanel {
  /** Initial size, a `number`/`%` is a flexible size, `px`/`rem` is a fixed size. A bare number is treated as a percentage. */
  defaultSize: SplitterPaneSize
  /** Minimum size in the same units as `defaultSize`, `0` by default */
  min?: SplitterPaneSize
  /** Maximum size in the same units as `defaultSize`, no limit by default */
  max?: SplitterPaneSize
  /** Whether this panel can be collapsed, `false` by default */
  collapsible?: boolean
  /** Size below which the panel snaps to collapsed, defaults to `min` */
  collapseThreshold?: SplitterPaneSize
}

/** Panel configuration resolved to numeric units (percent or pixels) passed to redistribute functions */
export interface UseSplitterResolvedPanel {
  /** Resolved default size in the same units as redistribute sizes */
  defaultSize: number
  /** Resolved minimum size */
  min?: number
  /** Resolved maximum size */
  max?: number
  /** Whether this panel can be collapsed */
  collapsible?: boolean
  /** Resolved collapse threshold */
  collapseThreshold?: number
}

export interface UseSplitterRedistributeInput {
  /** Current sizes before applying delta, in resolved units (percent or pixels) */
  sizes: number[]
  /** Resolved panel configurations, in the same units as `sizes` */
  panels: UseSplitterResolvedPanel[]
  /** Index of the handle being dragged */
  handleIndex: number
  /** Requested size change in resolved units (positive = grow before-panel) */
  delta: number
}

export type UseSplitterRedistributeFn = (input: UseSplitterRedistributeInput) => number[]

/** Options are read at the time of use, define them as getters to keep them reactive. */
export interface UseSplitterOptions {
  /** Panel configuration array (minimum 2 panels) */
  panels: UseSplitterPanel[]
  /** Layout direction, `'horizontal'` by default */
  orientation?: 'horizontal' | 'vertical'
  /** Controlled sizes, each value keeps the unit it was declared in */
  sizes?: MaybeRefOrGetter<SplitterPaneSize[] | undefined>
  /** Called during resize with updated sizes, each value keeps its declared unit */
  onSizeChange?: (sizes: SplitterPaneSize[]) => void
  /** Called when drag starts */
  onResizeStart?: (handleIndex: number) => void
  /** Called when drag ends */
  onResizeEnd?: (handleIndex: number, sizes: SplitterPaneSize[]) => void
  /** Called when a panel collapses or expands */
  onCollapseChange?: (panelIndex: number, collapsed: boolean) => void
  /** How to borrow space from non-adjacent panels when the immediate neighbor is at its min/max.
   * `'nearest'` takes from the nearest panel in the drag direction first.
   * `'equal'` distributes equally among all panels in the drag direction.
   * A function receives sizes, panels, handleIndex and delta, and returns new sizes.
   * When not set, only the two adjacent panels are affected. */
  redistribute?: 'nearest' | 'equal' | UseSplitterRedistributeFn
  /** Keyboard step size, a `number`/`%` is a percentage, `px`/`rem` is resolved to pixels, `1` by default */
  step?: SplitterStep
  /** Shift+arrow step size, a `number`/`%` is a percentage, `px`/`rem` is resolved to pixels, `10` by default */
  shiftStep?: SplitterStep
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
  /** Current panel sizes, each value keeps the unit it was declared in */
  sizes: Ref<SplitterPaneSize[]>
  /** Whether sizes are tracked in pixels because any pane size, `min`, `max`, `step`, `shiftStep`
   * or `collapseThreshold` uses a fixed `px`/`rem` unit */
  pixelMode: Ref<boolean>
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
  /** Programmatically set sizes, each value keeps its declared unit */
  setSizes: (sizes: SplitterPaneSize[]) => void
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

const PX_RE = /^(-?[\d.]+)px$/
const REM_RE = /^(-?[\d.]+)rem$/
const PERCENT_RE = /^(-?[\d.]+)%$/

function isFixedSize(size: SplitterPaneSize | undefined): boolean {
  return typeof size === 'string' && (PX_RE.test(size) || REM_RE.test(size))
}

function sizeMagnitude(size: SplitterPaneSize): number {
  return typeof size === 'number' ? size : parseFloat(size)
}

function detectPixelMode(
  panels: UseSplitterPanel[],
  { step, shiftStep }: Pick<UseSplitterOptions, 'step' | 'shiftStep'>,
  sizes: SplitterPaneSize[] | undefined,
): boolean {
  return (
    panels.some(
      (panel) =>
        isFixedSize(panel.defaultSize) ||
        isFixedSize(panel.min) ||
        isFixedSize(panel.max) ||
        isFixedSize(panel.collapseThreshold),
    ) ||
    isFixedSize(step) ||
    isFixedSize(shiftStep) ||
    (sizes?.some(isFixedSize) ?? false)
  )
}

function resolveElement(node: Element | ComponentPublicInstance | null): HTMLElement | null {
  const element = node && '$el' in node ? node.$el : node
  return element instanceof HTMLElement ? element : null
}

function getRootFontSize(): number {
  if (typeof window === 'undefined') {
    return 16
  }
  const fontSize = parseFloat(getComputedStyle(document.documentElement).fontSize)
  return Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 16
}

function resolveSize(
  size: SplitterPaneSize,
  pixelMode: boolean,
  containerPx: number,
  rootFontSize: number,
): number {
  if (!pixelMode) {
    return sizeMagnitude(size)
  }

  if (typeof size === 'number') {
    return (size / 100) * containerPx
  }

  const percent = PERCENT_RE.exec(size)
  if (percent) {
    return (parseFloat(percent[1]) / 100) * containerPx
  }

  const rem = REM_RE.exec(size)
  if (rem) {
    return parseFloat(rem[1]) * rootFontSize
  }

  const px = PX_RE.exec(size)
  if (px) {
    return parseFloat(px[1])
  }

  return 0
}

/** Down-scaling factor applied to fixed panes when their combined pixel size overflows the
 * container, so they shrink to fit (matching `resolveWorkingSizes`). Returns `1` when nothing
 * overflows or the layout is not in pixel mode. Encoders divide by this to invert the scaling and
 * persist the original absolute sizes instead of the shrunk-to-fit ones. */
function getFixedScale(
  sizes: SplitterPaneSize[],
  pixelMode: boolean,
  containerPx: number,
  rootFontSize: number,
): number {
  if (!pixelMode) {
    return 1
  }

  let fixedTotal = 0
  sizes.forEach((size) => {
    if (isFixedSize(size)) {
      fixedTotal += resolveSize(size, true, containerPx, rootFontSize)
    }
  })

  return fixedTotal > containerPx && fixedTotal > 0 ? containerPx / fixedTotal : 1
}

/** Resolves all sizes to pixels at once. Fixed panes get their absolute pixel size, flexible panes
 * share the leftover space by their weight ratio – matching how the layout is rendered with
 * `flex-grow`, so drag math operates on the same pixel sizes the user sees. */
function resolveWorkingSizes(
  sizes: SplitterPaneSize[],
  pixelMode: boolean,
  containerPx: number,
  rootFontSize: number,
): number[] {
  if (!pixelMode) {
    return sizes.map((size) => sizeMagnitude(size))
  }

  let fixedTotal = 0
  let flexibleWeight = 0
  sizes.forEach((size) => {
    if (isFixedSize(size)) {
      fixedTotal += resolveSize(size, true, containerPx, rootFontSize)
    } else {
      flexibleWeight += sizeMagnitude(size)
    }
  })

  const leftover = Math.max(0, containerPx - fixedTotal)
  const fixedScale = getFixedScale(sizes, pixelMode, containerPx, rootFontSize)

  return sizes.map((size) => {
    if (isFixedSize(size)) {
      return resolveSize(size, true, containerPx, rootFontSize) * fixedScale
    }
    return flexibleWeight > 0 ? (sizeMagnitude(size) / flexibleWeight) * leftover : 0
  })
}

function encodeSize(
  value: number,
  original: SplitterPaneSize,
  pixelMode: boolean,
  containerPx: number,
  rootFontSize: number,
  fixedScale: number = 1,
): SplitterPaneSize {
  if (!pixelMode) {
    return typeof original === 'string' && PERCENT_RE.test(original) ? `${value}%` : value
  }

  if (typeof original === 'number') {
    return containerPx > 0 ? (value / containerPx) * 100 : original
  }

  if (PERCENT_RE.test(original)) {
    return `${containerPx > 0 ? (value / containerPx) * 100 : parseFloat(original)}%`
  }

  const absolute = fixedScale > 0 ? value / fixedScale : value

  if (REM_RE.test(original)) {
    return `${rootFontSize > 0 ? absolute / rootFontSize : 0}rem`
  }

  return `${absolute}px`
}

/** Encodes working pixel sizes back to raw sizes after a resize, keeping the unit each pane was
 * declared in. Unchanged panes keep their original raw value unless flexible weights need to be
 * re-encoded together to retain their proportions in pixel mode. When fixed
 * panes overflow the container they render down-scaled, so their working sizes are scaled back up to
 * absolute sizes (preserving their declared sizes). If the resize instead hands space to a flexible
 * pane the overflow clears and the layout leaves the down-scaled regime: every pane is then encoded
 * from its current working size – including untouched fixed panes (so they do not jump back to their
 * over-sized value) and untouched flexible panes (so a pane that was squeezed to `0` does not keep a
 * stale weight and steal the freed space on the next render). */
function encodeWorkingSizes(
  nextWorking: number[],
  baseWorking: number[],
  baseRaw: SplitterPaneSize[],
  pixelMode: boolean,
  containerPx: number,
  rootFontSize: number,
): SplitterPaneSize[] {
  const fixedScale = getFixedScale(baseRaw, pixelMode, containerPx, rootFontSize)

  let fixedWorkingSum = 0
  let flexWorkingSum = 0
  let flexChanged = false
  nextWorking.forEach((value, i) => {
    if (isFixedSize(baseRaw[i])) {
      fixedWorkingSum += value
    } else if (pixelMode) {
      flexWorkingSum += value > 1e-6 ? value : 0
      flexChanged ||= Math.abs(value - baseWorking[i]) > 1e-6
    }
  })
  const overflowCleared = fixedScale < 1 && fixedWorkingSum < containerPx - 1e-6
  const encodeScale = overflowCleared ? 1 : fixedScale
  const flexBasis = flexWorkingSum > 0 ? Math.min(containerPx, flexWorkingSum * 100) : containerPx

  return nextWorking.map((value, i) => {
    const fixed = isFixedSize(baseRaw[i])
    if (!overflowCleared && (fixed || !flexChanged) && Math.abs(value - baseWorking[i]) <= 1e-6) {
      return baseRaw[i]
    }
    return encodeSize(
      !fixed && pixelMode && value <= 1e-6 ? 0 : value,
      baseRaw[i],
      pixelMode,
      fixed ? containerPx : flexBasis,
      rootFontSize,
      encodeScale,
    )
  })
}

function resolvePanel(
  panel: UseSplitterPanel,
  pixelMode: boolean,
  containerPx: number,
  rootFontSize: number,
): UseSplitterResolvedPanel {
  return {
    defaultSize: resolveSize(panel.defaultSize, pixelMode, containerPx, rootFontSize),
    min: panel.min != null ? resolveSize(panel.min, pixelMode, containerPx, rootFontSize) : 0,
    max:
      panel.max != null
        ? resolveSize(panel.max, pixelMode, containerPx, rootFontSize)
        : pixelMode
          ? containerPx
          : 100,
    collapseThreshold:
      panel.collapseThreshold != null
        ? resolveSize(panel.collapseThreshold, pixelMode, containerPx, rootFontSize)
        : undefined,
    collapsible: panel.collapsible,
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function getMin(panel: UseSplitterResolvedPanel): number {
  return panel.min ?? 0
}

function getMax(panel: UseSplitterResolvedPanel): number {
  return panel.max ?? Infinity
}

function getCollapseThreshold(panel: UseSplitterResolvedPanel): number {
  return panel.collapseThreshold ?? getMin(panel)
}

interface SplitterInternalState {
  isDragging: boolean
  handleIndex: number
  startPointer: number
  containerSize: number
  rootFontSize: number
  pixelMode: boolean
  startSizes: number[]
  startRaw: SplitterPaneSize[]
}

interface PreCollapseState {
  /** Sizes of all panels before the panel was collapsed, in declared units */
  raw: SplitterPaneSize[]
  /** Size of the panel before it was collapsed, in resolved units */
  size: number
  /** Index of the panel that received the freed space */
  neighbor: number
}

function createInitialInternalState(): SplitterInternalState {
  return {
    isDragging: false,
    handleIndex: -1,
    startPointer: 0,
    containerSize: 0,
    rootFontSize: 16,
    pixelMode: false,
    startSizes: [],
    startRaw: [],
  }
}

function checkCollapse(
  sizes: number[],
  panels: UseSplitterResolvedPanel[],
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
  panels: UseSplitterResolvedPanel[],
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
  panels: UseSplitterResolvedPanel[],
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
      const canGive = Math.max(0, result[i] - getMin(panels[i]))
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
      const canGive = Math.max(0, result[i] - getMin(panels[i]))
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
  panels: UseSplitterResolvedPanel[],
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
  panels: UseSplitterResolvedPanel[],
  handleIndex: number,
  delta: number,
  redistribute?: 'nearest' | 'equal' | UseSplitterRedistributeFn,
): number[] {
  if (typeof redistribute === 'function') {
    return redistribute({ sizes: [...sizes], panels, handleIndex, delta })
  }

  if (redistribute === 'nearest' || redistribute === 'equal') {
    const strategy = redistribute === 'nearest' ? redistributeNearest : redistributeEqual
    const donor = delta > 0 ? handleIndex + 1 : handleIndex
    const receiver = delta > 0 ? handleIndex : handleIndex + 1
    const panel = panels[donor]
    const min = getMin(panels[receiver])
    const reopening =
      sizes[receiver] === 0 && panels[receiver].collapsible && min > 0 && delta !== 0
    const movement = reopening ? Math.sign(delta) * Math.max(min, Math.abs(delta)) : delta
    const resize = (constraints: UseSplitterResolvedPanel[]) => {
      const result = strategy(sizes, constraints, handleIndex, movement)
      return reopening && result[receiver] < min - 1e-9 ? sizes : result
    }

    const combined = sizes[receiver] + sizes[donor]
    const max = getMax(panels[receiver])
    if (panel.collapsible && sizes[donor] > 0 && combined <= max + 1e-9) {
      const relaxed = [...panels]
      relaxed[donor] = { ...panel, min: 0 }
      const result = resize(relaxed)
      const remaining = result[donor]

      if (remaining < sizes[donor] && remaining < getCollapseThreshold(panel) - 1e-9) {
        const collapsed = [...sizes]
        collapsed[receiver] = Math.min(combined, max)
        collapsed[donor] = 0
        const extra = Math.abs(movement) - sizes[donor]
        return extra > 0
          ? strategy(collapsed, panels, handleIndex, Math.sign(delta) * extra)
          : collapsed
      }

      if (remaining >= getMin(panel)) {
        return result
      }
    }

    return resize(panels)
  }

  const collapsed = checkCollapse(sizes, panels, handleIndex, delta)
  if (collapsed) {
    return collapsed
  }

  return applyAdjacentOnly(sizes, panels, handleIndex, delta)
}

export function useSplitter<T extends HTMLElement = any>(
  options: UseSplitterOptions,
): UseSplitterReturnValue {
  /** Options are read at the time of use, so getters and reactive objects stay live. */
  const getOrientation = () => options.orientation ?? 'horizontal'
  const isEnabled = () => options.enabled !== false

  const controlledSizes = computed(() => toValue(options.sizes))
  const uncontrolledSizes = ref(options.panels.map((panel) => panel.defaultSize)) as Ref<
    SplitterPaneSize[]
  >

  const pixelMode = computed(() => detectPixelMode(options.panels, options, controlledSizes.value))

  const updateSizes = (newSizes: SplitterPaneSize[]) => {
    liveSizes = [...newSizes]
    if (controlledSizes.value === undefined) {
      uncontrolledSizes.value = newSizes
    }
    options.onSizeChange?.(newSizes)
  }

  const currentSizes = computed<SplitterPaneSize[]>({
    get: () =>
      controlledSizes.value ??
      options.panels.map((panel, index) => uncontrolledSizes.value[index] ?? panel.defaultSize),
    set: updateSizes,
  })

  /** Latest known sizes, updated before a controlled value makes its way back through `sizes` */
  let liveSizes = [...currentSizes.value]
  let preCollapseState: (PreCollapseState | undefined)[] = []

  watch(
    currentSizes,
    (sizes) => {
      liveSizes = [...sizes]
    },
    { deep: true, flush: 'sync' },
  )

  watch(
    () => options.panels.length,
    () => {
      uncontrolledSizes.value = [...currentSizes.value]
      preCollapseState = []
    },
  )

  const activeHandle = ref(-1)
  const containerNode: ShallowRef<T | null> = shallowRef(null)
  const containerSize = ref(0)
  const rootFontSize = ref(16)

  const internalState: SplitterInternalState = createInitialInternalState()
  let documentController: AbortController | null = null
  let frame = 0

  const collapsed = computed(() => currentSizes.value.map((size) => sizeMagnitude(size) === 0))

  const measureContainer = () => {
    const rect = containerNode.value?.getBoundingClientRect()
    if (!rect) {
      return 0
    }
    return getOrientation() === 'horizontal' ? rect.width : rect.height
  }

  const getContainerSize = () => (pixelMode.value ? containerSize.value || measureContainer() : 0)

  const collapsePanel = (panelIndex: number) => {
    if (!options.panels[panelIndex]?.collapsible) {
      return
    }
    const raw = liveSizes
    if (sizeMagnitude(raw[panelIndex]) === 0) {
      return
    }

    const container = getContainerSize()
    const fontSize = rootFontSize.value
    const working = resolveWorkingSizes(raw, pixelMode.value, container, fontSize)

    const neighbor = panelIndex === 0 ? 1 : panelIndex - 1
    preCollapseState[panelIndex] = { raw, size: working[panelIndex], neighbor }
    const next = [...working]
    next[panelIndex] = 0
    next[neighbor] += working[panelIndex]

    const encoded = encodeWorkingSizes(next, working, raw, pixelMode.value, container, fontSize)
    encoded[panelIndex] = encodeSize(0, raw[panelIndex], pixelMode.value, container, fontSize)
    updateSizes(encoded)
    options.onCollapseChange?.(panelIndex, true)
  }

  /** `startRaw` are the sizes that `next` was calculated from, they differ from `prev` during drag */
  const emitCollapseTransitions = (
    prev: SplitterPaneSize[],
    next: SplitterPaneSize[],
    working: number[],
    resized: number[],
    startRaw = prev,
  ) => {
    for (let idx = 0; idx < next.length; idx += 1) {
      const wasCollapsed = sizeMagnitude(prev[idx]) === 0
      const nowCollapsed = sizeMagnitude(next[idx]) === 0
      if (!wasCollapsed && nowCollapsed) {
        const recipients = resized.flatMap((value, i) => (value > working[i] ? [i] : []))
        if (recipients.length > 0 && sizeMagnitude(startRaw[idx]) > 0) {
          const neighbor = recipients.length === 1 ? recipients[0] : idx === 0 ? 1 : idx - 1
          preCollapseState[idx] = { raw: startRaw, size: working[idx], neighbor }
        }
        options.onCollapseChange?.(idx, true)
      } else if (wasCollapsed && !nowCollapsed) {
        options.onCollapseChange?.(idx, false)
      }
    }
  }

  const expandPanel = (panelIndex: number) => {
    const { panels } = options
    if (!panels[panelIndex]?.collapsible) {
      return
    }
    const raw = liveSizes
    if (sizeMagnitude(raw[panelIndex]) !== 0) {
      return
    }

    const isPixelMode = pixelMode.value
    const container = getContainerSize()
    const fontSize = rootFontSize.value
    const working = resolveWorkingSizes(raw, isPixelMode, container, fontSize)

    const preCollapse = preCollapseState[panelIndex]
    const panel = resolvePanel(panels[panelIndex], isPixelMode, container, fontSize)
    const neighbor = preCollapse?.neighbor ?? (panelIndex === 0 ? 1 : panelIndex - 1)
    const unused =
      isPixelMode && !isFixedSize(raw[panelIndex])
        ? Math.max(0, container - working.reduce((sum, value) => sum + value, 0))
        : 0
    let savedSize = panel.defaultSize
    if (preCollapse) {
      if (isFixedSize(raw[panelIndex])) {
        savedSize =
          resolveSize(preCollapse.raw[panelIndex], isPixelMode, container, fontSize) *
          getFixedScale(raw, isPixelMode, container, fontSize)
      } else {
        savedSize = resolveWorkingSizes(preCollapse.raw, isPixelMode, container, fontSize)[
          panelIndex
        ]
        if (isPixelMode && isFixedSize(raw[neighbor]) && preCollapse.size > 0) {
          savedSize = Math.min(savedSize, preCollapse.size + unused)
        }
      }
    }
    const restoreSize = Math.min(
      getMax(panel),
      Math.max(getMin(panel), preCollapse?.size === 0 ? panel.defaultSize : savedSize),
    )
    const next = [...working]
    next[panelIndex] = Math.min(unused, restoreSize)
    for (const donor of new Set([neighbor, panelIndex - 1, panelIndex + 1])) {
      if (panels[donor] && next[panelIndex] < restoreSize) {
        const min = getMin(resolvePanel(panels[donor], isPixelMode, container, fontSize))
        const taken = Math.min(Math.max(0, next[donor] - min), restoreSize - next[panelIndex])
        next[panelIndex] += taken
        next[donor] -= taken
      }
    }

    if (next[panelIndex] <= 0 || next[panelIndex] < getMin(panel) - 1e-9) {
      return
    }

    const encoded = encodeWorkingSizes(next, working, raw, isPixelMode, container, fontSize)
    updateSizes(encoded)
    emitCollapseTransitions(raw, encoded, working, next)
  }

  const toggleCollapsePanel = (panelIndex: number) => {
    if (sizeMagnitude(liveSizes[panelIndex]) === 0) {
      expandPanel(panelIndex)
    } else {
      collapsePanel(panelIndex)
    }
  }

  const reset = (handleIndex: number) => {
    const raw = liveSizes

    const beforeIdx = handleIndex
    const afterIdx = handleIndex + 1
    if (beforeIdx < 0 || afterIdx >= raw.length) {
      return
    }

    const container = getContainerSize()
    const fontSize = rootFontSize.value
    const working = resolveWorkingSizes(raw, pixelMode.value, container, fontSize)
    const resolvedPanels = options.panels.map((panel) =>
      resolvePanel(panel, pixelMode.value, container, fontSize),
    )

    const total = working[beforeIdx] + working[afterIdx]
    const defBefore = resolvedPanels[beforeIdx].defaultSize
    const defAfter = resolvedPanels[afterIdx].defaultSize
    const defTotal = defBefore + defAfter
    const targetBefore = defTotal === 0 ? total / 2 : total * (defBefore / defTotal)

    const next = applyAdjacentOnly(
      working,
      resolvedPanels,
      beforeIdx,
      targetBefore - working[beforeIdx],
    )
    const encoded = encodeWorkingSizes(next, working, raw, pixelMode.value, container, fontSize)
    emitCollapseTransitions(raw, encoded, working, next)
    updateSizes(encoded)
  }

  const containerRefCallback = (node: Element | ComponentPublicInstance | null) => {
    containerNode.value = resolveElement(node) as T | null
  }

  /** Fixed sizes are converted with the rendered container size, so it has to be tracked */
  watch(
    [pixelMode, containerNode, getOrientation],
    ([isPixelMode, node], _previous, onCleanup) => {
      if (!isPixelMode || !node || typeof ResizeObserver === 'undefined') {
        return
      }

      let measureFrame = 0
      const update = () => {
        rootFontSize.value = getRootFontSize()
        containerSize.value = measureContainer()
      }

      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(measureFrame)
        measureFrame = requestAnimationFrame(update)
      })

      observer.observe(node)
      update()

      onCleanup(() => {
        cancelAnimationFrame(measureFrame)
        observer.disconnect()
      })
    },
    { flush: 'post', immediate: true },
  )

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

    options.onResizeEnd?.(finishedHandle, [...liveSizes])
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

      const node = resolveElement(rawNode)

      // The handle was removed or became disabled, an active drag cannot continue
      if ((!node || disabled) && internalState.handleIndex === handleIndex) {
        stopDragging()
      }

      if (!node) {
        return
      }

      const elementController = new AbortController()
      handleElementControllers.set(handleIndex, elementController)

      const flushResize = (pointerEvent: PointerEvent) => {
        const s = internalState
        if (!s.containerSize || disabled || !isEnabled()) {
          return
        }
        const isHorizontal = getOrientation() === 'horizontal'
        const isRtl = isHorizontal && options.dir === 'rtl'
        const pointerPos = isHorizontal ? pointerEvent.clientX : pointerEvent.clientY
        const pixelDelta = (isRtl ? -1 : 1) * (pointerPos - s.startPointer)
        const delta = s.pixelMode ? pixelDelta : (pixelDelta / s.containerSize) * 100

        const resolvedPanels = options.panels.map((panel) =>
          resolvePanel(panel, s.pixelMode, s.containerSize, s.rootFontSize),
        )

        const newSizes = applyConstraints(
          s.startSizes,
          resolvedPanels,
          s.handleIndex,
          delta,
          options.redistribute,
        )

        const encoded = encodeWorkingSizes(
          newSizes,
          s.startSizes,
          s.startRaw,
          s.pixelMode,
          s.containerSize,
          s.rootFontSize,
        )
        emitCollapseTransitions(liveSizes, encoded, s.startSizes, newSizes, s.startRaw)
        updateSizes(encoded)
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
        if (disabled || !isEnabled()) {
          return
        }
        if (event.button !== 0) {
          return
        }

        const container = containerNode.value
        if (!container) {
          return
        }

        const isHorizontal = getOrientation() === 'horizontal'
        const containerSizePx = measureContainer()
        const fontSize = getRootFontSize()

        internalState.isDragging = true
        internalState.handleIndex = handleIndex
        internalState.startPointer = isHorizontal ? event.clientX : event.clientY
        internalState.containerSize = containerSizePx
        internalState.rootFontSize = fontSize
        internalState.pixelMode = pixelMode.value
        internalState.startRaw = [...liveSizes]
        internalState.startSizes = resolveWorkingSizes(
          internalState.startRaw,
          pixelMode.value,
          containerSizePx,
          fontSize,
        )

        activeHandle.value = handleIndex
        document.body.style.userSelect = 'none'
        document.body.style.webkitUserSelect = 'none'
        document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize'

        options.onResizeStart?.(handleIndex)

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
    const disabled = !isEnabled() || !!input.disabled
    const orientation = getOrientation()
    const beforeSize =
      resolveWorkingSizes(
        currentSizes.value,
        pixelMode.value,
        containerSize.value,
        rootFontSize.value,
      )[index] ?? 0
    const beforePanel = resolvePanel(
      options.panels[index],
      pixelMode.value,
      containerSize.value,
      rootFontSize.value,
    )

    return {
      ref: getHandleRefCallback(index, disabled),
      role: 'separator' as const,
      'aria-orientation': orientation,
      'aria-valuenow': Math.round(beforeSize),
      'aria-valuemin': Math.round(getMin(beforePanel)),
      'aria-valuemax': Math.round(getMax(beforePanel)),
      'aria-disabled': disabled || undefined,
      tabIndex: disabled ? -1 : 0,
      onKeyDown: (event: KeyboardEvent) => {
        if (disabled) {
          return
        }

        const isHorizontal = getOrientation() === 'horizontal'
        const isRtl = options.dir === 'rtl'
        const isPixelMode = pixelMode.value

        const container = getContainerSize()
        const fontSize = rootFontSize.value
        const raw = currentSizes.value
        const working = resolveWorkingSizes(raw, isPixelMode, container, fontSize)
        const panels = options.panels.map((panel) =>
          resolvePanel(panel, isPixelMode, container, fontSize),
        )
        const liveBeforePanel = panels[index]
        const liveAfterPanel = panels[index + 1]

        let delta = 0
        const currentStep = resolveSize(
          event.shiftKey ? (options.shiftStep ?? 10) : (options.step ?? 1),
          isPixelMode,
          container,
          fontSize,
        )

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
            delta = -(working[index] - getMin(liveBeforePanel))
            break
          }
          case 'End': {
            delta = getMax(liveBeforePanel) - working[index]
            break
          }
          case 'Enter': {
            const beforeCollapsible = liveBeforePanel?.collapsible
            const afterCollapsible = liveAfterPanel?.collapsible

            if (beforeCollapsible && working[index] <= working[index + 1]) {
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
          const newSizes = applyConstraints(working, panels, index, delta, options.redistribute)
          const encoded = encodeWorkingSizes(
            newSizes,
            working,
            raw,
            isPixelMode,
            container,
            fontSize,
          )
          emitCollapseTransitions(raw, encoded, working, newSizes)
          updateSizes(encoded)
        }
      },
      onDoubleClick: () => {
        if (disabled || options.resetOnDoubleClick === false) {
          return
        }
        reset(index)
      },
      'data-active': activeHandle.value === index || undefined,
      'data-orientation': orientation,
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
    pixelMode,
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
