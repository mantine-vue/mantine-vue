import type * as LibPdf from '@libpdf/core'
import type { PdfDict, PdfObject, PdfRef, PDF } from '@libpdf/core'
import { parseDataUrl } from '../../core/utils'
import { PdfError, type PdfPoint, type PdfRect } from '../../types'
import type { PdfFontSource } from '../types'

export type Lib = typeof LibPdf

let library: Promise<Lib> | null = null

export const loadLibPdf = () =>
  (library ??= import('@libpdf/core').catch((error: unknown) => {
    library = null
    throw new PdfError(
      'missing-engine',
      'Saving needs @libpdf/core, which could not be loaded. Is it installed?',
      { cause: error },
    )
  }))

/** Everything that is needed to add objects to a document. */
export interface WriteContext {
  lib: Lib
  pdf: PDF
  resolve: (ref: PdfRef) => PdfObject | null
  name: (value: string) => LibPdf.PdfName
  number: (value: number) => LibPdf.PdfNumber
  text: (value: string) => LibPdf.PdfString
  numbers: (values: number[]) => LibPdf.PdfArray
  rect: (rect: PdfRect) => LibPdf.PdfArray
  points: (points: PdfPoint[]) => LibPdf.PdfArray
  color: (hex: string) => LibPdf.PdfArray
  dict: (entries: Record<string, PdfObject | null | undefined>) => PdfDict
  getImage: (dataUrl: string) => PdfRef | null
  getFont: (family: 'sans' | 'serif' | 'mono') => LibPdf.EmbeddedFont | null
}

export const parseColor = (hex: string) => {
  const match = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex)

  return match
    ? [match[1]!, match[2]!, match[3]!].map((part) => parseInt(part, 16) / 255)
    : [0, 0, 0]
}

const roundNumber = (value: number) => (Number.isFinite(value) ? Math.round(value * 1e5) / 1e5 : 0)

export function createContext(lib: Lib, pdf: PDF, fonts: PdfFontSource = {}): WriteContext {
  const images = new Map<string, PdfRef | null>()
  const embedded = new Map<string, LibPdf.EmbeddedFont>()
  const number = (value: number) => lib.PdfNumber.of(roundNumber(value))
  const numbers = (values: number[]) => new lib.PdfArray(values.map(number))

  return {
    lib,
    pdf,
    resolve: (ref) => pdf.getObject(ref),
    name: (value) => lib.PdfName.of(value),
    number,
    numbers,
    text: (value) => lib.PdfString.fromString(value),
    rect: ({ x, y, width, height }) => numbers([x, y, x + width, y + height]),
    points: (points) => numbers(points.flatMap(({ x, y }) => [x, y])),
    color: (hex) => numbers(parseColor(hex)),
    dict: (entries) =>
      lib.PdfDict.of(
        Object.fromEntries(
          Object.entries(entries).filter(([, value]) => value !== null && value !== undefined),
        ) as Record<string, PdfObject>,
      ),

    getImage(dataUrl) {
      if (!images.has(dataUrl)) {
        const content = parseDataUrl(dataUrl)

        if (!content || !/png|jpe?g/.test(content.mimeType)) {
          throw new PdfError('unsupported', 'Only PNG and JPEG images can be added to a document.')
        }

        images.set(dataUrl, pdf.embedImage(content.bytes).ref)
      }

      return images.get(dataUrl)!
    },

    getFont(family) {
      const data = fonts[family] ?? fonts.sans

      if (!data) {
        return null
      }

      if (!embedded.has(family)) {
        embedded.set(family, pdf.embedFont(data))
      }

      return embedded.get(family)!
    },
  }
}

export const refKey = (ref: PdfRef) => `${ref.objectNumber}R${ref.generation || ''}`

/** Rectangle of an annotation or page. */
export function readRect(
  dict: PdfDict,
  key: string,
  resolve: (ref: PdfRef) => PdfObject | null,
): PdfRect | null {
  const values = readNumbers(dict, key, resolve)

  return values.length >= 4
    ? {
        x: Math.min(values[0]!, values[2]!),
        y: Math.min(values[1]!, values[3]!),
        width: Math.abs(values[2]! - values[0]!),
        height: Math.abs(values[3]! - values[1]!),
      }
    : null
}

export function readNumbers(
  dict: PdfDict,
  key: string,
  resolve: (ref: PdfRef) => PdfObject | null,
): number[] {
  const array = dict.getArray(key, resolve)
  const values: number[] = []

  for (let index = 0; array && index < array.length; index += 1) {
    const item = array.at(index, resolve) as { type?: string; value?: number } | undefined

    values.push(item?.type === 'number' ? item.value! : 0)
  }

  return values
}

export const readText = (
  dict: PdfDict,
  key: string,
  resolve: (ref: PdfRef) => PdfObject | null,
): string | undefined => {
  const value = dict.get(key, resolve)

  return value?.type === 'string' ? value.asString() : undefined
}
