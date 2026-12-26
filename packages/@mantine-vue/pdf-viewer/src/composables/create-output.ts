import { parsePageRange } from '../core/pages'
import { getSafeFileName, throwIfAborted } from '../core/utils'
import type { PdfRenderDocument, PdfWriteOptions } from '../engine/types'
import { PdfError, type PdfRect } from '../types'
import { MAX_CANVAS_PIXELS } from './create-content'
import type { PdfCore } from './create-core'

export type PdfSaveOptions = Pick<
  PdfWriteOptions,
  | 'flattenAnnotations'
  | 'flattenForms'
  | 'withoutAnnotations'
  | 'incremental'
  | 'sanitize'
  | 'optimize'
  | 'withoutProtection'
>

export interface PdfImageOptions {
  /** Pages such as `1-3, 5`. All by default. */
  range?: string

  /** @default 150 */
  dpi?: number

  /** @default 'image/png' */
  type?: 'image/png' | 'image/jpeg' | 'image/webp'

  /** Quality of JPEG and WebP from `0` to `1`. */
  quality?: number

  /** @default true */
  annotations?: boolean
  signal?: AbortSignal
  onProgress?: (share: number) => void
}

export type PdfPrintOptions = Pick<
  PdfImageOptions,
  'range' | 'dpi' | 'annotations' | 'signal' | 'onProgress'
>

/** Offers a file for download. */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = getSafeFileName(name)
  link.click()
  // The browser needs the address until the download has started.
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export const toPdfBlob = (data: Uint8Array) =>
  new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })

export function createPdfOutput(core: PdfCore) {
  /** Files with digital signatures are only extended, since anything else would break them. */
  async function getBytes(options: PdfSaveOptions = {}): Promise<Uint8Array> {
    const { signal } = core
    const inspection = await core.inspect().catch(() => null)

    throwIfAborted(signal)
    return core.write({
      ...(inspection?.signedFields.length ? { incremental: true } : undefined),
      ...options,
    })
  }

  /** Creates the file with all changes, and marks them as saved. */
  async function save(options: PdfSaveOptions = {}): Promise<Uint8Array> {
    core.assertCan('download')

    return core.run('saving', async () => {
      const state = core.state.value
      const data = await getBytes(options)

      core.saved.value = state
      core.log('save')
      core.events.emit('save', { data, name: core.name.value })

      return data
    })
  }

  async function download({ name, ...options }: PdfSaveOptions & { name?: string } = {}) {
    core.assertCan('download')

    await core.run('saving', async () => {
      const state = core.state.value

      downloadBlob(toPdfBlob(await getBytes(options)), name ?? core.name.value)
      core.saved.value = state
      core.log('download')
    })
  }

  /** Opens a copy with all changes drawn into the pages, which is what others will see. */
  async function openFlattened(annotations: boolean): Promise<PdfRenderDocument> {
    const data = await core.write({
      withoutProtection: true,
      flattenForms: true,
      ...(annotations ? { flattenAnnotations: true } : { withoutAnnotations: true }),
    })

    const document = await core.engine.open({ data })
    const [shown, layers] = await Promise.all([
      core.file.value?.document.getLayers().catch(() => []) ?? [],
      document.getLayers().catch(() => []),
    ])

    // Layers that the user turned on or off. Their ids may be different in the new file.
    for (const [index, { id, name, visible }] of layers.entries()) {
      const layer = shown[index]

      if (layer?.name === name && layer.visible !== visible) {
        await document.setLayerVisible(id, layer.visible)
      }
    }

    return document
  }

  const getIndexes = (range: string | undefined, count: number) => {
    const indexes = parsePageRange(range, count)

    if (!indexes?.length) {
      throw new PdfError('invalid', `The pages "${range}" do not exist.`)
    }

    return indexes
  }

  async function renderPages<T>(
    { range, dpi = 150, annotations = true, signal, onProgress }: PdfImageOptions,
    use: (
      canvas: HTMLCanvasElement,
      page: { index: number; width: number; height: number },
    ) => Promise<T>,
  ): Promise<T[]> {
    const indexes = getIndexes(range, core.pages.value.length)
    const document = await openFlattened(annotations)

    try {
      const result: T[] = []

      for (const [position, index] of indexes.entries()) {
        throwIfAborted(signal)

        const { box, rotation } = await document.getPageInfo(index)
        const canvas = globalThis.document.createElement('canvas')
        const scale = Math.min(dpi / 72, Math.sqrt(MAX_CANVAS_PIXELS / (box.width * box.height)))

        await document.render({
          pageIndex: index,
          canvas,
          box,
          rotation,
          scale,
          background: '#ffffff',
          intent: 'print',
        }).promise
        result.push(
          await use(canvas, { index, width: canvas.width / scale, height: canvas.height / scale }),
        )
        canvas.width = 0
        onProgress?.((position + 1) / indexes.length)
      }

      return result
    } finally {
      await document.destroy()
    }
  }

  const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new PdfError('failed', 'The page could not be drawn.')),
        type,
        quality,
      ),
    )

  /** Pages as images, including all changes. */
  async function exportImages(options: PdfImageOptions = {}) {
    core.assertCan('export')

    const { type = 'image/png', quality = 0.9 } = options

    return core.run('exporting', async () => {
      const images = await renderPages(options, async (canvas, { index }) => ({
        pageIndex: index,
        width: canvas.width,
        height: canvas.height,
        blob: await toBlob(canvas, type, quality),
      }))

      core.log('export', { detail: 'images' })

      return images
    })
  }

  /** Part of a page as an image, including all changes. */
  async function captureArea(
    pageIndex: number,
    rect: PdfRect,
    { dpi = 200 }: { dpi?: number } = {},
  ) {
    core.assertCan('copy')

    const document = await openFlattened(true)

    try {
      const { rotation } = await document.getPageInfo(pageIndex)
      const canvas = globalThis.document.createElement('canvas')

      await document.render({
        pageIndex,
        canvas,
        box: rect,
        rotation,
        scale: Math.min(dpi / 72, Math.sqrt(MAX_CANVAS_PIXELS / (rect.width * rect.height))),
        background: '#ffffff',
      }).promise

      const blob = await toBlob(canvas, 'image/png')

      core.log('copy', { detail: 'area' })

      return blob
    } finally {
      await document.destroy()
    }
  }

  /** Prints pages with the dialog of the browser. */
  async function print({ dpi = 200, ...options }: PdfPrintOptions = {}) {
    core.assertCan('print')

    await core.run('printing', async () => {
      const urls: string[] = []
      const frame = globalThis.document.createElement('iframe')

      frame.setAttribute('aria-hidden', 'true')
      frame.tabIndex = -1
      frame.title = core.name.value
      frame.style.cssText = 'position:fixed;inset-inline-end:0;bottom:0;width:0;height:0;border:0'

      const cleanUp = () => {
        frame.remove()
        urls.forEach((url) => URL.revokeObjectURL(url))
      }

      try {
        const pages = await renderPages({ ...options, dpi }, async (canvas, { width, height }) => {
          const url = URL.createObjectURL(await toBlob(canvas, 'image/jpeg', 0.95))

          urls.push(url)

          return { url, width, height }
        })

        globalThis.document.body.append(frame)

        const target = frame.contentDocument!
        const style = target.createElement('style')
        const sizes = [...new Set(pages.map(({ width, height }) => `${width}x${height}`))]

        // Every size gets a named page, so that landscape pages are printed as such.
        style.textContent = `
          * { margin: 0; padding: 0; }
          img { display: block; width: 100%; height: 100%; object-fit: contain; }
          div { width: 100vw; height: 100vh; break-after: page; break-inside: avoid; overflow: hidden; }
          div:last-child { break-after: auto; }
          ${sizes
            .map((size, index) => {
              const [width, height] = size.split('x')

              return `@page size${index} { size: ${width}pt ${height}pt; margin: 0; } .size${index} { page: size${index}; width: ${width}pt; height: ${height}pt; }`
            })
            .join('\n')}
        `
        target.title = core.name.value
        target.head.append(style)
        await Promise.all(
          pages.map(({ url, width, height }) => {
            const wrapper = target.createElement('div')
            const image = target.createElement('img')

            wrapper.className = `size${sizes.indexOf(`${width}x${height}`)}`
            image.src = url
            wrapper.append(image)
            target.body.append(wrapper)

            return image.decode().catch(() => {})
          }),
        )

        const view = frame.contentWindow!

        view.addEventListener('afterprint', () => setTimeout(cleanUp, 1000), { once: true })
        core.log('print')
        view.focus()
        view.print()
      } catch (error) {
        cleanUp()
        throw error
      }
    })
  }

  return { getBytes, save, download, exportImages, captureArea, print, openFlattened }
}

export type PdfOutput = ReturnType<typeof createPdfOutput>
