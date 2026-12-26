import { clamp } from './utils'

/** `cover` shows the first page alone, and then two pages next to each other. */
export type PdfSpread = 'single' | 'double' | 'cover'
export type PdfScrollMode = 'vertical' | 'horizontal' | 'page'
export type PdfZoom = number | 'page-width' | 'page-fit'

export interface PdfLayoutPage {
  index: number
  x: number
  y: number
  width: number
  height: number
}

export interface PdfLayout {
  width: number
  height: number

  /** Pages that are laid out, in their order. */
  pages: PdfLayoutPage[]
}

interface Size {
  width: number
  height: number
}

/** Pixels of a point at 100 %, as screens have 96 pixels per inch and PDF has 72 points. */
export const PIXELS_PER_POINT = 96 / 72
export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 16
export const ZOOM_LEVELS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8, 12, 16]

/** Indexes of the pages that are next to each other. */
export function getSpreads(count: number, spread: PdfSpread): number[][] {
  const rows: number[][] = []

  for (let index = 0; index < count; ) {
    const size = spread === 'single' || (spread === 'cover' && index === 0) ? 1 : 2

    rows.push(Array.from({ length: Math.min(size, count - index) }, (_, offset) => index + offset))
    index += size
  }

  return rows
}

/** Pages that are shown together with another one. */
export function getSpreadOf(index: number, count: number, spread: PdfSpread): number[] {
  if (spread === 'single' || (spread === 'cover' && index === 0)) {
    return [index]
  }

  const first = spread === 'cover' ? index - ((index - 1) % 2) : index - (index % 2)

  return first + 1 < count ? [first, first + 1] : [first]
}

export interface PdfLayoutOptions {
  /** Sizes of the pages in points, including their rotation. */
  sizes: Size[]

  /** Pixels for each point. */
  scale: number
  spread: PdfSpread
  scrollMode: PdfScrollMode

  /** Page that is shown when only one is visible at a time. */
  current: number
  gap: number
  padding: number

  /** Size of the visible area. */
  viewport: Size
  rtl?: boolean
}

/** Places the pages. Smaller ones are centered. */
export function createLayout({
  sizes,
  scale,
  spread,
  scrollMode,
  current,
  gap,
  padding,
  viewport,
  rtl,
}: PdfLayoutOptions): PdfLayout {
  if (sizes.length === 0) {
    return { width: viewport.width, height: viewport.height, pages: [] }
  }

  const spreads =
    scrollMode === 'page'
      ? [getSpreadOf(clamp(current, 0, sizes.length - 1), sizes.length, spread)]
      : getSpreads(sizes.length, spread)
  const rows = spreads.map((indexes) => {
    const items = indexes.map((index) => ({
      index,
      width: Math.round(sizes[index]!.width * scale),
      height: Math.round(sizes[index]!.height * scale),
    }))

    return {
      items: rtl ? [...items].reverse() : items,
      width: items.reduce((sum, { width }) => sum + width, 0) + gap * (items.length - 1),
      height: Math.max(...items.map(({ height }) => height)),
    }
  })
  const isHorizontal = scrollMode === 'horizontal'
  const widest = rows.reduce((max, row) => Math.max(max, row.width), 0)
  const highest = rows.reduce((max, row) => Math.max(max, row.height), 0)
  const along = rows.reduce(
    (sum, row) => sum + (isHorizontal ? row.width : row.height),
    gap * (rows.length - 1),
  )
  const width = Math.max(viewport.width, (isHorizontal ? along : widest) + padding * 2)
  const height = Math.max(viewport.height, (isHorizontal ? highest : along) + padding * 2)
  const pages: PdfLayoutPage[] = []
  // A document that is smaller than the viewport is centered.
  let offset = isHorizontal
    ? (width - along) / 2
    : scrollMode === 'page'
      ? (height - along) / 2
      : padding

  if (isHorizontal && rtl) {
    rows.reverse()
  }

  for (const row of rows) {
    let x = isHorizontal ? offset : (width - row.width) / 2

    for (const item of row.items) {
      pages.push({
        index: item.index,
        x: Math.round(x),
        y: Math.round(
          isHorizontal ? (height - item.height) / 2 : offset + (row.height - item.height) / 2,
        ),
        width: item.width,
        height: item.height,
      })
      x += item.width + gap
    }

    offset += (isHorizontal ? row.width : row.height) + gap
  }

  return { width, height, pages }
}

export interface PdfScrollRect extends Size {
  left: number
  top: number
}

/** Pages within the visible area and `overscan` pixels around it. */
export const getVisiblePages = (
  { pages }: PdfLayout,
  { left, top, width, height }: PdfScrollRect,
  overscan = 0,
) =>
  pages.filter(
    (page) =>
      page.y + page.height >= top - overscan &&
      page.y <= top + height + overscan &&
      page.x + page.width >= left - overscan &&
      page.x <= left + width + overscan,
  )

/** Page that takes up most of the visible area. */
export function getMainPage(layout: PdfLayout, scroll: PdfScrollRect): number | null {
  let result: number | null = null
  let largest = 0

  for (const page of getVisiblePages(layout, scroll)) {
    const width =
      Math.min(page.x + page.width, scroll.left + scroll.width) - Math.max(page.x, scroll.left)
    const height =
      Math.min(page.y + page.height, scroll.top + scroll.height) - Math.max(page.y, scroll.top)
    // The share of the page matters as well, for documents with pages of different sizes.
    const share = Math.max(0, width) * Math.max(0, height)
    const weight = share + share / Math.max(1, page.width * page.height)

    if (weight > largest + 1 || (weight > 0 && result === null)) {
      largest = weight
      result = page.index
    }
  }

  return result
}

/** Zoom at which some pages fit into the visible area. */
export function getFitZoom(
  mode: 'page-width' | 'page-fit',
  sizes: Size[],
  viewport: Size,
  gap: number,
  padding: number,
) {
  const width = sizes.reduce((sum, size) => sum + size.width, 0) || 1
  const height = Math.max(1, ...sizes.map((size) => size.height))
  const horizontal = (viewport.width - padding * 2 - gap * (sizes.length - 1)) / width
  const vertical = (viewport.height - padding * 2) / height
  const scale = mode === 'page-width' ? horizontal : Math.min(horizontal, vertical)

  return clamp(scale / PIXELS_PER_POINT, MIN_ZOOM, MAX_ZOOM)
}

export const getNextZoom = (zoom: number, direction: 1 | -1) =>
  direction === 1
    ? (ZOOM_LEVELS.find((level) => level > zoom * 1.01) ?? MAX_ZOOM)
    : ([...ZOOM_LEVELS].reverse().find((level) => level < zoom * 0.99) ?? MIN_ZOOM)
