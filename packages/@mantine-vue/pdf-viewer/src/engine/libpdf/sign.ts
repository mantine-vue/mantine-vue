import type { PdfDict, PdfObject, PdfRef } from '@libpdf/core'
import type { PdfShape } from '../../core/scene'
import { PdfError, type PdfRect } from '../../types'
import type { PdfProcessorSource, PdfSignOptions, PdfSignResult } from '../types'
import { addToPage, getAnnotationRefs } from './annotations'
import { createForm } from './appearance'
import { createContext, loadLibPdf, readRect, refKey } from './context'
import { openPdf } from './write'

/** Picture on the left and text on the right, or one of them in the whole area. */
export function getSignatureShapes(
  rect: PdfRect,
  { image, text }: NonNullable<PdfSignOptions['appearance']>,
  ratio = 2,
): PdfShape[] {
  const area = text && image ? { ...rect, width: rect.width * 0.45 } : rect
  const scale = Math.min(area.width / ratio, area.height)
  const size = { width: scale * ratio, height: scale }
  const lines = text?.split('\n') ?? []
  const textArea = image
    ? { ...rect, x: rect.x + rect.width * 0.47, width: rect.width * 0.53 }
    : rect
  const longest = Math.max(1, ...lines.map((line) => line.length))

  return [
    ...(image
      ? [
          {
            kind: 'image' as const,
            image,
            opacity: 1,
            rect: {
              x: area.x + (area.width - size.width) / 2,
              y: area.y + (area.height - size.height) / 2,
              ...size,
            },
          },
        ]
      : []),
    ...(text
      ? [
          {
            kind: 'text' as const,
            rect: textArea,
            text,
            color: '#000000',
            fontSize: Math.max(
              3,
              Math.min(
                11,
                textArea.height / (lines.length * 1.3),
                (textArea.width - 4) / (longest * 0.52),
              ),
            ),
            fontFamily: 'sans' as const,
            bold: false,
            italic: false,
            align: 'left' as const,
            verticalAlign: 'middle' as const,
            wrap: false,
            opacity: 1,
            padding: 2,
          },
        ]
      : []),
  ]
}

export async function signDocument(
  source: PdfProcessorSource,
  options: PdfSignOptions,
): Promise<PdfSignResult> {
  const lib = await loadLibPdf()
  const { placement, appearance, timestampAuthority, level = 'B-B' } = options
  let pdf = await openPdf(lib, source)

  if (level !== 'B-B' && !timestampAuthority) {
    throw new PdfError('failed', `A signature of level ${level} needs a timestamp authority.`)
  }

  const isSigned = pdf
    .getForm()
    ?.getSignatureFields()
    .some((field) => field.isSigned())
  const blocker = pdf.canSaveIncrementally()

  if (blocker) {
    if (isSigned) {
      throw new PdfError(
        'unsupported',
        `The document cannot be signed again without breaking its signatures (${blocker}).`,
      )
    }

    // A signature is appended to the file, which has to be written anew for that.
    pdf.setModificationDate(new Date())
    pdf = await openPdf(lib, { data: await pdf.save(), password: source.password })
  }

  const context = createContext(lib, pdf)
  const { resolve, rect, dict, number, name } = context
  const signer =
    'password' in options.signer
      ? await lib.P12Signer.create(options.signer.certificate, options.signer.password).catch(
          (error: unknown) => {
            throw new PdfError(
              'password-incorrect',
              'The certificate could not be opened. The password may be wrong.',
              { cause: error },
            )
          },
        )
      : options.signer
  const form = pdf.getOrCreateForm()
  const names = new Set(form.getFieldNames())
  let fieldName = options.fieldName

  for (let index = 1; !fieldName; index += 1) {
    fieldName = names.has(`Signature${index}`) ? undefined : `Signature${index}`
  }

  const field = form.getSignatureField(fieldName) ?? form.createSignatureField(fieldName)

  if (field.isSigned()) {
    throw new PdfError('failed', `The field "${fieldName}" is signed already.`)
  }

  const target = field.acroField()
  const widget = field.getWidgets()[0]
  const existing = widget ? readRect(widget.dict, 'Rect', resolve) : null
  let entries: Record<string, PdfObject> | null = null
  let pageDict: PdfDict | null = null
  let pageRef: PdfRef | null = null
  let area: PdfRect | null = null

  if (existing && existing.width > 0 && existing.height > 0) {
    const page = pdf
      .getPages()
      .find(({ dict: item }) =>
        getAnnotationRefs(context, item).some(
          (ref) => widget!.ref && refKey(ref) === refKey(widget!.ref),
        ),
      )

    area = existing
    pageDict = page?.dict ?? null
    pageRef = page?.ref ?? null
  } else if (placement) {
    const page = pdf.getPage(placement.pageIndex)

    area = placement.rect
    pageDict = page?.dict ?? null
    pageRef = page?.ref ?? null

    if (page) {
      addToPage(context, page, field.getRef()!)
    }
  }

  if (area && pageRef) {
    const image = appearance?.image ? context.getImage(appearance.image) : null
    const picture = image ? (resolve(image) as PdfDict) : null
    const bounds = { x: 0, y: 0, width: area.width, height: area.height }
    const ratio = picture
      ? (picture.getNumber('Width')?.value ?? 2) / (picture.getNumber('Height')?.value ?? 1)
      : undefined

    entries = {
      Rect: rect(area),
      P: pageRef,
      F: number(132),
      Type: name('Annot'),
      Subtype: name('Widget'),
      AP: dict({
        N: await createForm(context, getSignatureShapes(bounds, appearance ?? {}, ratio), bounds),
      }),
    }
  }

  // The library makes the field invisible right before the first save. The place and look of the
  // field are part of what is signed, so they are restored before the bytes are written.
  const save = pdf.save.bind(pdf)

  pdf.save = (saveOptions) => {
    if (entries) {
      const ref = field.getRef()!

      Object.entries(entries).forEach(([key, value]) => target.set(key, value))

      if (pageDict && !getAnnotationRefs(context, pageDict).some((item) => item === ref)) {
        const annotations = pageDict.getArray('Annots', resolve)

        if (annotations) {
          annotations.push(ref)
        } else {
          pageDict.set('Annots', new lib.PdfArray([ref]))
        }
      }

      entries = null
    }

    return save(saveOptions)
  }

  const { bytes, warnings } = await pdf.sign({
    signer,
    fieldName,
    reason: options.reason,
    location: options.location,
    contactInfo: options.contactInfo,
    level,
    timestampAuthority:
      typeof timestampAuthority === 'string'
        ? new lib.HttpTimestampAuthority(timestampAuthority)
        : timestampAuthority,
  })

  return { data: bytes, warnings: warnings.map(({ message }) => message) }
}
