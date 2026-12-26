import { computed, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { diffLists } from '../core/diff'
import { getTextRects, type PdfPageText } from '../core/search'
import { isAbortError } from '../core/utils'
import type { PdfRenderEngine } from '../engine/types'
import type { PdfError, PdfRect, PdfSource } from '../types'
import { toError } from './create-core'
import { usePdfViewer, type PdfController } from './use-pdf-viewer'

export type PdfChangeKind = 'insert' | 'delete' | 'replace'

/** Text of a change on one page. */
export interface PdfComparePart {
  pageIndex: number
  text: string
  rects: PdfRect[]
}

export interface PdfTextChange {
  id: string
  kind: PdfChangeKind

  /** Text that is missing in the new document. Empty for text that was added. */
  before: PdfComparePart[]

  /** Text that is missing in the old document. Empty for text that was removed. */
  after: PdfComparePart[]

  /** Pages next to the change in both documents. */
  pageIndexes: { before: number; after: number }
}

export interface UsePdfCompareOptions {
  /** Old document, or the controller of a document that is open already. */
  before: MaybeRefOrGetter<PdfSource | null | undefined> | PdfController

  /** New document, or the controller of a document that is open already. */
  after: MaybeRefOrGetter<PdfSource | null | undefined> | PdfController
  engine?: PdfRenderEngine

  /** Whether `Word` and `word` are the same. */
  ignoreCase?: MaybeRefOrGetter<boolean | undefined>
}

interface Word {
  key: string
  pageIndex: number
  start: number
  end: number
}

const isController = (value: unknown): value is PdfController =>
  !!value && typeof value === 'object' && 'core' in value && 'view' in value

/** Finds what was added, removed and changed in the text of two documents. */
export function usePdfCompare(options: UsePdfCompareOptions) {
  const create = (source: UsePdfCompareOptions['before']) =>
    isController(source)
      ? source
      : usePdfViewer({
          source: () => toValue(source as MaybeRefOrGetter<PdfSource | null | undefined>),
          engine: options.engine,
          readOnly: true,
        })
  const before = create(options.before)
  const after = create(options.after)
  const changes = shallowRef<PdfTextChange[]>([])
  const isComparing = ref(false)
  const compareError = shallowRef<PdfError | null>(null)
  const activeIndex = ref(-1)
  let run = 0

  const status = computed(() => {
    const both = [before.status.value, after.status.value]

    if (both.includes('error') || compareError.value) {
      return 'error'
    }

    return both.includes('empty')
      ? 'empty'
      : both.includes('loading') || isComparing.value
        ? 'loading'
        : 'ready'
  })
  const error = computed(() => before.error.value ?? after.error.value ?? compareError.value)
  const active = computed(() => changes.value[activeIndex.value] ?? null)

  async function readWords(controller: PdfController, isCurrent: () => boolean) {
    const texts: PdfPageText[] = []
    const words: Word[] = []
    const ignoreCase = !!toValue(options.ignoreCase)

    for (const [pageIndex, page] of controller.pageList.value.entries()) {
      const text = await controller.text.getPageText(page)

      if (!isCurrent()) {
        break
      }

      texts.push(text)

      for (const match of text.text.matchAll(/\S+/gu)) {
        words.push({
          key: ignoreCase ? match[0].toLowerCase() : match[0],
          pageIndex,
          start: match.index,
          end: match.index + match[0].length,
        })
      }
    }

    return { texts, words }
  }

  /** One part for each page that the words are on. */
  function getParts({ texts }: { texts: PdfPageText[] }, words: Word[]): PdfComparePart[] {
    const parts: PdfComparePart[] = []

    for (let from = 0; from < words.length; ) {
      const { pageIndex, start } = words[from]!
      let to = from

      while (words[to + 1]?.pageIndex === pageIndex) {
        to += 1
      }

      const range = { start, end: words[to]!.end }
      const text = texts[pageIndex]!

      parts.push({
        pageIndex,
        text: text.text.slice(range.start, range.end).replace(/\s+/g, ' '),
        rects: getTextRects(text, range),
      })
      from = to + 1
    }

    return parts
  }

  async function compare() {
    run += 1

    const id = run
    const isCurrent = () => run === id

    isComparing.value = true
    compareError.value = null
    activeIndex.value = -1

    try {
      const [old, next] = await Promise.all([
        readWords(before, isCurrent),
        readWords(after, isCurrent),
      ])

      if (!isCurrent()) {
        return
      }

      const result: PdfTextChange[] = []
      const parts = diffLists(
        old.words.map(({ key }) => key),
        next.words.map(({ key }) => key),
      )
      const pageAt = ({ words }: { words: Word[] }, index: number) =>
        (words[index] ?? words.at(-1))?.pageIndex ?? 0

      for (let index = 0; index < parts.length; index += 1) {
        const { type, from: a, to: b } = parts[index]!

        if (type === 'equal') {
          continue
        }

        const following = parts[index + 1]
        const isReplaced = !!following && following.type !== 'equal' && following.type !== type
        const removed = type === 'delete' ? a : isReplaced ? following.from : null
        const added = type === 'insert' ? b : isReplaced ? following.to : null

        if (isReplaced) {
          index += 1
        }

        result.push({
          id: `change-${result.length}`,
          kind: removed && added ? 'replace' : added ? 'insert' : 'delete',
          before: removed ? getParts(old, old.words.slice(removed[0], removed[1])) : [],
          after: added ? getParts(next, next.words.slice(added[0], added[1])) : [],
          pageIndexes: { before: pageAt(old, a[0]), after: pageAt(next, b[0]) },
        })
      }

      changes.value = result
    } catch (reason) {
      if (isCurrent() && !isAbortError(reason)) {
        compareError.value = toError(reason)
      }
    } finally {
      if (isCurrent()) {
        isComparing.value = false
      }
    }
  }

  watch(
    [
      before.status,
      after.status,
      () => before.core.file.value,
      () => after.core.file.value,
      () => toValue(options.ignoreCase),
    ],
    ([first, second]) => {
      changes.value = []

      if (first === 'ready' && second === 'ready') {
        void compare()
      } else {
        run += 1
        isComparing.value = false
      }
    },
    { immediate: true },
  )

  function move(step: number) {
    const { length } = changes.value

    if (length > 0) {
      activeIndex.value =
        activeIndex.value === -1 && step < 0
          ? length - 1
          : (activeIndex.value + step + length) % length
    }
  }

  return {
    before,
    after,
    status,
    error,
    changes,
    activeIndex,
    active,
    next: () => move(1),
    previous: () => move(-1),
    compare,
  }
}

export type PdfCompareState = ReturnType<typeof usePdfCompare>
