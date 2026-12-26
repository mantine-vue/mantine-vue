import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { applyMatrix, getPageMatrix, getRotatedSize, normalizeRotation } from '../core/geometry'
import {
  createLayout,
  getFitZoom,
  getMainPage,
  getNextZoom,
  getSpreadOf,
  getVisiblePages,
  MAX_ZOOM,
  MIN_ZOOM,
  PIXELS_PER_POINT,
  type PdfScrollMode,
  type PdfScrollRect,
  type PdfSpread,
  type PdfZoom,
} from '../core/layout'
import { clamp } from '../core/utils'
import type { PdfPoint, PdfRotation } from '../types'
import type { PdfCore } from './create-core'

export interface PdfViewDefaults {
  page?: number
  zoom?: PdfZoom
  rotation?: PdfRotation
  spread?: PdfSpread
  scrollMode?: PdfScrollMode
}

export interface PdfLocation {
  pageIndex: number

  /** Point of the page that is scrolled to the top left corner. */
  at?: Partial<PdfPoint>
}

interface Anchor {
  pageIndex: number

  /** Position on the page as a share of its size. */
  x: number
  y: number

  /** Position in the visible area in pixels. */
  left: number
  top: number
}

const PAGE_GAP = 12
const PAGE_PADDING = 16

/** Zoom, layout and position. Works without an element, and scrolls as soon as it has one. */
export function createPdfView(core: PdfCore, defaults: PdfViewDefaults, isRtl: () => boolean) {
  const zoom = ref<PdfZoom>(defaults.zoom ?? 'page-width')
  const rotation = ref<PdfRotation>(defaults.rotation ?? 0)
  const spread = ref<PdfSpread>(defaults.spread ?? 'single')
  const scrollMode = ref<PdfScrollMode>(defaults.scrollMode ?? 'vertical')

  /** Index of the current page. */
  const pageIndex = ref(Math.max(0, (defaults.page ?? 1) - 1))
  const nightMode = ref(false)

  /** One page at a time on the whole screen, without the interface. */
  const presenting = ref(false)
  const element = shallowRef<HTMLElement | null>(null)
  const scroll = shallowRef<PdfScrollRect>({ left: 0, top: 0, width: 0, height: 0 })
  const padding = computed(() => (presenting.value ? 0 : PAGE_PADDING))
  const mode = computed<PdfScrollMode>(() => (presenting.value ? 'page' : scrollMode.value))
  const spreads = computed<PdfSpread>(() => (presenting.value ? 'single' : spread.value))

  /** Visible part, rotation and size of the pages in points. */
  const boxes = computed(() =>
    core.geometries.value.map(({ box, rotation: own }) => {
      const total = normalizeRotation(own + rotation.value)

      return { box, rotation: total, ...getRotatedSize(box, total) }
    }),
  )

  const fitZoom = computed(() => {
    const current = clamp(pageIndex.value, 0, Math.max(0, boxes.value.length - 1))
    const requested = presenting.value ? 'page-fit' : zoom.value

    if (typeof requested === 'number' || boxes.value.length === 0) {
      return 1
    }

    if (scroll.value.width === 0) {
      return 1
    }

    // Fitting every page on its own would change the zoom while scrolling.
    const isPaged = mode.value === 'page' || requested === 'page-fit'
    const sizes = isPaged
      ? getSpreadOf(current, boxes.value.length, spreads.value).map((index) => boxes.value[index]!)
      : getWidestSpread()

    return getFitZoom(requested, sizes, scroll.value, PAGE_GAP, padding.value)
  })

  function getWidestSpread() {
    const list = boxes.value
    const widest = list.reduce((max, box) => (box.width > max.width ? box : max), list[0]!)

    // A single large drawing between normal pages does not make those tiny.
    const common = list[Math.min(1, list.length - 1)]!
    const base = widest.width > common.width * 1.6 ? common : widest

    return spreads.value === 'single' || list.length === 1 ? [base] : [base, base]
  }

  /** Zoom as a number, `1` for 100 %. */
  const zoomFactor = computed(() =>
    typeof zoom.value === 'number' && !presenting.value ? zoom.value : fitZoom.value,
  )

  /** Pixels for each point. */
  const scale = computed(() => zoomFactor.value * PIXELS_PER_POINT)
  // Without the position, since the layout must not change while the user scrolls.
  const viewportWidth = computed(() => scroll.value.width)
  const viewportHeight = computed(() => scroll.value.height)
  const layout = computed(() =>
    createLayout({
      sizes: boxes.value,
      scale: scale.value,
      spread: spreads.value,
      scrollMode: mode.value,
      current: mode.value === 'page' ? pageIndex.value : 0,
      gap: PAGE_GAP,
      padding: padding.value,
      viewport: { width: viewportWidth.value, height: viewportHeight.value },
      rtl: isRtl(),
    }),
  )
  const visiblePages = computed(() => getVisiblePages(layout.value, scroll.value))

  /** Pages that are rendered: the visible ones, and those that come next. */
  const renderedPages = computed(() =>
    getVisiblePages(
      layout.value,
      scroll.value,
      // A server renders the first page only, since it does not know the size of the screen.
      scroll.value.height === 0 ? 0 : Math.max(400, scroll.value.height * 0.75),
    ),
  )

  /* Scrolling */

  /** Where to scroll as soon as the new layout is on the page. */
  let target: PdfLocation | Anchor | null = null

  /** Keeps the page while an animation scrolls over others. */
  let lockedUntil = 0

  function measure() {
    const node = element.value

    if (!node) {
      return
    }

    const next = {
      left: node.scrollLeft,
      top: node.scrollTop,
      width: node.clientWidth,
      height: node.clientHeight,
    }
    const current = scroll.value

    if (
      next.left !== current.left ||
      next.top !== current.top ||
      next.width !== current.width ||
      next.height !== current.height
    ) {
      scroll.value = next
    }
  }

  function handleScroll() {
    measure()

    if (mode.value !== 'page' && Date.now() > lockedUntil && !target) {
      pageIndex.value = getMainPage(layout.value, scroll.value) ?? pageIndex.value
    }
  }

  function getAnchor(left = scroll.value.width / 2, top = 0): Anchor | null {
    const x = scroll.value.left + left
    const y = scroll.value.top + top
    const page =
      layout.value.pages.find(
        (item) =>
          x >= item.x && x <= item.x + item.width && y >= item.y && y <= item.y + item.height,
      ) ??
      visiblePages.value.find(({ index }) => index === pageIndex.value) ??
      visiblePages.value[0]

    return page
      ? {
          pageIndex: page.index,
          x: (x - page.x) / page.width,
          y: (y - page.y) / page.height,
          left,
          top,
        }
      : null
  }

  function scrollTo(location: PdfLocation | Anchor, smooth = false) {
    const node = element.value
    const page = layout.value.pages.find(({ index }) => index === location.pageIndex)

    if (!node || !page) {
      return
    }

    let left: number
    let top: number

    if ('left' in location) {
      left = page.x + location.x * page.width - location.left
      top = page.y + location.y * page.height - location.top

      // Already there. Scrolling would stop an animation of the browser.
      if (Math.abs(left - scroll.value.left) < 1 && Math.abs(top - scroll.value.top) < 1) {
        return
      }
    } else {
      const { box, rotation: angle } = boxes.value[location.pageIndex]!
      const matrix = getPageMatrix(box, angle, scale.value)
      const at = location.at
      const point = applyMatrix(matrix, { x: at?.x ?? box.x, y: at?.y ?? box.y + box.height })

      left = at?.x === undefined ? page.x - padding.value : page.x + point.x - padding.value
      top = at?.y === undefined ? page.y - padding.value : page.y + point.y - padding.value

      // Pages that are narrower than the screen stay centered.
      if (page.width + padding.value * 2 <= scroll.value.width) {
        left = page.x + page.width / 2 - scroll.value.width / 2
      }
    }

    if (smooth) {
      lockedUntil = Date.now() + 700
    }

    node.scrollTo({ left, top, behavior: smooth ? 'smooth' : 'instant' })

    if (!smooth) {
      measure()
    }
  }

  // The position is kept while pages change their size.
  watch(
    layout,
    (_, previous) => {
      if (target || !element.value || !previous) {
        return
      }

      target = getAnchorOf(previous)
    },
    { flush: 'sync' },
  )
  watch(
    layout,
    () => {
      const location = target

      target = null

      if (location) {
        scrollTo(location)
      }
    },
    { flush: 'post' },
  )

  function getAnchorOf(previous: typeof layout.value): Anchor | null {
    const { left, top, width } = scroll.value
    const page =
      previous.pages.find(({ index }) => index === pageIndex.value) ??
      getVisiblePages(previous, scroll.value)[0]

    if (!page || mode.value === 'page') {
      return null
    }

    return {
      pageIndex: page.index,
      x: (left + width / 2 - page.x) / page.width,
      y: (top - page.y) / page.height,
      left: width / 2,
      top: 0,
    }
  }

  function attach(node: HTMLElement | null) {
    element.value = node

    if (node) {
      measure()
      void nextTick(() => scrollTo({ pageIndex: pageIndex.value }))
    }
  }

  /* Navigation */

  const locations = shallowRef<{ list: PdfLocation[]; index: number }>({ list: [], index: -1 })

  const getLocation = (): PdfLocation => {
    const { box } = boxes.value[pageIndex.value] ?? {}
    const page = layout.value.pages.find(({ index }) => index === pageIndex.value)

    if (!box || !page) {
      return { pageIndex: pageIndex.value }
    }

    const share = clamp((scroll.value.top + padding.value - page.y) / page.height, 0, 1)

    return {
      pageIndex: pageIndex.value,
      ...(boxes.value[pageIndex.value]!.rotation === 0 && share > 0.02
        ? { at: { y: box.y + box.height * (1 - share) } }
        : undefined),
    }
  }

  function show(location: PdfLocation, smooth = false) {
    const index = clamp(location.pageIndex, 0, Math.max(0, core.pages.value.length - 1))
    const isNewLayout = mode.value === 'page' && index !== pageIndex.value
    const next = { ...location, pageIndex: index }

    if (isNewLayout) {
      target = next
      pageIndex.value = index
      return
    }

    // Set first, so that the highlighted thumbnail does not run through all pages in between.
    lockedUntil = Date.now() + 100
    pageIndex.value = index
    scrollTo(
      next,
      smooth && Math.abs(index - (getMainPage(layout.value, scroll.value) ?? index)) < 4,
    )
  }

  /** Shows a page. Jumps are remembered, so that the user can go back. */
  function goTo(
    location: number | PdfLocation,
    { smooth = false, remember = true }: { smooth?: boolean; remember?: boolean } = {},
  ) {
    const next = typeof location === 'number' ? { pageIndex: location } : location

    if (core.pages.value.length === 0) {
      pageIndex.value = Math.max(0, next.pageIndex)
      return
    }

    if (remember) {
      const { list, index } = locations.value
      const before = [...list.slice(0, Math.max(0, index)), getLocation()]

      locations.value = { list: [...before.slice(-49), next], index: Math.min(50, before.length) }
    }

    show(next, smooth)
  }

  const canGoBack = computed(() => locations.value.index > 0)
  const canGoForward = computed(() => locations.value.index < locations.value.list.length - 1)

  function travel(step: 1 | -1) {
    const { list, index } = locations.value
    const next = list[index + step]

    if (next) {
      const updated = [...list]

      updated[index] = getLocation()
      locations.value = { list: updated, index: index + step }
      show(next)
    }
  }

  /** Next or previous page, or two pages next to each other. */
  function step(direction: 1 | -1) {
    const count = core.pages.value.length
    const current = getSpreadOf(pageIndex.value, count, spreads.value)
    const next = direction === 1 ? current.at(-1)! + 1 : current[0]! - 1

    if (next >= 0 && next < count) {
      goTo(getSpreadOf(next, count, spreads.value)[0]!, { remember: false, smooth: true })
    }
  }

  /** Scrolls only as far as it is needed to see a part of a page. */
  function reveal(index: number, rect: { x: number; y: number; width: number; height: number }) {
    const page = layout.value.pages.find((item) => item.index === index)
    const geometry = boxes.value[index]

    if (!geometry) {
      return
    }

    const { box, rotation: angle } = geometry
    const matrix = getPageMatrix(box, angle, scale.value)
    const a = applyMatrix(matrix, rect)
    const b = applyMatrix(matrix, { x: rect.x + rect.width, y: rect.y + rect.height })

    if (page) {
      const left = page.x + Math.min(a.x, b.x)
      const right = page.x + Math.max(a.x, b.x)
      const top = page.y + Math.min(a.y, b.y)
      const bottom = page.y + Math.max(a.y, b.y)
      const area = scroll.value

      if (
        left >= area.left &&
        right <= area.left + area.width &&
        top >= area.top + 20 &&
        bottom <= area.top + area.height - 20
      ) {
        return
      }
    }

    const { width, height } = getRotatedSize(box, angle)

    if (mode.value === 'page' && index !== pageIndex.value) {
      pageIndex.value = index
    }

    pageIndex.value = index
    lockedUntil = Date.now() + 100

    const anchor: Anchor = {
      pageIndex: index,
      x: (a.x + b.x) / 2 / (width * scale.value),
      y: (a.y + b.y) / 2 / (height * scale.value),
      left: scroll.value.width / 2,
      top: scroll.value.height / 3,
    }

    if (page) {
      scrollTo(anchor)
    } else {
      target = anchor
      void nextTick(() => {
        if (target === anchor) {
          target = null
          scrollTo(anchor)
        }
      })
    }
  }

  /* Zoom */

  /** Changes the zoom. The point at `anchor`, in pixels of the visible area, stays in place. */
  function setZoom(value: PdfZoom, anchor?: { left: number; top: number }) {
    const next = typeof value === 'number' ? clamp(value, MIN_ZOOM, MAX_ZOOM) : value

    if (next === zoom.value) {
      return
    }

    const before = zoomFactor.value

    target = anchor
      ? getAnchor(anchor.left, anchor.top)
      : getAnchor(scroll.value.width / 2, typeof next === 'number' ? scroll.value.height / 2 : 0)
    zoom.value = next

    if (zoomFactor.value === before) {
      target = null
    }
  }

  const zoomBy = (direction: 1 | -1, anchor?: { left: number; top: number }) =>
    setZoom(getNextZoom(zoomFactor.value, direction), anchor)

  /** Zooms so that a rectangle, in pixels of the document, fills the visible area. */
  function zoomToArea({
    x,
    y,
    width,
    height,
  }: {
    x: number
    y: number
    width: number
    height: number
  }) {
    if (width < 8 || height < 8) {
      return
    }

    const factor = Math.min(scroll.value.width / width, scroll.value.height / height)
    const next = clamp(zoomFactor.value * factor, MIN_ZOOM, MAX_ZOOM)
    const anchor = getAnchor(x + width / 2 - scroll.value.left, y + height / 2 - scroll.value.top)

    target = anchor && {
      ...anchor,
      left: scroll.value.width / 2,
      top: scroll.value.height / 2,
    }

    if (next === zoom.value) {
      target = null
    }

    zoom.value = next
  }

  const rotate = (degrees = 90) => {
    target = { pageIndex: pageIndex.value }
    rotation.value = normalizeRotation(rotation.value + degrees)
  }

  function setSpread(value: PdfSpread) {
    if (value !== spread.value) {
      target = { pageIndex: pageIndex.value }
      spread.value = value
    }
  }

  function setScrollMode(value: PdfScrollMode) {
    if (value !== scrollMode.value) {
      target = { pageIndex: pageIndex.value }
      scrollMode.value = value
    }
  }

  watch(
    presenting,
    () => {
      target = { pageIndex: pageIndex.value }
    },
    { flush: 'sync' },
  )

  watch(
    () => core.pages.value.length,
    (count) => {
      if (count > 0 && pageIndex.value > count - 1) {
        pageIndex.value = count - 1
      }
    },
  )
  core.events.on('open', () => {
    pageIndex.value = clamp((defaults.page ?? 1) - 1, 0, core.pages.value.length - 1)
    locations.value = { list: [], index: -1 }
    target = { pageIndex: pageIndex.value }
    void nextTick(() => scrollTo({ pageIndex: pageIndex.value }))
  })
  core.events.on('close', () => {
    rotation.value = defaults.rotation ?? 0
  })

  /** Shown instead of the number, such as `iv`. */
  const pageLabel = computed(
    () => core.pages.value[pageIndex.value]?.label ?? String(pageIndex.value + 1),
  )

  /** Finds a page by its label or number. */
  function findPage(text: string) {
    const value = text.trim()
    const byLabel = core.pages.value.findIndex(
      ({ label }) => label?.toLowerCase() === value.toLowerCase(),
    )
    const number = Number(value)

    if (byLabel >= 0) {
      return byLabel
    }

    return Number.isInteger(number) && number >= 1 && number <= core.pages.value.length
      ? number - 1
      : null
  }

  return {
    zoom,
    zoomFactor,
    scale,
    rotation,
    spread,
    scrollMode,
    mode,
    pageIndex,
    pageLabel,
    nightMode,
    presenting,
    boxes,
    layout,
    scroll,
    visiblePages,
    renderedPages,
    element,
    attach,
    measure,
    handleScroll,
    goTo,
    next: () => step(1),
    previous: () => step(-1),
    reveal,
    findPage,
    canGoBack,
    canGoForward,
    back: () => travel(-1),
    forward: () => travel(1),
    setZoom,
    zoomBy,
    zoomToArea,
    rotate,
    setSpread,
    setScrollMode,
  }
}

export type PdfView = ReturnType<typeof createPdfView>
