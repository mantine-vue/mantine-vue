import {
  applyMatrix,
  containsRect,
  inflate,
  intersects,
  multiply,
  transformRect,
  IDENTITY,
  type PdfMatrix,
} from '../core/geometry'
import { PdfError, type PdfPoint, type PdfRect } from '../types'
import type {
  PdfContentEdit,
  PdfContentEngine,
  PdfContentObject,
  PdfProcessorSource,
  PdfRedactOptions,
} from './types'

/** The part of `@embedpdf/pdfium` that is needed. */
export interface PdfiumModule {
  init: (options: { wasmBinary: ArrayBuffer }) => Promise<unknown>
}

export interface PdfiumEngineOptions {
  /** Loads the library: `() => import('@embedpdf/pdfium')`. */
  module: () => Promise<PdfiumModule>

  /** URL or content of `pdfium.wasm`, which is part of the package. */
  wasm: string | URL | ArrayBuffer | (() => Promise<ArrayBuffer>)

  /** TrueType font for text that neither the document nor the built-in fonts can show. */
  font?: () => Promise<Uint8Array>
}

const TYPES = { 1: 'text', 2: 'path', 3: 'image', 4: 'shading', 5: 'form' } as const
const STANDARD_FONTS = { sans: 'Helvetica', serif: 'Times-Roman', mono: 'Courier' } as const

const toBytes = (hex: string) =>
  [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) || 0) as [
    number,
    number,
    number,
  ]

/** Standard font that resembles the one of the document. */
function getSimilarFont(name: string) {
  const isBold = /bold|black|heavy|semibold/i.test(name)
  const isItalic = /italic|oblique/i.test(name)

  if (/cour|mono|consol/i.test(name)) {
    return `Courier${isBold || isItalic ? '-' : ''}${isBold ? 'Bold' : ''}${isItalic ? 'Oblique' : ''}`
  }

  if (/times|serif|roman|garamond|georgia|cambria|minion/i.test(name) && !/sans/i.test(name)) {
    return isBold
      ? `Times-Bold${isItalic ? 'Italic' : ''}`
      : isItalic
        ? 'Times-Italic'
        : 'Times-Roman'
  }

  return `Helvetica${isBold || isItalic ? '-' : ''}${isBold ? 'Bold' : ''}${isItalic ? 'Oblique' : ''}`
}

/** Hidden texts next to the visible one, for screen readers and for copying. */
const DESCRIPTIONS = ['ActualText', 'Alt', 'E']

/**
 * Edits and redacts the content of pages with PDFium. Redacted text, pixels and drawings are
 * removed from the file and not just covered.
 */
export function createPdfiumEngine(options: PdfiumEngineOptions): PdfContentEngine {
  let library: Promise<any> | null = null

  const load = () =>
    (library ??= (async () => {
      try {
        const { module, wasm } = options
        const [{ init }, wasmBinary] = await Promise.all([
          module(),
          wasm instanceof ArrayBuffer
            ? wasm
            : typeof wasm === 'function'
              ? wasm()
              : fetch(wasm).then((response) => {
                  if (!response.ok) {
                    throw new Error(`${response.status} ${response.statusText}`)
                  }

                  return response.arrayBuffer()
                }),
        ])
        const instance: any = await init({ wasmBinary })

        instance.PDFiumExt_Init()

        return instance
      } catch (error) {
        library = null
        throw new PdfError('missing-engine', 'The engine for page content could not be loaded.', {
          cause: error,
        })
      }
    })())

  /** Opens a file for the duration of a task and frees its memory afterwards. */
  async function withDocument<T>(
    { data, password }: PdfProcessorSource,
    task: (tools: ReturnType<typeof createTools>) => T | Promise<T>,
  ): Promise<T> {
    const m = await load()
    const pointer = m.pdfium.wasmExports.malloc(data.length)

    m.pdfium.HEAPU8.set(data, pointer)

    const document = m.FPDF_LoadMemDocument(pointer, data.length, password ?? '')

    if (!document) {
      const isLocked = m.FPDF_GetLastError() === 4

      m.pdfium.wasmExports.free(pointer)
      throw new PdfError(
        isLocked ? 'password-required' : 'invalid',
        isLocked ? 'The document needs a password.' : 'The document could not be read.',
      )
    }

    const tools = createTools(m, document)

    try {
      return await task(tools)
    } finally {
      tools.free()
      m.FPDF_CloseDocument(document)
      m.pdfium.wasmExports.free(pointer)
    }
  }

  function createTools(m: any, document: number) {
    const { pdfium } = m
    const pointers: number[] = []
    const alloc = (size: number) => {
      const pointer = pdfium.wasmExports.malloc(size)

      pointers.push(pointer)

      return pointer
    }
    const buffer = alloc(64)
    const floats = (count: number) =>
      Array.from({ length: count }, (_, index) => pdfium.getValue(buffer + index * 4, 'float'))
    const toUtf16 = (text: string) => {
      const pointer = alloc((text.length + 1) * 2)

      pdfium.stringToUTF16(text, pointer, (text.length + 1) * 2)

      return pointer
    }

    return {
      m,
      document,
      alloc,
      toUtf16,

      free: () => pointers.splice(0).forEach((pointer) => pdfium.wasmExports.free(pointer)),

      withPage<T>(pageIndex: number, task: (page: number) => T): T {
        const page = m.FPDF_LoadPage(document, pageIndex)

        if (!page) {
          throw new PdfError('failed', `Page ${pageIndex + 1} could not be read.`)
        }

        try {
          return task(page)
        } finally {
          m.FPDF_ClosePage(page)
        }
      },

      getBounds(object: number): PdfRect | null {
        if (!m.FPDFPageObj_GetBounds(object, buffer, buffer + 4, buffer + 8, buffer + 12)) {
          return null
        }

        const [left, bottom, right, top] = floats(4) as [number, number, number, number]

        return { x: left, y: bottom, width: right - left, height: top - bottom }
      },

      getMatrix(object: number): PdfMatrix {
        return m.FPDFPageObj_GetMatrix(object, buffer) ? (floats(6) as PdfMatrix) : IDENTITY
      },

      setMatrix(object: number, matrix: PdfMatrix) {
        matrix.forEach((value, index) => pdfium.setValue(buffer + index * 4, value, 'float'))
        m.FPDFPageObj_SetMatrix(object, buffer)
      },

      getColor(object: number): string | undefined {
        if (!m.FPDFPageObj_GetFillColor(object, buffer, buffer + 4, buffer + 8, buffer + 12)) {
          return undefined
        }

        return `#${[0, 4, 8]
          .map((offset) =>
            pdfium
              .getValue(buffer + offset, 'i32')
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')}`
      },

      getText(object: number, textPage: number): string {
        const size = m.FPDFTextObj_GetText(object, textPage, 0, 0)

        if (size <= 2) {
          return ''
        }

        const pointer = pdfium.wasmExports.malloc(size)

        m.FPDFTextObj_GetText(object, textPage, pointer, size)

        const text = pdfium.UTF16ToString(pointer)

        pdfium.wasmExports.free(pointer)

        return text
      },

      getFontSize(object: number): number {
        return m.FPDFTextObj_GetFontSize(object, buffer) ? pdfium.getValue(buffer, 'float') : 0
      },

      getFontName(object: number): string {
        const font = m.FPDFTextObj_GetFont(object)
        const size = font ? m.FPDFFont_GetBaseFontName(font, 0, 0) : 0

        if (!size) {
          return ''
        }

        const pointer = pdfium.wasmExports.malloc(size)

        m.FPDFFont_GetBaseFontName(font, pointer, size)

        const name = pdfium.UTF8ToString(pointer)

        pdfium.wasmExports.free(pointer)

        return name.replace(/^[A-Z]{6}\+/, '')
      },

      getPageBox(page: number): PdfRect {
        m.FPDF_GetPageBoundingBox(page, buffer)

        const [left, top, right, bottom] = floats(4) as [number, number, number, number]

        return {
          x: Math.min(left, right),
          y: Math.min(top, bottom),
          width: Math.abs(right - left),
          height: Math.abs(top - bottom),
        }
      },

      writeRect({ x, y, width, height }: PdfRect) {
        // Left, top, right and bottom.
        ;[x, y + height, x + width, y].forEach((value, index) =>
          pdfium.setValue(buffer + index * 4, value, 'float'),
        )

        return buffer
      },

      save(): Uint8Array {
        const writer = m.PDFiumExt_OpenFileWriter()

        try {
          if (!m.PDFiumExt_SaveAsCopy(document, writer)) {
            throw new PdfError('failed', 'The document could not be saved.')
          }

          const size = m.PDFiumExt_GetFileWriterSize(writer)
          const pointer = pdfium.wasmExports.malloc(size)

          m.PDFiumExt_GetFileWriterData(writer, pointer, size)

          const result = pdfium.HEAPU8.slice(pointer, pointer + size)

          pdfium.wasmExports.free(pointer)

          return result
        } finally {
          m.PDFiumExt_CloseFileWriter(writer)
        }
      },
    }
  }

  type Tools = ReturnType<typeof createTools>

  const getObjects = ({ m }: Tools, page: number): number[] =>
    Array.from({ length: m.FPDFPage_CountObjects(page) }, (_, index) =>
      m.FPDFPage_GetObject(page, index),
    )

  let customFont: Promise<Uint8Array> | null = null

  const loadCustomFont = async ({ m, document, alloc }: Tools) => {
    if (!options.font) {
      return 0
    }

    const data = await (customFont ??= options.font())
    const pointer = alloc(data.length)

    m.pdfium.HEAPU8.set(data, pointer)

    // 2 is TrueType. The last argument allows every character of Unicode.
    return m.FPDFText_LoadFont(document, pointer, data.length, 2, true)
  }

  /** Text of an object after it was changed, to notice characters that a font lacks. */
  const readBack = (tools: Tools, page: number, object: number) => {
    const textPage = tools.m.FPDFText_LoadPage(page)
    const text = tools.getText(object, textPage)

    tools.m.FPDFText_ClosePage(textPage)

    return text
  }

  const normalize = (text: string) => text.replace(/\s+/g, '').normalize('NFKC')

  return {
    getObjects: (source, pageIndex) =>
      withDocument(source, (tools) =>
        tools.withPage(pageIndex, (page) => {
          const { m } = tools
          const textPage = m.FPDFText_LoadPage(page)
          const result = getObjects(tools, page).flatMap((object, index): PdfContentObject[] => {
            const type = TYPES[m.FPDFPageObj_GetType(object) as keyof typeof TYPES]
            const rect = tools.getBounds(object)

            if (!type || !rect) {
              return []
            }

            if (type !== 'text') {
              return [{ index, type, rect }]
            }

            const [, , c, d] = tools.getMatrix(object)

            return [
              {
                index,
                type,
                rect,
                text: tools.getText(object, textPage),
                fontSize: +(tools.getFontSize(object) * Math.hypot(c, d)).toFixed(2),
                fontName: tools.getFontName(object),
                color: tools.getColor(object),
              },
            ]
          })

          m.FPDFText_ClosePage(textPage)

          return result
        }),
      ),

    edit: (source, edits) =>
      withDocument(source, async (tools) => {
        const { m, document } = tools
        const pages = new Map<number, PdfContentEdit[]>()

        edits.forEach((edit) =>
          pages.set(edit.pageIndex, [...(pages.get(edit.pageIndex) ?? []), edit]),
        )

        const font = await loadCustomFont(tools)
        let replacedFonts = 0

        for (const [pageIndex, items] of pages) {
          tools.withPage(pageIndex, (page) => {
            // Read before anything changes the positions in the list.
            const objects = getObjects(tools, page)
            const setColor = (object: number, color: string) =>
              m.FPDFPageObj_SetFillColor(object, ...toBytes(color), 255)
            const createText = (fontName: string, size: number, text: string) => {
              const standard = m.FPDFPageObj_NewTextObj(document, fontName, size)

              m.FPDFText_SetText(standard, tools.toUtf16(text))
              m.FPDFPage_InsertObject(page, standard)

              if (normalize(readBack(tools, page, standard)) === normalize(text)) {
                return standard
              }

              m.FPDFPage_RemoveObject(page, standard)
              m.FPDFPageObj_Destroy(standard)

              if (!font) {
                throw new PdfError(
                  'unsupported',
                  'The text has characters that no available font contains.',
                )
              }

              const custom = m.FPDFPageObj_CreateTextObj(document, font, size)

              m.FPDFText_SetText(custom, tools.toUtf16(text))
              m.FPDFPage_InsertObject(page, custom)

              return custom
            }

            for (const edit of items) {
              if (edit.type === 'addText') {
                const object = createText(
                  STANDARD_FONTS[edit.fontFamily ?? 'sans'],
                  edit.fontSize,
                  edit.text,
                )

                setColor(object, edit.color)
                m.FPDFPageObj_Transform(object, 1, 0, 0, 1, edit.at.x, edit.at.y)
                continue
              }

              const object = objects[edit.index]

              if (!object) {
                throw new PdfError('failed', 'The content of the page is different from before.')
              }

              if (edit.type === 'move') {
                m.FPDFPageObj_Transform(object, 1, 0, 0, 1, edit.dx, edit.dy)
                m.FPDFPageObj_TransformClipPath(object, 1, 0, 0, 1, edit.dx, edit.dy)
              } else if (edit.type === 'resize') {
                const from = tools.getBounds(object)!
                const a = from.width === 0 ? 1 : edit.rect.width / from.width
                const d = from.height === 0 ? 1 : edit.rect.height / from.height
                const matrix = [a, 0, 0, d, edit.rect.x - from.x * a, edit.rect.y - from.y * d]

                m.FPDFPageObj_Transform(object, ...matrix)
                m.FPDFPageObj_TransformClipPath(object, ...matrix)
              } else if (edit.type === 'remove') {
                m.FPDFPage_RemoveObject(page, object)
                m.FPDFPageObj_Destroy(object)
              } else {
                let target = object

                m.FPDFText_SetText(object, tools.toUtf16(edit.text))

                if (normalize(readBack(tools, page, object)) !== normalize(edit.text)) {
                  const matrix = tools.getMatrix(object)
                  const color = tools.getColor(object)

                  target = createText(
                    getSimilarFont(tools.getFontName(object)),
                    tools.getFontSize(object),
                    edit.text,
                  )
                  tools.setMatrix(target, matrix)
                  setColor(target, color ?? '#000000')
                  m.FPDFPage_RemoveObject(page, object)
                  m.FPDFPageObj_Destroy(object)
                  replacedFonts += 1
                }

                if (edit.color) {
                  setColor(target, edit.color)
                }

                if (edit.fontSize) {
                  const [a, b, c, d, e, f] = tools.getMatrix(target)
                  const scale = edit.fontSize / (tools.getFontSize(target) * Math.hypot(c, d) || 1)

                  tools.setMatrix(target, [a * scale, b * scale, c * scale, d * scale, e, f])
                }
              }
            }

            if (!m.FPDFPage_GenerateContent(page)) {
              throw new PdfError('failed', 'The content of the page could not be written.')
            }
          })
        }

        return { data: tools.save(), replacedFonts }
      }),

    async redact(source, redaction) {
      const { data, rasterizedPages } = await withDocument(source, (tools) =>
        redactPages(tools, redaction),
      )
      const { cleanRedactedPages } = await import('./libpdf/clean')

      return { data: await cleanRedactedPages(data, redaction.areas), rasterizedPages }
    },

    getTextRects: (source, pageIndex, { source: pattern, flags }) =>
      withDocument(source, (tools) =>
        tools.withPage(pageIndex, (page) => {
          const { m, alloc } = tools
          const textPage = m.FPDFText_LoadPage(page)
          const count = m.FPDFText_CountChars(textPage)
          const characters: string[] = []
          const indexes: number[] = []

          for (let index = 0; index < count; index += 1) {
            const character = String.fromCodePoint(m.FPDFText_GetUnicode(textPage, index) || 0xfffd)

            characters.push(character)

            for (let part = 0; part < character.length; part += 1) {
              indexes.push(index)
            }
          }

          const box = alloc(32)
          const result = [
            ...characters
              .join('')
              .replace(/\r\n/g, ' \n')
              .matchAll(new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`)),
          ].flatMap((match) => {
            if (match[0] === '') {
              return []
            }

            const start = indexes[match.index]!
            const end = indexes[match.index + match[0].length - 1]!
            const total = m.FPDFText_CountRects(textPage, start, end - start + 1)
            const rects = Array.from({ length: total }, (_, index): PdfRect => {
              m.FPDFText_GetRect(textPage, index, box, box + 8, box + 16, box + 24)

              const [left, top, right, bottom] = [0, 8, 16, 24].map((offset) =>
                m.pdfium.getValue(box + offset, 'double'),
              ) as [number, number, number, number]

              return { x: left, y: bottom, width: right - left, height: top - bottom }
            })

            return [{ text: match[0], rects }]
          })

          m.FPDFText_ClosePage(textPage)

          return result
        }),
      ),

    destroy() {
      library = null
      customFont = null
    },
  }

  /* Redaction */

  function redactPages(tools: Tools, { areas, rasterize = 'auto', dpi = 200 }: PdfRedactOptions) {
    const { m } = tools
    const rasterizedPages: number[] = []

    for (const { pageIndex, rects, color = '#000000', overlayText } of areas) {
      if (rects.length === 0) {
        continue
      }

      tools.withPage(pageIndex, (page) => {
        let isRasterized = rasterize === 'always'

        // Drawings first. PDFium removes text and pixels, and leaves lines and shapes.
        for (const object of getObjects(tools, page)) {
          const effect = getEffect(tools, object, IDENTITY, rects)

          if (effect === 'remove' || (effect === 'rasterize' && rasterize === 'never')) {
            m.FPDFPage_RemoveObject(page, object)
            m.FPDFPageObj_Destroy(object)
          } else if (effect === 'rasterize') {
            isRasterized = true
          }
        }

        rects.forEach((rect) => m.EPDFText_RedactInRect(page, tools.writeRect(rect), true, false))

        // Descriptions of the remaining text may contain what was removed.
        getObjects(tools, page).forEach((object) => removeDescriptions(tools, object))

        if (!isRasterized && hasTextIn(tools, page, rects)) {
          isRasterized = true
        }

        if (isRasterized) {
          rasterizePage(tools, page, rects, dpi)
          rasterizedPages.push(pageIndex)
        }

        rects.forEach((rect) => {
          const cover = m.FPDFPageObj_CreateNewRect(rect.x, rect.y, rect.width, rect.height)

          m.FPDFPageObj_SetFillColor(cover, ...toBytes(color), 255)
          m.FPDFPath_SetDrawMode(cover, 1, false)
          m.FPDFPage_InsertObject(page, cover)

          if (overlayText) {
            drawOverlayText(tools, page, rect, overlayText, color)
          }
        })

        if (!m.FPDFPage_GenerateContent(page)) {
          throw new PdfError('failed', 'The redacted page could not be written.')
        }
      })
    }

    return { data: tools.save(), rasterizedPages }
  }

  /** What has to happen to a drawing, so that an area tells nothing about it. */
  function getEffect(
    tools: Tools,
    object: number,
    parent: PdfMatrix,
    areas: PdfRect[],
    depth = 0,
  ): 'keep' | 'remove' | 'rasterize' {
    const { m } = tools
    const type = TYPES[m.FPDFPageObj_GetType(object) as keyof typeof TYPES]
    const own = tools.getBounds(object)

    // Text and images are handled by PDFium.
    if (type === 'text' || type === 'image') {
      return 'keep'
    }

    if (!own) {
      return 'rasterize'
    }

    const bounds = transformRect(parent, own)
    const touched = areas.filter((area) => intersects(area, inflate(bounds, 0.01)))

    if (touched.length === 0) {
      return 'keep'
    }

    if (type === 'form') {
      const matrix = multiply(parent, tools.getMatrix(object))
      const count = m.FPDFFormObj_CountObjects(object)

      if (depth > 8) {
        return 'rasterize'
      }

      for (let index = 0; index < count; index += 1) {
        const child = m.FPDFFormObj_GetObject(object, index)

        // Drawings inside of a form cannot be removed, since it may be used on other pages.
        if (
          getEffect(tools, child, matrix, areas, depth + 1) !== 'keep' ||
          hasDescriptions(tools, child)
        ) {
          return 'rasterize'
        }
      }

      return 'keep'
    }

    if (type === 'path') {
      if (touched.every((area) => isUniform(tools, object, parent, area))) {
        return 'keep'
      }

      return depth === 0 && areas.some((area) => containsRect(area, bounds))
        ? 'remove'
        : 'rasterize'
    }

    return touched.every((area) => containsRect(bounds, area)) ? 'keep' : 'rasterize'
  }

  /**
   * Whether the part of a path inside of an area follows from the part outside: backgrounds and
   * frames around the area, and lines that cross it.
   */
  function isUniform(tools: Tools, object: number, parent: PdfMatrix, area: PdfRect) {
    const { m, alloc } = tools
    const count = m.FPDFPath_CountSegments(object)
    const matrix = multiply(parent, tools.getMatrix(object))
    const position = alloc(8)
    const margin = inflate(area, 0.5)
    const isInside = ({ x, y }: PdfPoint) =>
      x > margin.x && x < margin.x + margin.width && y > margin.y && y < margin.y + margin.height
    let start: PdfPoint | null = null
    let last: PdfPoint | null = null

    const isHarmless = (a: PdfPoint, b: PdfPoint) => {
      if (isInside(a) || isInside(b)) {
        return false
      }

      const isStraight = Math.abs(a.x - b.x) < 0.1 || Math.abs(a.y - b.y) < 0.1
      const box = {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        width: Math.abs(a.x - b.x),
        height: Math.abs(a.y - b.y),
      }

      return isStraight || !intersects(margin, box)
    }

    for (let index = 0; index < count; index += 1) {
      const segment = m.FPDFPath_GetPathSegment(object, index)

      m.FPDFPathSegment_GetPoint(segment, position, position + 4)

      const point = applyMatrix(matrix, {
        x: m.pdfium.getValue(position, 'float'),
        y: m.pdfium.getValue(position + 4, 'float'),
      })
      // 0 is a line, 1 a curve and 2 the start of a new part.
      const kind = m.FPDFPathSegment_GetType(segment)

      if (kind === 2) {
        start = point

        if (isInside(point)) {
          return false
        }
      } else if (last && !isHarmless(last, point)) {
        return false
      }

      if (m.FPDFPathSegment_GetClose(segment) && start && !isHarmless(point, start)) {
        return false
      }

      last = point
    }

    return true
  }

  function eachDescription(
    { m, alloc }: Tools,
    object: number,
    task: (mark: number, key: number) => void,
  ) {
    const count = m.FPDFPageObj_CountMarks(object)

    if (count <= 0) {
      return
    }

    const key = alloc(256)
    const length = alloc(4)

    for (let index = 0; index < count; index += 1) {
      const mark = m.FPDFPageObj_GetMark(object, index)

      for (let param = m.FPDFPageObjMark_CountParams(mark) - 1; param >= 0; param -= 1) {
        if (
          m.FPDFPageObjMark_GetParamKey(mark, param, key, 256, length) &&
          DESCRIPTIONS.includes(m.pdfium.UTF16ToString(key))
        ) {
          task(mark, key)
        }
      }
    }
  }

  function hasDescriptions(tools: Tools, object: number) {
    let result = false

    eachDescription(tools, object, () => {
      result = true
    })

    return result
  }

  function removeDescriptions(tools: Tools, object: number) {
    eachDescription(tools, object, (mark, key) =>
      tools.m.FPDFPageObjMark_RemoveParam(object, mark, tools.m.pdfium.UTF16ToString(key)),
    )
  }

  /** Looks for characters whose middle is inside of an area. */
  function hasTextIn({ m, alloc }: Tools, page: number, areas: PdfRect[]) {
    const textPage = m.FPDFText_LoadPage(page)
    const box = alloc(32)
    const count = m.FPDFText_CountChars(textPage)
    let found = false

    for (let index = 0; index < count && !found; index += 1) {
      if (
        m.FPDFText_IsGenerated(textPage, index) !== 1 &&
        m.FPDFText_GetUnicode(textPage, index) > 32 &&
        m.FPDFText_GetCharBox(textPage, index, box, box + 8, box + 16, box + 24)
      ) {
        const [left, right, bottom, top] = [0, 8, 16, 24].map((offset) =>
          m.pdfium.getValue(box + offset, 'double'),
        ) as [number, number, number, number]
        const x = (left + right) / 2
        const y = (bottom + top) / 2

        found = areas.some(
          (area) => x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height,
        )
      }
    }

    m.FPDFText_ClosePage(textPage)

    return found
  }

  /** Replaces everything on a page with a picture of it. */
  function rasterizePage(tools: Tools, page: number, areas: PdfRect[], dpi: number) {
    const { m, document, alloc } = tools
    const rotation = m.FPDFPage_GetRotation(page)

    m.FPDFPage_SetRotation(page, 0)

    const box = tools.getPageBox(page)
    const scale = Math.min(dpi / 72, 8000 / Math.max(box.width, box.height))
    const width = Math.max(1, Math.round(box.width * scale))
    const height = Math.max(1, Math.round(box.height * scale))
    const bitmap = m.FPDFBitmap_Create(width, height, 0)

    m.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xffffffff)
    m.FPDF_RenderPageBitmap(bitmap, page, 0, 0, width, height, 0, 0)

    // Covered in the pixels as well, with a margin for rounding.
    areas.forEach((area) =>
      m.FPDFBitmap_FillRect(
        bitmap,
        Math.floor((area.x - box.x) * scale) - 1,
        Math.floor((box.y + box.height - area.y - area.height) * scale) - 1,
        Math.ceil(area.width * scale) + 2,
        Math.ceil(area.height * scale) + 2,
        0xff000000,
      ),
    )

    getObjects(tools, page).forEach((object) => {
      m.FPDFPage_RemoveObject(page, object)
      m.FPDFPageObj_Destroy(object)
    })

    const image = m.FPDFPageObj_NewImageObj(document)
    const pages = alloc(4)

    m.pdfium.setValue(pages, page, 'i32')
    m.FPDFImageObj_SetBitmap(pages, 1, image, bitmap)
    m.FPDFImageObj_SetMatrix(image, box.width, 0, 0, box.height, box.x, box.y)
    m.FPDFPage_InsertObject(page, image)
    m.FPDFBitmap_Destroy(bitmap)
    m.FPDFPage_SetRotation(page, rotation)
  }

  function drawOverlayText(
    tools: Tools,
    page: number,
    rect: PdfRect,
    text: string,
    background: string,
  ) {
    const { m, document } = tools
    const size = Math.max(4, Math.min(12, rect.height * 0.7))
    const object = m.FPDFPageObj_NewTextObj(document, 'Helvetica-Bold', size)

    m.FPDFText_SetText(object, tools.toUtf16(text))

    const bounds = tools.getBounds(object)
    const [red, green, blue] = toBytes(background)
    const isDark = red * 0.299 + green * 0.587 + blue * 0.114 < 140

    if (!bounds || bounds.width === 0) {
      m.FPDFPageObj_Destroy(object)
      return
    }

    const scale = Math.min(1, (rect.width - 4) / bounds.width)

    if (scale <= 0.2) {
      m.FPDFPageObj_Destroy(object)
      return
    }

    m.FPDFPageObj_SetFillColor(object, ...((isDark ? [255, 255, 255] : [0, 0, 0]) as number[]), 255)
    m.FPDFPageObj_Transform(
      object,
      scale,
      0,
      0,
      scale,
      rect.x + (rect.width - bounds.width * scale) / 2 - bounds.x * scale,
      rect.y + (rect.height - bounds.height * scale) / 2 - bounds.y * scale,
    )
    m.FPDFPage_InsertObject(page, object)
  }
}
