import type { PdfDict } from '@libpdf/core'
import { applyMatrix, getPageMatrix, invertMatrix, normalizeRotation } from '../../core/geometry'
import { isRtlText } from '../../core/text'
import { PdfError } from '../../types'
import type { PdfInspection, PdfProcessor, PdfProcessorSource } from '../types'
import { getAnnotationRefs, readAnnotationDetails } from './annotations'
import { createContext, loadLibPdf, refKey } from './context'
import { signDocument } from './sign'
import { verifyDocument } from './verify'
import { openPdf, writeDocument } from './write'

async function inspect(source: PdfProcessorSource): Promise<PdfInspection> {
  const lib = await loadLibPdf()
  const pdf = await openPdf(lib, source)
  const context = createContext(lib, pdf)
  const permissions = pdf.getPermissions()
  const annotations: PdfInspection['annotations'] = {}

  for (const page of pdf.getPages()) {
    for (const ref of getAnnotationRefs(context, page.dict)) {
      const target = context.resolve(ref)

      if (target instanceof lib.PdfDict) {
        try {
          const details = readAnnotationDetails(context, target as PdfDict)

          if (details) {
            annotations[refKey(ref)] = details
          }
        } catch {
          // One broken annotation must not hide the others.
        }
      }
    }
  }

  return {
    encrypted: pdf.isEncrypted,
    incremental: pdf.canSaveIncrementally() === null,
    isOwner: !pdf.isEncrypted || pdf.hasOwnerAccess(),
    permissions: {
      print: permissions.print,
      copy: permissions.copy,
      modify: permissions.modify,
      annotate: permissions.annotate,
      fillForms: permissions.fillForms,
      assemble: permissions.assemble,
    },
    signedFields: (pdf.getForm()?.getSignatureFields() ?? [])
      .filter((field) => field.isSigned())
      .map(({ name }) => name),
    annotations,
  }
}

/**
 * Reads and writes documents with LibPDF. Runs in the browser, in workers and on servers.
 */
export function createLibPdfProcessor(): PdfProcessor {
  return {
    write: writeDocument,
    inspect,
    sign: signDocument,
    verify: verifyDocument,

    async createFromImages(images, { pageSize, margin = 0 } = {}) {
      const lib = await loadLibPdf()
      const pdf = lib.PDF.create()

      if (images.length === 0) {
        throw new PdfError('failed', 'There are no images to create a document from.')
      }

      images.forEach(({ data, width, height }) => {
        const image = pdf.embedImage(data)
        // Without a size, a pixel of a screen with 96 dpi becomes 0.75 points.
        const size = pageSize ?? {
          width: width * 0.75 + margin * 2,
          height: height * 0.75 + margin * 2,
        }
        const isLandscape = width > height
        const page = pdf.addPage(
          pageSize && isLandscape !== size.width > size.height && width !== height
            ? { width: size.height, height: size.width }
            : size,
        )
        const scale = Math.min(
          (page.width - margin * 2) / width,
          (page.height - margin * 2) / height,
        )

        page.drawImage(image, {
          x: (page.width - width * scale) / 2,
          y: (page.height - height * scale) / 2,
          width: width * scale,
          height: height * scale,
        })
      })

      return pdf.save()
    },

    async addTextLayer(source, pages) {
      const lib = await loadLibPdf()
      const pdf = await openPdf(lib, source)
      const { dict, name, number, resolve } = createContext(lib, pdf)

      for (const { pageIndex, words } of pages) {
        const page = pdf.getPage(pageIndex)

        if (!page || words.length === 0) {
          continue
        }

        const { font, encode } = createInvisibleFont(words.map(({ text }) => text).join(''))
        const toUnicode = pdf.register(
          new lib.PdfStream(dict({}), new TextEncoder().encode(font.toUnicode)),
        )
        // A font without glyphs. The text is only selected and searched, and never drawn.
        const descendant = pdf.register(
          dict({
            Type: name('Font'),
            Subtype: name('CIDFontType2'),
            BaseFont: name('MvInvisible'),
            CIDSystemInfo: dict({
              Registry: lib.PdfString.fromBytes(new TextEncoder().encode('Adobe')),
              Ordering: lib.PdfString.fromBytes(new TextEncoder().encode('Identity')),
              Supplement: number(0),
            }),
            FontDescriptor: pdf.register(
              dict({
                Type: name('FontDescriptor'),
                FontName: name('MvInvisible'),
                Flags: number(4),
                FontBBox: new lib.PdfArray([0, -200, 1000, 800].map(number)),
                ItalicAngle: number(0),
                Ascent: number(800),
                Descent: number(-200),
                CapHeight: number(700),
                StemV: number(80),
              }),
            ),
            DW: number(500),
            CIDToGIDMap: name('Identity'),
          }),
        )
        const fontRef = pdf.register(
          dict({
            Type: name('Font'),
            Subtype: name('Type0'),
            BaseFont: name('MvInvisible'),
            Encoding: name('Identity-H'),
            DescendantFonts: new lib.PdfArray([descendant]),
            ToUnicode: toUnicode,
          }),
        )
        const resources = page.getResources()
        let fonts = resources.getDict('Font', resolve)

        if (!fonts) {
          fonts = dict({})
          resources.set('Font', fonts)
        }

        fonts.set('MvOcr', fontRef)

        const box = page.getCropBox()
        const rotation = normalizeRotation(page.rotation)
        const toPage = invertMatrix(getPageMatrix(box, rotation, 1))
        const toScreen = getPageMatrix(box, rotation, 1)
        const lines = words.flatMap(({ text, rect }) => {
          const codes = encode(text)

          if (codes.length === 0 || rect.width <= 0 || rect.height <= 0) {
            return []
          }

          // The words stand upright on the screen, whatever the rotation of the page is.
          const corner = applyMatrix(toScreen, rect)
          const opposite = applyMatrix(toScreen, {
            x: rect.x + rect.width,
            y: rect.y + rect.height,
          })
          const left = Math.min(corner.x, opposite.x)
          const bottom = Math.max(corner.y, opposite.y)
          const width = Math.abs(corner.x - opposite.x)
          const height = Math.abs(corner.y - opposite.y)
          const stretch = (width / (codes.length * 0.5 * height)) * 100
          const origin = applyMatrix(toPage, { x: left, y: bottom - height * 0.2 })
          const [a, b] = toPage
          const matrix = [a, b, -b, a, origin.x, origin.y].map((value) => +value.toFixed(4))

          return [
            `${matrix.join(' ')} Tm /MvOcr ${+height.toFixed(3)} Tf ${+stretch.toFixed(2)} Tz <${codes
              .map((code) => code.toString(16).padStart(4, '0'))
              .join('')}> Tj`,
          ]
        })
        const contents = page.dict.get('Contents')
        const resolved = contents instanceof lib.PdfRef ? resolve(contents) : contents
        const stream = (content: string) =>
          pdf.register(new lib.PdfStream(dict({}), new TextEncoder().encode(content)))

        page.dict.set(
          'Contents',
          new lib.PdfArray([
            stream('q\n'),
            ...(resolved instanceof lib.PdfArray ? resolved.toArray() : contents ? [contents] : []),
            stream(`\nQ\nq BT 3 Tr\n${lines.join('\n')}\nET Q\n`),
          ]),
        )
      }

      return pdf.save()
    },
  }
}

/** Codes for the characters of a text and the table that turns them back into text. */
function createInvisibleFont(text: string) {
  const codes = new Map([...new Set(text)].map((character, index) => [character, index + 1]))
  const toHex = (value: number) => value.toString(16).padStart(4, '0')
  const entries = [...codes].map(
    ([character, code]) =>
      `<${toHex(code)}> <${Array.from({ length: character.length }, (_, index) =>
        toHex(character.charCodeAt(index)),
      ).join('')}>`,
  )
  const blocks: string[] = []

  for (let index = 0; index < entries.length; index += 100) {
    const block = entries.slice(index, index + 100)

    blocks.push(`${block.length} beginbfchar\n${block.join('\n')}\nendbfchar`)
  }

  return {
    encode(value: string) {
      const characters = [...value].map((character) => codes.get(character)!)

      // Text is stored in the order in which it is seen from left to right.
      return isRtlText(value) ? characters.reverse() : characters
    },
    font: {
      toUnicode: `/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Adobe-Identity-UCS def
/CMapType 2 def
1 begincodespacerange
<0000> <ffff>
endcodespacerange
${blocks.join('\n')}
endcmap
CMapName currentdict /CMap defineresource pop
end
end`,
    },
  }
}
