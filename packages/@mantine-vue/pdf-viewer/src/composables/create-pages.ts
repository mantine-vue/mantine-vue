import { computed, shallowRef, watch } from 'vue'
import { containsRect, normalizeRotation } from '../core/geometry'
import { parsePageRange, splitPages } from '../core/pages'
import { createId } from '../core/utils'
import { PdfError, type PdfDecoration, type PdfPage, type PdfRect, type PdfSource } from '../types'
import type { PdfCore } from './create-core'

export interface PdfInsertOptions {
  /** Position of the first new page. At the end by default. */
  at?: number

  /** Pages of the other document, such as `1-3, 5`. All by default. */
  range?: string
  password?: string
}

const DECORATION_DEFAULTS: Record<PdfDecoration['kind'], Omit<PdfDecoration, 'id' | 'kind'>> = {
  watermark: {
    text: 'CONFIDENTIAL',
    position: 'center',
    color: '#868e96',
    opacity: 0.25,
    fontSize: 64,
    rotation: -45,
    margin: 0,
  },
  header: {
    text: '{title}',
    position: 'top-center',
    color: '#495057',
    opacity: 1,
    fontSize: 10,
    rotation: 0,
    margin: 24,
  },
  footer: {
    text: '{date}',
    position: 'bottom-left',
    color: '#495057',
    opacity: 1,
    fontSize: 10,
    rotation: 0,
    margin: 24,
  },
  pageNumber: {
    text: '{page} / {pages}',
    position: 'bottom-center',
    color: '#495057',
    opacity: 1,
    fontSize: 10,
    rotation: 0,
    margin: 24,
  },
  bates: {
    text: 'DOC-{number}',
    position: 'bottom-right',
    color: '#212529',
    opacity: 1,
    fontSize: 10,
    rotation: 0,
    margin: 24,
    start: 1,
    digits: 6,
  },
}

export function createPdfPages(core: PdfCore) {
  const { state, pages } = core
  const selection = shallowRef<ReadonlySet<string>>(new Set())
  const decorations = computed(() => state.value.decorations)

  watch(pages, (list) => {
    if (selection.value.size > 0) {
      const ids = new Set(list.map(({ id }) => id))

      selection.value = new Set([...selection.value].filter((id) => ids.has(id)))
    }
  })

  const toSet = (ids: string | Iterable<string>) => new Set(typeof ids === 'string' ? [ids] : ids)

  function commit(type: string, next: PdfPage[], pageIds: string[] = []) {
    core.assertCan('organizePages')
    core.update(type, { pages: next }, { activity: { pageIds } })
  }

  const change = (type: string, ids: ReadonlySet<string>, update: (page: PdfPage) => PdfPage) =>
    commit(
      type,
      pages.value.map((page) => (ids.has(page.id) ? update(page) : page)),
      [...ids],
    )

  /** Moves pages to a position, counted before the move. */
  function move(ids: string | Iterable<string>, to: number) {
    const moved = toSet(ids)
    const before = pages.value.slice(0, to).filter(({ id }) => !moved.has(id))
    const after = pages.value.slice(to).filter(({ id }) => !moved.has(id))
    const next = [...before, ...pages.value.filter(({ id }) => moved.has(id)), ...after]

    if (next.some((page, index) => page !== pages.value[index])) {
      commit('page:move', next, [...moved])
    }
  }

  const rotate = (ids: string | Iterable<string>, degrees = 90) =>
    change('page:rotate', toSet(ids), (page) => ({
      ...page,
      rotation: normalizeRotation(page.rotation + degrees),
    }))

  function remove(ids: string | Iterable<string>) {
    const removed = toSet(ids)
    const next = pages.value.filter(({ id }) => !removed.has(id))

    if (next.length === 0) {
      throw new PdfError('failed', 'A document needs at least one page.')
    }

    commit('page:remove', next, [...removed])
  }

  function duplicate(ids: string | Iterable<string>) {
    const copied = toSet(ids)
    const changes = { ...state.value.annotations }
    const next = pages.value.flatMap((page) => {
      if (!copied.has(page.id)) {
        return [page]
      }

      const copy = { ...page, id: createId('page') }

      // The copy starts with the annotations of the page as they are now.
      Object.entries(state.value.annotations).forEach(([id, annotation]) => {
        if (!id.startsWith(`${page.id}/`) && annotation?.pageId !== page.id) {
          return
        }

        const copyId = id.startsWith(`${page.id}/`)
          ? `${copy.id}/${id.slice(page.id.length + 1)}`
          : createId('annotation')

        changes[copyId] = annotation && { ...annotation, id: copyId, pageId: copy.id }
      })

      return [page, copy]
    })

    core.assertCan('organizePages')
    core.update(
      'page:duplicate',
      { pages: next, annotations: changes },
      { activity: { pageIds: [...copied] } },
    )
  }

  const insertAt = (list: PdfPage[], at = pages.value.length) => [
    ...pages.value.slice(0, at),
    ...list,
    ...pages.value.slice(at),
  ]

  /** Adds an empty page, which is as large as the one before it. */
  function insertBlank({
    at,
    size,
  }: { at?: number; size?: { width: number; height: number } } = {}) {
    const neighbor = core.geometries.value[Math.max(0, (at ?? pages.value.length) - 1)]
    const page: PdfPage = {
      id: createId('page'),
      source: null,
      index: 0,
      rotation: 0,
      size: size ?? { width: neighbor?.width ?? 595.28, height: neighbor?.height ?? 841.89 },
    }

    commit('page:insert', insertAt([page], at), [page.id])

    return page
  }

  /** Adds pages of another document. */
  async function insertFrom(source: PdfSource, { at, range, password }: PdfInsertOptions = {}) {
    core.assertCan('organizePages')

    const { entry } = await core.loadFile(source, { password })
    const indexes = parsePageRange(range, entry.document.pageCount)

    if (!indexes?.length) {
      throw new PdfError('invalid', `The pages "${range}" do not exist.`)
    }

    const added = core.createPages(entry, indexes, createId('page'))

    void core.readSizes(entry)
    commit(
      'page:import',
      insertAt(added, at),
      added.map(({ id }) => id),
    )

    return added
  }

  /** Adds images as pages. */
  async function insertImages(files: Blob[], options: { at?: number } = {}) {
    core.assertCan('organizePages')

    const images = await Promise.all(
      files.map(async (file) => {
        const bitmap = await createImageBitmap(file).catch((error) => {
          throw new PdfError('unsupported', 'The image cannot be read.', { cause: error })
        })
        const { width, height } = bitmap

        if (file.type === 'image/png' || file.type === 'image/jpeg') {
          bitmap.close()

          return { data: new Uint8Array(await file.arrayBuffer()), width, height }
        }

        const canvas = new OffscreenCanvas(width, height)

        canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
        bitmap.close()

        const blob = await canvas.convertToBlob({ type: 'image/png' })

        return { data: new Uint8Array(await blob.arrayBuffer()), width, height }
      }),
    )

    return insertFrom(await core.processor.createFromImages(images), options)
  }

  /** Shows only a part of pages. The content outside of it stays in the file. */
  function crop(ids: string | Iterable<string>, rect: PdfRect | null) {
    if (rect && (rect.width < 10 || rect.height < 10)) {
      throw new PdfError('failed', 'The visible part of a page is too small.')
    }

    change('page:crop', toSet(ids), ({ crop: _crop, ...page }) => {
      const box = core.getInfo(page)?.box ?? {
        x: 0,
        y: 0,
        width: page.size?.width ?? 595,
        height: page.size?.height ?? 842,
      }

      if (!rect || containsRect(rect, box)) {
        return page
      }

      const x = Math.max(rect.x, box.x)
      const y = Math.max(rect.y, box.y)
      const width = Math.min(rect.x + rect.width, box.x + box.width) - x
      const height = Math.min(rect.y + rect.height, box.y + box.height) - y

      return width < 10 || height < 10 ? page : { ...page, crop: { x, y, width, height } }
    })
  }

  const setLabel = (ids: string | Iterable<string>, label: string | null) =>
    change('page:label', toSet(ids), ({ label: _label, ...page }) =>
      label ? { ...page, label } : page,
    )

  /** Creates a document from some of the pages. */
  async function extract(ids: string | Iterable<string>) {
    core.assertCan('export')

    const wanted = toSet(ids)
    const data = await core.write({
      pageIds: pages.value.filter(({ id }) => wanted.has(id)).map(({ id }) => id),
    })

    core.log('export', { detail: 'pages:extract', pageIds: [...wanted] })

    return data
  }

  /** Creates several documents from the pages. */
  async function split(by: Parameters<typeof splitPages>[1]) {
    core.assertCan('export')

    const parts: { pages: number[]; data: Uint8Array }[] = []

    for (const indexes of splitPages(pages.value.length, by)) {
      parts.push({
        pages: indexes,
        data: await core.write({ pageIds: indexes.map((index) => pages.value[index]!.id) }),
      })
    }

    core.log('export', { detail: 'pages:split' })

    return parts
  }

  /* Watermarks, headers, footers and page numbers */

  const setDecorations = (type: string, next: PdfDecoration[], mergeKey?: string) => {
    core.assertCan('editContent')
    core.update(type, { decorations: next }, { mergeKey })
  }

  function addDecoration(input: Partial<PdfDecoration> & Pick<PdfDecoration, 'kind'>) {
    const decoration: PdfDecoration = {
      ...DECORATION_DEFAULTS[input.kind],
      ...input,
      id: createId('decoration'),
    }

    setDecorations('decoration:add', [...decorations.value, decoration])

    return decoration
  }

  const updateDecoration = (id: string, changes: Partial<PdfDecoration>) =>
    setDecorations(
      'decoration:update',
      decorations.value.map((item) => (item.id === id ? { ...item, ...changes, id } : item)),
      `decoration:${id}`,
    )

  const removeDecoration = (id: string) =>
    setDecorations(
      'decoration:remove',
      decorations.value.filter((item) => item.id !== id),
    )

  function select(ids: string | Iterable<string> | null, { toggle = false, range = false } = {}) {
    const next = ids === null ? [] : typeof ids === 'string' ? [ids] : [...ids]

    if (range && next.length === 1 && selection.value.size > 0) {
      const positions = core.pageIndexes.value
      const last = positions.get([...selection.value].at(-1)!)!
      const target = positions.get(next[0]!)!
      const between = pages.value
        .slice(Math.min(last, target), Math.max(last, target) + 1)
        .map(({ id }) => id)

      selection.value = new Set([...selection.value, ...between])
      return
    }

    if (!toggle) {
      selection.value = new Set(next)
      return
    }

    const current = new Set(selection.value)

    next.forEach((id) => (current.has(id) ? current.delete(id) : current.add(id)))
    selection.value = current
  }

  return {
    selection,
    decorations,
    select,
    move,
    rotate,
    remove,
    duplicate,
    insertBlank,
    insertFrom,
    insertImages,
    crop,
    setLabel,
    extract,
    split,
    addDecoration,
    updateDecoration,
    removeDecoration,
  }
}

export type PdfPageTools = ReturnType<typeof createPdfPages>
