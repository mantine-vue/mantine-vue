import { computed, ref, shallowRef, watch } from 'vue'
import {
  createAnnotation,
  isMovable,
  matchesFilter,
  moveAnnotation,
  updateAnnotation,
  type PdfAnnotationFilter,
} from '../core/annotations'
import { getBounds } from '../core/geometry'
import { createXfdf, parseXfdf } from '../core/io/xfdf'
import { DEFAULT_ANNOTATION_STYLE } from '../core/scene'
import { createId } from '../core/utils'
import {
  PdfError,
  type PdfAnnotation,
  type PdfAnnotationInput,
  type PdfAnnotationStyle,
  type PdfAnnotationType,
  type PdfComment,
  type PdfDocumentState,
  type PdfPage,
  type PdfPermission,
  type PdfReviewStatus,
} from '../types'
import type { PdfCore } from './create-core'

type AnnotationChanges = Partial<Omit<PdfAnnotation, 'id' | 'style'>> & {
  style?: Partial<PdfAnnotationStyle>
}

const splitId = (id: string) => {
  const separator = id.lastIndexOf('/')

  return { pageId: id.slice(0, separator), ref: id.slice(separator + 1) }
}

/** Style that new annotations of a type start with. */
const TYPE_STYLES: Partial<Record<PdfAnnotationType, Partial<PdfAnnotationStyle>>> = {
  highlight: { color: '#ffd43b' },
  underline: { color: '#2f9e44' },
  strikeout: { color: '#e03131' },
  squiggly: { color: '#e8590c' },
  ink: { color: '#1c7ed6', strokeWidth: 2 },
  note: { color: '#ffd43b' },
  text: { color: '#212529', strokeWidth: 0 },
  stamp: { color: '#2f9e44', strokeWidth: 2 },
  line: { lineEndings: ['none', 'none'] },
  redaction: { color: '#e03131', fill: '#000000' },
}

export function createPdfAnnotations(core: PdfCore) {
  const { files, state, revision, pages, user } = core

  /** Ids of the selected annotations. */
  const selection = shallowRef<ReadonlySet<string>>(new Set())

  /** Annotation whose text is being edited on the page. */
  const editingId = ref<string | null>(null)
  const filter = shallowRef<PdfAnnotationFilter>({})
  const isVisible = ref(true)
  const styles = shallowRef<Partial<Record<PdfAnnotationType, Partial<PdfAnnotationStyle>>>>({
    ...TYPE_STYLES,
  })
  const loading = new Map<string, Promise<void>>()
  let clipboard: PdfAnnotation[] = []

  /* Reading */

  /** Reads the annotations of a page from its file. */
  function load(page: PdfPage): Promise<void> {
    const file = page.source === null ? undefined : files.get(page.source)

    if (!file || file.annotations.has(page.index)) {
      return Promise.resolve()
    }

    const key = `${file.key}:${page.index}`
    const current = loading.get(key)

    if (current) {
      return current
    }

    const promise = file.document
      .getAnnotations(page.index)
      .then((found) => {
        file.annotations.set(page.index, found)
        revision.value += 1
      })
      .finally(() => loading.delete(key))

    loading.set(key, promise)

    return promise
  }

  const isAllLoaded = ref(false)

  /** Reads the annotations of the whole document, for lists and exports. */
  async function loadAll() {
    const list = [...pages.value]

    for (let index = 0; index < list.length; index += 20) {
      await Promise.all(list.slice(index, index + 20).map((page) => load(page).catch(() => {})))
    }

    if (list.length > 0) {
      await core.inspect().catch(() => null)
    }

    isAllLoaded.value = true
  }

  watch(
    () => state.value.pages.map(({ source }) => source).join(),
    () => {
      isAllLoaded.value = false
    },
    { flush: 'sync' },
  )

  /** Annotations of the file for each page, with what only the processor can read. */
  const originals = computed(() => {
    void revision.value

    return new Map(
      pages.value.map((page) => {
        const file = page.source === null ? undefined : files.get(page.source)
        const details = file?.inspection?.annotations

        return [
          page.id,
          (file?.annotations.get(page.index)?.annotations ?? []).map((item): PdfAnnotation => {
            const extra = details?.[item.id]
            const result: PdfAnnotation = {
              ...item,
              ...extra,
              id: `${page.id}/${item.id}`,
              pageId: page.id,
              style: { ...item.style, ...extra?.style },
            }

            if (extra?.replies && item.replies) {
              result.replies = item.replies.map((reply, index) => ({
                ...reply,
                ...(extra.replies![index]?.authorId
                  ? { authorId: extra.replies![index]!.authorId }
                  : undefined),
                ...(extra.replies![index]?.mentions
                  ? { mentions: extra.replies![index]!.mentions }
                  : undefined),
              }))
            } else if (extra?.replies) {
              delete result.replies
            }

            return result
          }),
        ] as const
      }),
    )
  })

  /** All known annotations by page, as they are after the changes. */
  const byPage = computed(() => {
    const changes = state.value.annotations
    const result = new Map<string, PdfAnnotation[]>()

    pages.value.forEach(({ id }) =>
      result.set(
        id,
        (originals.value.get(id) ?? []).flatMap((annotation) => {
          const change = changes[annotation.id]

          return change === null ? [] : [change ?? annotation]
        }),
      ),
    )

    const known = new Set([...originals.value.values()].flat().map(({ id }) => id))

    Object.values(changes).forEach((annotation) => {
      if (annotation && !known.has(annotation.id)) {
        result.get(annotation.pageId)?.push(annotation)
      }
    })

    return result
  })

  const all = computed(() => pages.value.flatMap(({ id }) => byPage.value.get(id)!))
  const byId = computed(() => new Map(all.value.map((annotation) => [annotation.id, annotation])))
  const filtered = computed(() =>
    all.value.filter((annotation) => matchesFilter(annotation, filter.value)),
  )
  const hasFilter = computed(() =>
    Object.values(filter.value).some((value) =>
      Array.isArray(value) ? value.length > 0 : !!value,
    ),
  )

  /** Annotations of a page that are shown. */
  const forPage = (pageId: string) => {
    const list = (byPage.value.get(pageId) ?? []).filter(({ hidden }) => !hidden)

    if (!isVisible.value) {
      return list.filter(({ type }) => type === 'link')
    }

    return hasFilter.value
      ? list.filter((item) => item.type === 'link' || matchesFilter(item, filter.value))
      : list
  }

  /**
   * Annotations of the file that the renderer must not draw, since they were changed, removed or
   * filtered.
   */
  const getHiddenRefs = (pageId: string): ReadonlySet<string> => {
    const shown = new Set(forPage(pageId))
    const changes = state.value.annotations

    return new Set(
      (originals.value.get(pageId) ?? [])
        .filter(
          (annotation) =>
            annotation.id in changes || !annotation.hasAppearance || !shown.has(annotation),
        )
        .map(({ id }) => splitId(id).ref),
    )
  }

  const get = (id: string) => byId.value.get(id)
  const selected = computed(() =>
    [...selection.value].flatMap((id) => {
      const annotation = byId.value.get(id)

      return annotation ? [annotation] : []
    }),
  )
  const authors = computed(() =>
    [...new Set(all.value.flatMap(({ author }) => (author ? [author] : [])))].sort(),
  )

  function select(ids: string | Iterable<string> | null, { toggle = false } = {}) {
    const next = ids === null ? [] : typeof ids === 'string' ? [ids] : [...ids]

    if (!toggle) {
      selection.value = new Set(next)
      return
    }

    const current = new Set(selection.value)

    next.forEach((id) => (current.has(id) ? current.delete(id) : current.add(id)))
    selection.value = current
  }

  /* Writing */

  const change = (
    type: string,
    entries: PdfDocumentState['annotations'],
    ids: string[],
    mergeKey?: string,
  ) =>
    core.update(
      type,
      { annotations: { ...state.value.annotations, ...entries } },
      { mergeKey, activity: { annotationIds: ids } },
    )

  const getPermission = ({ type }: Pick<PdfAnnotation, 'type'>): PdfPermission =>
    type === 'note'
      ? 'comment'
      : type === 'redaction'
        ? 'redact'
        : type === 'signature'
          ? 'sign'
          : 'annotate'

  function add(input: PdfAnnotationInput | PdfAnnotationInput[]): PdfAnnotation[] {
    const list = (Array.isArray(input) ? input : [input]).map((item) => {
      core.assertCan(getPermission(item))

      return createAnnotation(
        { author: user.value?.name, authorId: user.value?.id, ...item },
        { ...DEFAULT_ANNOTATION_STYLE, ...styles.value[item.type] },
      )
    })

    change(
      'annotation:add',
      Object.fromEntries(list.map((item) => [item.id, item])),
      list.map(({ id }) => id),
    )

    return list
  }

  function update(
    ids: string | Iterable<string>,
    changes: AnnotationChanges | ((annotation: PdfAnnotation) => PdfAnnotation),
    { mergeKey, type = 'annotation:update' }: { mergeKey?: string; type?: string } = {},
  ) {
    const entries: Record<string, PdfAnnotation> = {}

    for (const id of typeof ids === 'string' ? [ids] : ids) {
      const annotation = get(id)

      if (!annotation) {
        continue
      }

      core.assertCan('annotation:edit', annotation)
      entries[id] =
        typeof changes === 'function' ? changes(annotation) : updateAnnotation(annotation, changes)
    }

    change(type, entries, Object.keys(entries), mergeKey)
  }

  function remove(ids: string | Iterable<string>) {
    const entries: PdfDocumentState['annotations'] = { ...state.value.annotations }
    const removed: string[] = []

    for (const id of typeof ids === 'string' ? [ids] : [...ids]) {
      const annotation = get(id)

      if (!annotation || annotation.locked) {
        continue
      }

      core.assertCan('annotation:delete', annotation)
      removed.push(id)

      if (annotation.origin) {
        entries[id] = null
      } else {
        delete entries[id]
      }
    }

    if (removed.length === 0) {
      return
    }

    core.update(
      'annotation:remove',
      { annotations: entries },
      { activity: { annotationIds: removed } },
    )
    selection.value = new Set([...selection.value].filter((id) => !removed.includes(id)))
  }

  function move(ids: Iterable<string>, dx: number, dy: number, mergeKey?: string) {
    update(
      [...ids].filter((id) => {
        const annotation = get(id)

        return !!annotation && isMovable(annotation)
      }),
      (annotation) => moveAnnotation(annotation, dx, dy),
      { mergeKey, type: 'annotation:move' },
    )
  }

  const copyOf = (
    annotation: PdfAnnotation,
    pageId: string,
    offset: number,
  ): PdfAnnotationInput => {
    const {
      id: _id,
      origin: _origin,
      replies: _replies,
      status: _status,
      createdAt: _created,
      modifiedAt: _modified,
      author: _author,
      authorId: _authorId,
      hasAppearance: _look,
      ...rest
    } = moveAnnotation(annotation, offset, -offset)

    return { ...rest, pageId, locked: undefined }
  }

  /** Whether everything about an annotation is known, so that it can be drawn elsewhere. */
  const isCopyable = ({ type, image, hasAppearance, origin }: PdfAnnotation) =>
    type !== 'other' &&
    type !== 'attachment' &&
    (!['stamp', 'image', 'signature'].includes(type) || !origin || !hasAppearance || !!image)

  function copy() {
    clipboard = selected.value.filter(isCopyable)

    return clipboard.length
  }

  function paste(pageId: string) {
    if (clipboard.length === 0) {
      return
    }

    const added = add(clipboard.map((annotation) => copyOf(annotation, pageId, 12)))

    // The next copy is placed next to this one.
    clipboard = added
    select(added.map(({ id }) => id))
  }

  function duplicate(ids: Iterable<string> = selection.value) {
    const list = [...ids].flatMap((id) => {
      const annotation = get(id)

      return annotation && isCopyable(annotation) ? [copyOf(annotation, annotation.pageId, 12)] : []
    })

    if (list.length > 0) {
      select(add(list).map(({ id }) => id))
    }
  }

  /** Changes how new annotations of a type look. */
  function setStyle(type: PdfAnnotationType, style: Partial<PdfAnnotationStyle>) {
    styles.value = { ...styles.value, [type]: { ...styles.value[type], ...style } }
  }

  /* Comments */

  function reply(id: string, text: string, mentions: string[] = []): PdfComment | undefined {
    const annotation = get(id)

    if (!annotation || text.trim() === '') {
      return undefined
    }

    core.assertCan('comment', annotation)

    const comment: PdfComment = {
      id: createId('comment'),
      text: text.trim(),
      author: user.value?.name ?? '',
      ...(user.value?.id ? { authorId: user.value.id } : undefined),
      createdAt: new Date().toISOString(),
      ...(mentions.length > 0 ? { mentions } : undefined),
    }

    change(
      'comment:add',
      { [id]: { ...annotation, replies: [...(annotation.replies ?? []), comment] } },
      [id],
    )

    return comment
  }

  function updateReply(id: string, replyId: string, text: string | null) {
    const annotation = get(id)
    const current = annotation?.replies?.find((item) => item.id === replyId)

    if (!annotation || !current) {
      return
    }

    core.assertCan(text === null ? 'annotation:delete' : 'annotation:edit', {
      ...annotation,
      authorId: current.authorId,
    })
    change(
      text === null ? 'comment:remove' : 'comment:update',
      {
        [id]: {
          ...annotation,
          replies: annotation.replies!.flatMap((item) =>
            item.id !== replyId ? [item] : text === null ? [] : [{ ...item, text }],
          ),
        },
      },
      [id],
    )
  }

  function setStatus(id: string, status: PdfReviewStatus) {
    const annotation = get(id)

    if (annotation) {
      core.assertCan('comment', annotation)
      change('comment:status', { [id]: { ...annotation, status } }, [id])
    }
  }

  /* Exchange */

  const exportable = () => all.value.filter(({ type }) => !['other', 'attachment'].includes(type))

  async function exportAs(format: 'json' | 'xfdf'): Promise<string> {
    core.assertCan('export')
    await loadAll()
    core.log('export', { detail: `annotations:${format}` })

    if (format === 'json') {
      return JSON.stringify({
        version: 1,
        annotations: exportable().map((annotation) => ({
          ...annotation,
          page: core.pageIndexes.value.get(annotation.pageId),
        })),
      })
    }

    return createXfdf({
      annotations: exportable(),
      pages: pages.value,
      fileName: core.name.value,
    } as Parameters<typeof createXfdf>[0])
  }

  /** Adds annotations of a JSON or XFDF export. Returns how many were added. */
  function importFrom(source: string): number {
    core.assertCan('annotate')

    let list: PdfAnnotationInput[]

    if (source.trimStart().startsWith('<')) {
      list = parseXfdf(source, pages.value).annotations
    } else {
      let parsed: { annotations?: (PdfAnnotation & { page?: number })[] }

      try {
        parsed = JSON.parse(source)
      } catch (error) {
        throw new PdfError('invalid', 'The file does not contain annotations.', { cause: error })
      }

      if (!Array.isArray(parsed.annotations)) {
        throw new PdfError('invalid', 'The file does not contain annotations.')
      }

      list = parsed.annotations.flatMap(({ page, ...item }) => {
        const pageId = pages.value[page ?? -1]?.id
        const { id: _id, origin: _origin, hasAppearance: _look, ...rest } = item

        return pageId && item.rect && typeof item.type === 'string' ? [{ ...rest, pageId }] : []
      })
    }

    const added = list.map((item) =>
      createAnnotation({ ...item, id: undefined, origin: undefined } as PdfAnnotationInput),
    )
    const withIds = added.map((item) => (item.id ? item : { ...item, id: createId('annotation') }))

    if (withIds.length > 0) {
      change(
        'annotation:import',
        Object.fromEntries(withIds.map((item) => [item.id, item])),
        withIds.map(({ id }) => id),
      )
    }

    return withIds.length
  }

  /** Aligns or distributes the selected annotations of one page. */
  function align(edge: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') {
    const list = selected.value.filter(isMovable)

    if (list.length < 2 || new Set(list.map(({ pageId }) => pageId)).size > 1) {
      return
    }

    const bounds = getBounds(
      list.flatMap(({ rect }) => [
        { x: rect.x, y: rect.y },
        { x: rect.x + rect.width, y: rect.y + rect.height },
      ]),
    )

    update(
      list.map(({ id }) => id),
      (annotation) => {
        const { rect } = annotation
        const x = {
          left: bounds.x,
          center: bounds.x + (bounds.width - rect.width) / 2,
          right: bounds.x + bounds.width - rect.width,
        }
        const y = {
          top: bounds.y + bounds.height - rect.height,
          middle: bounds.y + (bounds.height - rect.height) / 2,
          bottom: bounds.y,
        }

        return moveAnnotation(
          annotation,
          edge in x ? x[edge as 'left'] - rect.x : 0,
          edge in y ? y[edge as 'top'] - rect.y : 0,
        )
      },
      { type: 'annotation:align' },
    )
  }

  watch(
    () => core.status.value,
    () => {
      selection.value = new Set()
      editingId.value = null
      filter.value = {}
    },
  )
  // Undo and other users may remove what is selected.
  watch(byId, (current) => {
    if ([...selection.value].some((id) => !current.has(id))) {
      selection.value = new Set([...selection.value].filter((id) => current.has(id)))
    }
  })

  return {
    all,
    filtered,
    filter,
    hasFilter,
    authors,
    isVisible,
    selection,
    selected,
    editingId,
    styles,
    isAllLoaded,
    get,
    forPage,
    getHiddenRefs,
    load,
    loadAll,
    select,
    add,
    update,
    remove,
    move,
    copy,
    paste,
    duplicate,
    align,
    setStyle,
    reply,
    updateReply,
    setStatus,
    exportAs,
    importFrom,
  }
}

export type PdfAnnotations = ReturnType<typeof createPdfAnnotations>
