import { computed } from 'vue'
import { detectSensitiveText, type PdfDetector, type PdfSensitiveKind } from '../core/detect'
import { inflate } from '../core/geometry'
import { createSearchPattern, findInText, getTextRects, type PdfTextRange } from '../core/search'
import type { PdfRedactOptions, PdfSanitizeOptions } from '../engine/types'
import {
  PdfError,
  type PdfAnnotation,
  type PdfDocumentPermissions,
  type PdfPage,
  type PdfProtection,
  type PdfRect,
  type PdfSearchMatch,
  type PdfSearchOptions,
} from '../types'
import type { PdfAnnotations } from './create-annotations'
import type { PdfCore } from './create-core'
import type { PdfTextReader } from './create-search'

export interface PdfRedactionMarkOptions {
  /** Color of the area after it was redacted. */
  color?: string
  overlayText?: string
}

export interface PdfSensitiveMatch {
  kind: string
  pageId: string
  text: string
  start: number
  end: number
}

export function createPdfSecurity(core: PdfCore, annotations: PdfAnnotations, text: PdfTextReader) {
  const { state, contentEngine } = core

  /** Areas that are marked, but not removed yet. */
  const redactions = computed(() =>
    annotations.all.value.filter(({ type }) => type === 'redaction'),
  )
  const canRedact = computed(() => !!contentEngine && core.can('redact'))

  /**
   * Rectangles of ranges of a page. The content engine knows the exact position of every
   * character. Without it, the area is a bit larger to be on the safe side.
   */
  async function getRects(page: PdfPage, ranges: PdfTextRange[]): Promise<PdfRect[][]> {
    const pageText = await text.getPageText(page)
    const estimated = ranges.map((range) =>
      getTextRects(pageText, range).map((rect) => inflate(rect, 1)),
    )
    const file = page.source === null ? undefined : core.files.get(page.source)

    if (!contentEngine || !file || ranges.length === 0) {
      return estimated
    }

    const source = {
      data: await file.document.getData(),
      password: file.document.getPassword(),
    }

    return Promise.all(
      ranges.map(async (range, index) => {
        const value = pageText.text.slice(range.start, range.end)
        const pattern = createSearchPattern(value, { caseSensitive: true, matchDiacritics: true })

        if (!pattern || estimated[index]!.length === 0) {
          return estimated[index]!
        }

        const found = await contentEngine
          .getTextRects(source, page.index, { source: pattern.source, flags: pattern.flags })
          .catch(() => [])
        const target = estimated[index]![0]!
        // The same text can be on the page several times.
        const closest = found
          .filter(({ rects }) => rects.length > 0)
          .map(({ rects }) => ({
            rects,
            distance:
              Math.abs(rects[0]!.x + rects[0]!.width / 2 - target.x - target.width / 2) +
              Math.abs(rects[0]!.y + rects[0]!.height / 2 - target.y - target.height / 2),
          }))
          .sort((a, b) => a.distance - b.distance)[0]

        return closest && closest.distance < Math.max(40, target.width)
          ? closest.rects
          : estimated[index]!
      }),
    )
  }

  /** Marks ranges of the text for redaction. */
  async function markRanges(
    ranges: { pageId: string; start: number; end: number; text?: string }[],
    { color, overlayText }: PdfRedactionMarkOptions = {},
  ): Promise<PdfAnnotation[]> {
    core.assertCan('redact')

    const byPage = new Map<string, typeof ranges>()

    ranges.forEach((range) =>
      byPage.set(range.pageId, [...(byPage.get(range.pageId) ?? []), range]),
    )

    const marks: Parameters<PdfAnnotations['add']>[0][] = []

    for (const page of core.pages.value) {
      const list = byPage.get(page.id)

      if (list) {
        const rects = await getRects(page, list)

        list.forEach((range, index) => {
          if (rects[index]!.length > 0) {
            marks.push({
              type: 'redaction',
              pageId: page.id,
              rects: rects[index],
              markedText: range.text,
              overlayText,
              ...(color ? { style: { fill: color } } : undefined),
            })
          }
        })
      }
    }

    return marks.length > 0 ? annotations.add(marks.flat()) : []
  }

  /** Marks results of `search` or `findSensitive`. */
  const markMatches = (
    matches: (PdfSearchMatch | PdfSensitiveMatch)[],
    options?: PdfRedactionMarkOptions,
  ) => markRanges(matches, options)

  /** Marks everything that matches a query. */
  async function markSearch(
    query: string,
    { color, overlayText, ...options }: PdfSearchOptions & PdfRedactionMarkOptions = {},
  ) {
    const pattern = createSearchPattern(query, options)

    if (!pattern) {
      throw new PdfError('invalid', 'The search cannot be read.')
    }

    const found: Parameters<typeof markRanges>[0] = []

    for (const page of core.pages.value) {
      const content = (await text.getPageText(page)).text

      findInText(content, pattern, {
        matchDiacritics: options.matchDiacritics || options.regex,
      }).forEach((range) =>
        found.push({ ...range, pageId: page.id, text: content.slice(range.start, range.end) }),
      )
    }

    return markRanges(found, { color, overlayText })
  }

  /** Looks for information such as addresses and account numbers. */
  async function findSensitive({
    kinds,
    detect,
  }: { kinds?: PdfSensitiveKind[]; detect?: PdfDetector } = {}): Promise<PdfSensitiveMatch[]> {
    const found: PdfSensitiveMatch[] = []

    for (const page of core.pages.value) {
      const content = (await text.getPageText(page)).text
      const ranges = [...detectSensitiveText(content, kinds), ...((await detect?.(content)) ?? [])]

      ranges.forEach(({ kind, start, end }) =>
        found.push({ kind, start, end, pageId: page.id, text: content.slice(start, end) }),
      )
    }

    return found
  }

  /**
   * Removes everything below the marked areas from the file. This cannot be undone, and clears
   * the history.
   */
  async function applyRedactions(
    options: Omit<PdfRedactOptions, 'areas'> & { ids?: string[] } = {},
  ) {
    core.assertCan('redact')

    if (!contentEngine) {
      throw new PdfError(
        'missing-engine',
        'Content can only be removed with a content engine, see `createPdfiumEngine`.',
      )
    }

    await annotations.loadAll()

    const { ids, ...settings } = options
    const wanted = redactions.value.filter(({ id }) => !ids || ids.includes(id))
    const positions = core.pageIndexes.value
    const areas = wanted.map((item) => ({
      pageIndex: positions.get(item.pageId)!,
      rects: item.rects?.length ? item.rects : [item.rect],
      color: item.style.fill ?? '#000000',
      overlayText: item.overlayText,
    }))

    if (areas.length === 0) {
      return { count: 0, rasterizedPages: [] as number[] }
    }

    return core.run('redacting', async () => {
      const result = await core.transform(
        'redact',
        async (data) => {
          const redacted = await contentEngine.redact({ data }, { ...settings, areas })

          await assertRemoved(redacted.data, areas)

          return redacted
        },
        { keepHistory: false },
      )

      core.log('redact', {
        detail: `${areas.length}`,
        pageIds: [...new Set(wanted.map(({ pageId }) => pageId))],
      })

      return { count: areas.length, rasterizedPages: result.rasterizedPages }
    })
  }

  /** Reads the result with another engine, and fails if text is left in an area. */
  async function assertRemoved(
    data: Uint8Array,
    areas: { pageIndex: number; rects: PdfRect[]; overlayText?: string }[],
  ) {
    const document = await core.engine.open({ data: data.slice() })

    try {
      for (const pageIndex of new Set(areas.map((area) => area.pageIndex))) {
        const { items } = await document.getText(pageIndex)
        const onPage = areas.filter((area) => area.pageIndex === pageIndex)

        for (const item of items) {
          const isOverlay = onPage.some(({ overlayText }) =>
            overlayText?.includes(item.text.trim()),
          )

          if (item.text.trim() === '' || isOverlay || item.rtl) {
            continue
          }

          const [a, b, , , e, f] = item.transform
          const length = Math.hypot(a, b) || 1
          const height = item.height || length
          // Only text that lies completely in an area, as the borders are estimated.
          const start = { x: e, y: f + height * 0.3 }
          const end = {
            x: e + (a / length) * item.width,
            y: f + (b / length) * item.width + height * 0.3,
          }
          const isInside = onPage.some(({ rects }) =>
            rects.some((rect) =>
              [start, end].every(
                (point) =>
                  point.x >= rect.x - 0.5 &&
                  point.x <= rect.x + rect.width + 0.5 &&
                  point.y >= rect.y &&
                  point.y <= rect.y + rect.height,
              ),
            ),
          )

          if (isInside) {
            throw new PdfError('failed', 'The redaction left text behind and was not applied.')
          }
        }
      }
    } finally {
      await document.destroy()
    }
  }

  /** Removes hidden information such as metadata and scripts. This cannot be undone. */
  async function sanitize(options: PdfSanitizeOptions | true = true) {
    core.assertCan('redact')

    await core.run('sanitizing', async () => {
      const before = state.value
      const { protection } = await core.bake()
      const data = await core.write({ withoutProtection: true, sanitize: options })
      if (state.value !== before) {
        throw new PdfError('failed', 'The document changed while it was being sanitized.')
      }
      await core.rebase(data, 'sanitize', { keepHistory: false, protection })
    })
    core.log('change', { detail: 'sanitize' })
  }

  /* Passwords */

  const isProtected = computed(() => {
    void core.revision.value

    const { protection } = state.value

    return protection === null ? !!core.file.value?.inspection?.encrypted : protection !== false
  })

  /** Saves the document with passwords and restrictions from now on. */
  function protect(protection: PdfProtection) {
    core.assertCan('protect')

    const restricts = Object.values(protection.permissions ?? {}).includes(false)

    if (!protection.userPassword && !protection.ownerPassword) {
      throw new PdfError('failed', 'A protected document needs a password.')
    }

    // Without another password, everyone who can open the document could lift the restrictions.
    if (
      restricts &&
      (!protection.ownerPassword || protection.ownerPassword === protection.userPassword)
    ) {
      throw new PdfError('failed', 'Restrictions need an owner password of their own.')
    }

    core.update('protect', { protection }, { activity: false })
    core.log('protect', { detail: 'set' })
  }

  function unprotect() {
    core.assertCan('protect')
    core.update('protect', { protection: false }, { activity: false })
    core.log('protect', { detail: 'removed' })
  }

  const documentPermissions = computed<PdfDocumentPermissions | null>(
    () => core.documentPermissions.value,
  )

  return {
    redactions,
    canRedact,
    isProtected,
    documentPermissions,
    markRanges,
    markMatches,
    markSearch,
    findSensitive,
    applyRedactions,
    sanitize,
    protect,
    unprotect,
  }
}

export type PdfSecurity = ReturnType<typeof createPdfSecurity>
