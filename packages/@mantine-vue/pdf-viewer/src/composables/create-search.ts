import { computed, ref, shallowRef, watch } from 'vue'
import { createMatch, createSearchPattern, findInText, type PdfPageText } from '../core/search'
import type { PdfPage, PdfSearchMatch, PdfSearchOptions } from '../types'
import type { PdfCore } from './create-core'

export type PdfSearchStatus = 'idle' | 'searching' | 'done' | 'invalid'

/** Stops a search in long documents that would find the same letter on every page. */
const MAX_MATCHES = 10_000

export function createPdfText(core: PdfCore) {
  const texts = new WeakMap<object, Map<number, Promise<PdfPageText>>>()

  /** Text of a page with its positions. */
  function getPageText(page: PdfPage): Promise<PdfPageText> {
    const file = page.source === null ? undefined : core.files.get(page.source)

    if (!file) {
      return Promise.resolve({ text: '', items: [] })
    }

    const cache = texts.get(file) ?? new Map<number, Promise<PdfPageText>>()

    texts.set(file, cache)

    let text = cache.get(page.index)

    if (!text) {
      text = file.document.getText(page.index)
      cache.set(page.index, text)
      text.catch(() => cache.delete(page.index))
    }

    return text
  }

  /** Plain text of pages, all by default. */
  async function extractText(pageIds?: string[]) {
    core.assertCan('copy')

    const wanted = pageIds && new Set(pageIds)
    const result: { pageId: string; text: string }[] = []

    for (const page of core.pages.value) {
      if (!wanted || wanted.has(page.id)) {
        result.push({ pageId: page.id, text: (await getPageText(page)).text })
      }
    }

    return result
  }

  return { getPageText, extractText }
}

export type PdfTextReader = ReturnType<typeof createPdfText>

export function createPdfSearch(
  core: PdfCore,
  text: PdfTextReader,
  { onActivate }: { onActivate: (match: PdfSearchMatch) => void },
) {
  const query = ref('')
  const options = shallowRef<PdfSearchOptions>({})
  const status = ref<PdfSearchStatus>('idle')

  /** Share of the document that was searched. */
  const progress = ref(0)
  const matches = shallowRef<PdfSearchMatch[]>([])
  const activeIndex = ref(-1)
  const active = computed(() => matches.value[activeIndex.value])
  const byPage = computed(() => {
    const result = new Map<string, PdfSearchMatch[]>()

    matches.value.forEach((match) => {
      const list = result.get(match.pageId)

      if (list) {
        list.push(match)
      } else {
        result.set(match.pageId, [match])
      }
    })

    return result
  })
  let current = 0

  function activate(index: number) {
    const match = matches.value[index]

    if (match) {
      activeIndex.value = index
      onActivate(match)
    }
  }

  const move = (step: 1 | -1) => {
    const { length } = matches.value

    if (length > 0) {
      activate((activeIndex.value + step + length) % length)
    }
  }

  function clear() {
    current += 1
    query.value = ''
    matches.value = []
    activeIndex.value = -1
    status.value = 'idle'
  }

  /** Searches the document. Starts with the page `from`, and shows the first match after it. */
  async function run(
    text_: string,
    settings: PdfSearchOptions & { from?: number; activate?: boolean } = {},
  ): Promise<PdfSearchMatch[]> {
    const { from = 0, activate: shouldActivate = true, ...next } = settings
    const id = (current += 1)

    query.value = text_
    options.value = next
    matches.value = []
    activeIndex.value = -1
    progress.value = 0

    const pattern = createSearchPattern(text_, next)

    if (!pattern) {
      status.value = text_.trim() === '' ? 'idle' : 'invalid'
      return []
    }

    status.value = 'searching'
    core.log('search')

    const pages = core.pages.value
    const found: PdfSearchMatch[][] = Array.from({ length: pages.length }, () => [])
    let total = 0
    let updatedAt = Date.now()

    const publish = () => {
      const previous = active.value?.id

      matches.value = found.flat()
      activeIndex.value = previous ? matches.value.findIndex((match) => match.id === previous) : -1

      if (!previous && shouldActivate && matches.value.length > 0) {
        const index = matches.value.findIndex(({ pageIndex }) => pageIndex >= from)

        activate(Math.max(0, index))
      }
    }

    for (let step = 0; step < pages.length && total < MAX_MATCHES; step += 1) {
      const index = (from + step) % pages.length
      const page = pages[index]!
      const pageText = await text.getPageText(page).catch(() => null)

      if (id !== current) {
        return []
      }

      if (pageText) {
        found[index] = findInText(pageText.text, pattern, {
          matchDiacritics: next.matchDiacritics || next.regex,
          limit: MAX_MATCHES - total,
        }).map((range) => createMatch(pageText.text, range, page.id, index))
        total += found[index]!.length
      }

      progress.value = (step + 1) / pages.length

      // Results appear while the search goes on, but not for every page.
      if ((total > 0 && matches.value.length === 0) || Date.now() - updatedAt > 150) {
        publish()
        updatedAt = Date.now()
      }
    }

    publish()
    status.value = 'done'

    return matches.value
  }

  // The positions belong to pages that may have been moved or removed.
  watch(core.pages, (pages) => {
    if (matches.value.length === 0) {
      return
    }

    const positions = new Map(pages.map(({ id }, index) => [id, index]))
    const activeId = active.value?.id

    matches.value = matches.value
      .flatMap((match) => {
        const pageIndex = positions.get(match.pageId)

        return pageIndex === undefined ? [] : [{ ...match, pageIndex }]
      })
      .sort((a, b) => a.pageIndex - b.pageIndex || a.start - b.start)
    activeIndex.value = matches.value.findIndex(({ id }) => id === activeId)
  })
  watch(
    () => core.status.value,
    (value) => {
      if (value !== 'ready') {
        clear()
      }
    },
  )

  return {
    query,
    options,
    status,
    progress,
    matches,
    byPage,
    activeIndex,
    active,
    run,
    activate,
    next: () => move(1),
    previous: () => move(-1),
    clear,
  }
}

export type PdfSearch = ReturnType<typeof createPdfSearch>
