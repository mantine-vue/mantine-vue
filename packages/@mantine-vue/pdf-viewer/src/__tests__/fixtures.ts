import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { CryptoKeySigner, PDF, PdfRef } from '@libpdf/core'
import { Integer, PrintableString } from 'asn1js'
import { AttributeTypeAndValue, BasicConstraints, Certificate, Extension } from 'pkijs'
import { createAnnotation } from '../core/annotations'
import { createDocumentState } from '../core/state'
import { createLibPdfProcessor } from '../engine/libpdf'
import { createPdfiumEngine } from '../engine/pdfium'
import { createPdfJsEngine } from '../engine/pdfjs'
import type { PdfWriteOptions } from '../engine/types'
import type { PdfAnnotationInput, PdfDocumentState, PdfFormField, PdfPage } from '../types'

/** Red rectangle of 4 by 2 pixels. */
export const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR4nGM4ISf3HxkzoAsAAA81EBmbqAf0AAAAAElFTkSuQmCC'

/** Document with one line of text on each page. */
export async function createPdf(pages = ['First page', 'Second page', 'Third page']) {
  const pdf = PDF.create()

  pages.forEach((text) =>
    pdf.addPage({ width: 600, height: 800 }).drawText(text, { x: 50, y: 700, size: 20 }),
  )

  return pdf.save()
}

export const createPages = (count: number, source = 'main'): PdfPage[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${source}:${index}`,
    source,
    index,
    rotation: 0,
  }))

export const processor = createLibPdfProcessor()

export const engine = createPdfJsEngine({
  library: () => import('pdfjs-dist/legacy/build/pdf.mjs' as string),
  documentOptions: { useSystemFonts: false },
})

export const contentEngine = createPdfiumEngine({
  module: () => import('@embedpdf/pdfium'),
  wasm: async () => {
    const file = await readFile(
      createRequire(import.meta.url).resolve('@embedpdf/pdfium/pdfium.wasm'),
    )

    return file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer
  },
})

export const openDocument = (data: Uint8Array, password?: string) =>
  engine.open({ data: data.slice(), password })

export async function write(
  data: Uint8Array,
  state: Partial<PdfDocumentState>,
  options: Partial<PdfWriteOptions> = {},
) {
  const count = (await PDF.load(data)).getPageCount()

  return processor.write({
    sources: { main: { data } },
    state: createDocumentState({ source: 'main', pages: createPages(count), ...state }),
    ...options,
  })
}

export const annotate = (input: Partial<PdfAnnotationInput> & Pick<PdfAnnotationInput, 'type'>) =>
  createAnnotation({ pageId: 'main:0', rect: { x: 100, y: 100, width: 120, height: 60 }, ...input })

export const createField = (
  field: Partial<PdfFormField> & Pick<PdfFormField, 'name'>,
): PdfFormField => ({
  id: field.name,
  type: 'text',
  widgets: [
    { id: `${field.name}-0`, pageId: 'main:0', rect: { x: 50, y: 400, width: 200, height: 24 } },
  ],
  style: {
    fontSize: 12,
    color: '#000000',
    background: null,
    borderColor: '#333333',
    borderWidth: 1,
    align: 'left',
  },
  ...field,
})

/** Everything a file contains, with its streams unpacked and its hexadecimal texts decoded. */
export async function getRawText(data: Uint8Array) {
  const pdf = await PDF.load(data)
  const parts = [new TextDecoder('latin1').decode(data)]

  for (let objectNumber = 1; objectNumber < 300; objectNumber += 1) {
    const item = pdf.getObject(PdfRef.of(objectNumber, 0))

    if (item && 'getDecodedData' in item) {
      parts.push(new TextDecoder('latin1').decode(item.getDecodedData()))
    }
  }

  return parts
    .join('\n')
    .replace(/<([\da-f\s]+)>/gi, (_, hex: string) =>
      (hex.replace(/\s/g, '').match(/../g) ?? [])
        .map((byte) => String.fromCharCode(parseInt(byte, 16)))
        .join(''),
    )
}

const algorithm = {
  name: 'RSASSA-PKCS1-v1_5',
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: 'SHA-256',
}

interface TestSigner {
  name: string
  keys: CryptoKeyPair
  der: Uint8Array
  signer: CryptoKeySigner
}

/** Certificate that signed itself, or one that another one signed. */
export async function createSigner(
  name = 'Alex Signer',
  { issuer, validTo }: { issuer?: TestSigner; validTo?: Date } = {},
): Promise<TestSigner> {
  const keys = await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify'])
  const certificate = new Certificate()
  const setName = (target: Certificate['subject'], value: string) =>
    target.typesAndValues.push(
      new AttributeTypeAndValue({ type: '2.5.4.3', value: new PrintableString({ value }) }),
    )

  certificate.version = 2
  certificate.serialNumber = new Integer({ value: Math.floor(Math.random() * 1e6) + 1 })
  setName(certificate.subject, name)
  setName(certificate.issuer, issuer?.name ?? name)
  certificate.notBefore.value = new Date(Date.now() - 86_400_000)
  certificate.notAfter.value = validTo ?? new Date(Date.now() + 86_400_000 * 365)
  certificate.extensions = [
    new Extension({
      extnID: '2.5.29.19',
      critical: true,
      extnValue: new BasicConstraints({ cA: !issuer }).toSchema().toBER(false),
    }),
  ]
  await certificate.subjectPublicKeyInfo.importKey(keys.publicKey)
  await certificate.sign(issuer?.keys.privateKey ?? keys.privateKey, 'SHA-256')

  const der = new Uint8Array(certificate.toSchema(true).toBER(false))

  return {
    name,
    keys,
    der,
    signer: new CryptoKeySigner(
      keys.privateKey,
      der,
      'RSA',
      'RSASSA-PKCS1-v1_5',
      issuer ? [issuer.der] : [],
    ),
  }
}
