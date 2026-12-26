import type { PdfDict } from '@libpdf/core'
import { getRotatedBounds, intersects } from '../../core/geometry'
import type { PdfRedactionArea } from '../types'
import { getAnnotationRefs, removeAnnotations } from './annotations'
import { createContext, loadLibPdf, readRect, refKey } from './context'
import { removeField } from './forms'
import { clearStructure, openPdf } from './write'

/**
 * Removes what could still tell the content of a redacted area: annotations, form fields,
 * previews of the page and descriptions for screen readers.
 */
export async function cleanRedactedPages(data: Uint8Array, areas: PdfRedactionArea[]) {
  const lib = await loadLibPdf()
  const pdf = await openPdf(lib, { data })
  const context = createContext(lib, pdf)
  const pages = new Set<string>()
  const lost = new Set<string>()

  for (const { pageIndex, rects } of areas) {
    const page = pdf.getPage(pageIndex)

    if (!page) {
      continue
    }

    const covered = getAnnotationRefs(context, page.dict).filter((ref) => {
      const rect = readRect(context.resolve(ref) as PdfDict, 'Rect', context.resolve)

      return !!rect && rects.some((area) => intersects(area, getRotatedBounds(rect)))
    })

    covered.forEach((ref) => lost.add(refKey(ref)))
    pages.add(refKey(page.ref))
    ;['Thumb', 'PieceInfo', 'Metadata'].forEach((key) => page.dict.delete(key))
  }

  const form = pdf.getForm()

  form?.getFields().forEach((field) => {
    if (field.getWidgets().some(({ ref }) => ref && lost.has(refKey(ref)))) {
      removeField(context, field)
    }
  })

  for (const { pageIndex } of areas) {
    const page = pdf.getPage(pageIndex)

    if (page) {
      removeAnnotations(
        context,
        page.dict,
        getAnnotationRefs(context, page.dict).filter((ref) => lost.has(refKey(ref))),
      )
    }
  }

  clearStructure(context, pages)
  pdf.setModificationDate(new Date())

  return pdf.save()
}
