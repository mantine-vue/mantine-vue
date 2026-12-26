import { computed, ref, shallowRef, watch } from 'vue'
import { applyMatrix, getBounds, getPageMatrix, invertMatrix } from '../core/geometry'
import { fromBase64, toBase64 } from '../core/utils'
import type { PdfContentEdit, PdfContentObject, PdfRecognizedPage } from '../engine/types'
import { PdfError, type PdfAttachment, type PdfMetadata, type PdfOutlineItem } from '../types'
import type { PdfCore } from './create-core'

/** Edit of the content of a page. Pages are given by their id. */
export type PdfPageEdit = PdfContentEdit extends infer TEdit
  ? TEdit extends PdfContentEdit
    ? Omit<TEdit, 'pageIndex'> & { pageId: string }
    : never
  : never

export interface PdfRecognizeOptions {
  /** Pages to read. All by default. */
  pageIds?: string[]

  /**
   * Languages of the text in the format of the engine.
   *
   * @default ['eng']
   */
  languages?: string[]

  /**
   * Whether pages that already have text are left out.
   *
   * @default true
   */
  skipPagesWithText?: boolean

  /**
   * Words the engine is less sure about, from `0` to `100`, are left out.
   *
   * @default 30
   */
  minConfidence?: number
  signal?: AbortSignal
  onProgress?: (share: number) => void
}

/** Largest canvas that all browsers can create. */
export const MAX_CANVAS_PIXELS = 16_000_000

/** Text and images of pages, bookmarks, metadata, attachments and layers. */
export function createPdfContent(core: PdfCore) {
  const { state, file, pages, contentEngine } = core
  const canEdit = computed(() => !!contentEngine && core.can('editContent'))

  function getEngine() {
    if (!contentEngine) {
      throw new PdfError(
        'missing-engine',
        'Content can only be changed with a content engine, see `createPdfiumEngine`.',
      )
    }

    return contentEngine
  }

  /** Texts, images and drawings of a page. */
  async function getObjects(pageId: string): Promise<PdfContentObject[]> {
    const { data } = await core.bake()

    return getEngine().getObjects({ data }, core.pageIndexes.value.get(pageId) ?? -1)
  }

  async function edit(edits: PdfPageEdit[]) {
    core.assertCan('editContent')

    const engine = getEngine()
    const positions = core.pageIndexes.value
    const list = edits.map(
      ({ pageId, ...item }) =>
        ({ ...item, pageIndex: positions.get(pageId) ?? -1 }) as PdfContentEdit,
    )
    const result = await core.run('editing', () =>
      core.transform('content:edit', (data) => engine.edit({ data }, list)),
    )

    core.log('change', { detail: 'content:edit', pageIds: edits.map(({ pageId }) => pageId) })

    return { replacedFonts: result.replacedFonts }
  }

  /** Adds searchable text to scanned pages. Returns the number of words that were found. */
  async function recognizeText({
    pageIds,
    languages = ['eng'],
    skipPagesWithText = true,
    minConfidence = 30,
    signal,
    onProgress,
  }: PdfRecognizeOptions = {}) {
    core.assertCan('editContent')

    const { ocr } = core

    if (!ocr) {
      throw new PdfError(
        'missing-engine',
        'Text can only be recognized with an engine, see `createTesseractOcr`.',
      )
    }

    const wanted = pageIds && new Set(pageIds)
    const list = pages.value.flatMap((page, index) =>
      page.source !== null && (!wanted || wanted.has(page.id)) ? [{ page, index }] : [],
    )

    return core.run('recognizing', async () => {
      const recognized: PdfRecognizedPage[] = []

      for (const [position, { page, index }] of list.entries()) {
        signal?.throwIfAborted()

        const { document } = core.files.get(page.source!)!

        if (skipPagesWithText && (await document.getText(page.index)).text.trim() !== '') {
          continue
        }

        const info = await document.getPageInfo(page.index)
        // The engines work best with about 300 dpi.
        const area = info.box.width * info.box.height
        const scale = Math.min(300 / 72, Math.sqrt(MAX_CANVAS_PIXELS / area))
        const canvas = globalThis.document.createElement('canvas')

        await document.render({
          pageIndex: page.index,
          canvas,
          box: info.box,
          rotation: info.rotation,
          scale,
          annotations: false,
        }).promise

        const toPage = invertMatrix(getPageMatrix(info.box, info.rotation, scale))
        const words = await ocr.recognize(canvas, {
          languages,
          signal,
          onProgress: (share) => onProgress?.((position + share) / list.length),
        })

        canvas.width = 0
        recognized.push({
          pageIndex: index,
          words: words
            .filter(({ confidence = 100, text }) => confidence >= minConfidence && text.trim())
            .map(({ text, confidence, bbox }) => ({
              text,
              confidence,
              rect: getBounds([
                applyMatrix(toPage, { x: bbox.x0, y: bbox.y0 }),
                applyMatrix(toPage, { x: bbox.x1, y: bbox.y1 }),
              ]),
            })),
        })
        onProgress?.((position + 1) / list.length)
      }

      const count = recognized.reduce((sum, { words }) => sum + words.length, 0)

      if (count > 0) {
        await core.transform('content:ocr', async (data) => ({
          data: await core.processor.addTextLayer({ data }, recognized),
        }))
        core.log('change', { detail: 'content:ocr' })
      }

      return count
    })
  }

  /* Bookmarks */

  const outlineLoaded = ref(false)
  const outline = computed<PdfOutlineItem[]>(() => {
    void core.revision.value

    return state.value.outline ?? file.value?.outline ?? []
  })

  async function loadOutline() {
    const current = file.value

    if (current && !current.outline) {
      const ids = new Map(
        pages.value.flatMap((page) =>
          page.source === current.key ? [[page.index, page.id] as const] : [],
        ),
      )

      current.outline = await current.document.getOutline((index) => ids.get(index)).catch(() => [])
      core.revision.value += 1
    }

    outlineLoaded.value = true
  }

  const setOutline = (items: PdfOutlineItem[], type = 'outline:update') => {
    core.assertCan('editContent')
    core.update(type, { outline: items })
  }

  /* Metadata */

  const metadata = computed<PdfMetadata & { version?: string; fileSize?: number }>(() => {
    void core.revision.value

    return { ...file.value?.metadata, ...state.value.metadata }
  })

  async function loadMetadata() {
    const current = file.value

    if (current && !current.metadata) {
      current.metadata = await current.document.getMetadata()
      core.revision.value += 1
    }
  }

  async function setMetadata(changes: PdfMetadata) {
    core.assertCan('metadata')
    await loadMetadata()

    const { version: _version, fileSize: _size, ...current } = metadata.value

    core.update('metadata:update', { metadata: { ...current, ...changes } })
  }

  /* Attachments */

  const fileAttachments = shallowRef<PdfAttachment[]>([])
  const attachments = computed<PdfAttachment[]>(() => {
    const changes = state.value.attachments
    const names = new Set(fileAttachments.value.map(({ name }) => name))

    return [
      ...fileAttachments.value.filter(({ name }) => changes[name] !== null),
      ...Object.values(changes).filter((item) => !!item && !names.has(item.name)),
    ] as PdfAttachment[]
  })

  async function loadAttachments() {
    fileAttachments.value = (await file.value?.document.getAttachments().catch(() => [])) ?? []
  }

  async function getAttachment(name: string): Promise<Uint8Array | null> {
    core.assertCan('export')

    const change = state.value.attachments[name]

    if (change) {
      return fromBase64(change.data)
    }

    return change === null
      ? null
      : ((await file.value?.document.getAttachmentContent(name)) ?? null)
  }

  async function addAttachment(
    source: File | { name: string; data: Uint8Array; description?: string; mimeType?: string },
  ) {
    core.assertCan('editContent')

    const data = source instanceof Blob ? new Uint8Array(await source.arrayBuffer()) : source.data

    core.update('attachment:add', {
      attachments: {
        ...state.value.attachments,
        [source.name]: {
          name: source.name,
          size: data.length,
          mimeType: source instanceof Blob ? source.type || undefined : source.mimeType,
          description: 'description' in source ? source.description : undefined,
          data: toBase64(data),
        },
      },
    })
  }

  function removeAttachment(name: string) {
    core.assertCan('editContent')

    const next = { ...state.value.attachments }

    if (fileAttachments.value.some((item) => item.name === name)) {
      next[name] = null
    } else {
      delete next[name]
    }

    core.update('attachment:remove', { attachments: next })
  }

  /* Layers */

  const layers = shallowRef<{ id: string; name: string; visible: boolean }[]>([])

  async function loadLayers() {
    layers.value = (await file.value?.document.getLayers().catch(() => [])) ?? []
  }

  async function setLayerVisible(id: string, visible: boolean) {
    await file.value?.document.setLayerVisible(id, visible)
    layers.value = layers.value.map((layer) => (layer.id === id ? { ...layer, visible } : layer))
    core.renderKey.value += 1
  }

  watch(file, () => {
    layers.value = []
    fileAttachments.value = []
    outlineLoaded.value = false
  })

  return {
    canEdit,
    getObjects,
    edit,
    recognizeText,
    outline,
    outlineLoaded,
    loadOutline,
    setOutline,
    metadata,
    loadMetadata,
    setMetadata,
    attachments,
    loadAttachments,
    getAttachment,
    addAttachment,
    removeAttachment,
    layers,
    loadLayers,
    setLayerVisible,
  }
}

export type PdfContentTools = ReturnType<typeof createPdfContent>
