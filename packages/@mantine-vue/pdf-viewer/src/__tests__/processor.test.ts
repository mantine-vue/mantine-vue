// @vitest-environment node
import { PDF } from '@libpdf/core'
import { describe, expect, it } from 'vitest'
import { createDocumentState } from '../core/state'
import type { PdfAnnotationInput, PdfDocumentState } from '../types'
import {
  annotate,
  createField,
  createPages,
  createPdf,
  createSigner,
  getRawText,
  openDocument,
  PNG,
  processor,
  write,
} from './fixtures'

const readPage = async (data: Uint8Array, pageIndex = 0, password?: string) =>
  (await openDocument(data, password)).getAnnotations(pageIndex)

const getText = async (data: Uint8Array) => {
  const document = await openDocument(data)

  return Promise.all(
    Array.from({ length: document.pageCount }, async (_, index) =>
      (await document.getText(index)).text.trim(),
    ),
  )
}

describe('annotations', () => {
  const points = [
    { x: 100, y: 100 },
    { x: 200, y: 150 },
    { x: 180, y: 220 },
  ]
  const cases: [string, Partial<PdfAnnotationInput> & Pick<PdfAnnotationInput, 'type'>][] = [
    [
      'highlight',
      { type: 'highlight', rects: [{ x: 50, y: 695, width: 90, height: 20 }], markedText: 'First' },
    ],
    ['underline', { type: 'underline', rects: [{ x: 50, y: 695, width: 90, height: 20 }] }],
    ['strikeout', { type: 'strikeout', rects: [{ x: 50, y: 695, width: 90, height: 20 }] }],
    ['squiggly', { type: 'squiggly', rects: [{ x: 50, y: 695, width: 90, height: 20 }] }],
    ['ink', { type: 'ink', paths: [points] }],
    ['rectangle', { type: 'rectangle', style: { fill: '#ffec99', cloudy: true, dash: null } }],
    ['ellipse', { type: 'ellipse', style: { fill: '#a5d8ff', dash: [4, 2] } }],
    [
      'line',
      {
        type: 'line',
        paths: [points.slice(0, 2)],
        style: { lineEndings: ['circle', 'closedArrow'] },
      },
    ],
    ['line to the left', { type: 'line', paths: [points.slice(0, 2).toReversed()] }],
    ['polyline', { type: 'polyline', paths: [points] }],
    ['polygon', { type: 'polygon', paths: [points], style: { fill: '#b2f2bb' } }],
    ['note', { type: 'note', rect: { x: 100, y: 100, width: 20, height: 20 }, text: 'Check this' }],
    [
      'text',
      {
        type: 'text',
        text: 'Typed text',
        style: {
          color: '#1971c2',
          fill: '#fff9db',
          fontSize: 16,
          align: 'center',
          bold: true,
          fontFamily: 'serif',
        },
      },
    ],
    ['text that is rotated', { type: 'text', text: 'Turned', rotation: 30 }],
    ['stamp', { type: 'stamp', text: 'APPROVED' }],
    ['image', { type: 'image', image: PNG }],
    ['signature', { type: 'signature', image: PNG, data: { field: 'sign' } }],
    [
      'redaction',
      {
        type: 'redaction',
        rects: [{ x: 50, y: 695, width: 90, height: 20 }],
        overlayText: 'REDACTED',
      },
    ],
    [
      'measurement',
      {
        type: 'polygon',
        paths: [points],
        measurement: { kind: 'area', scale: { factor: 0.5, unit: 'm', precision: 1 } },
      },
    ],
  ]

  it.each(cases)('saves and reads a %s', async (_, input) => {
    const annotation = annotate({ author: 'Sam', ...input })
    const data = await write(await createPdf(), { annotations: { [annotation.id]: annotation } })
    const { annotations } = await readPage(data)
    const [read] = annotations
    const details = (await processor.inspect({ data })).annotations[read!.id]!
    const merged = { ...read, ...details, style: { ...read!.style, ...details.style } }

    expect(annotations).toHaveLength(1)
    expect(merged.type).toBe(annotation.type)
    expect(merged.author).toBe('Sam')
    expect(merged.text ?? '').toBe(annotation.text ?? '')
    expect(merged.rotation).toBe(annotation.rotation)
    expect(merged.measurement).toEqual(annotation.measurement)
    expect(merged.markedText).toBe(
      annotation.markedText ??
        (['underline', 'strikeout', 'squiggly'].includes(annotation.type)
          ? 'First page'
          : undefined),
    )
    expect(merged.overlayText).toBe(annotation.overlayText)
    expect(merged.data).toEqual(annotation.data)
    expect(merged.hasAppearance).toBe(true)

    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(merged.rect![key]).toBeCloseTo(annotation.rect[key], 1)
    }

    merged.paths?.forEach((path, index) =>
      path.forEach((point, position) => {
        expect(point.x).toBeCloseTo(annotation.paths![index]![position]!.x, 2)
        expect(point.y).toBeCloseTo(annotation.paths![index]![position]!.y, 2)
      }),
    )

    const hasStyle = !['image', 'signature', 'stamp', 'redaction'].includes(annotation.type)

    expect(merged.style).toMatchObject(hasStyle ? (input.style ?? {}) : {})
  })

  it('updates, answers and removes annotations of the file', async () => {
    const first = annotate({ type: 'rectangle', text: 'Old' })
    const second = annotate({ type: 'ellipse' })
    const original = await write(await createPdf(), {
      annotations: { [first.id]: first, [second.id]: second },
    })
    const { annotations } = await readPage(original)
    const [rectangle, ellipse] = annotations
    const change = (text: string): PdfDocumentState['annotations'][string] => ({
      ...rectangle!,
      pageId: 'main:0',
      text,
      status: 'accepted',
      replies: [
        {
          id: 'a',
          text: 'Why?',
          author: 'Kim',
          createdAt: '2030-01-02T03:04:05.000Z',
          authorId: 'kim',
          mentions: ['sam'],
        },
      ],
    })
    const changed = await write(original, {
      annotations: { [`main:0/${rectangle!.id}`]: change('New'), [`main:0/${ellipse!.id}`]: null },
    })
    const result = (await readPage(changed)).annotations

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({
      text: 'New',
      status: 'accepted',
      replies: [{ text: 'Why?', author: 'Kim', createdAt: '2030-01-02T03:04:05.000Z' }],
    })
    expect(
      Object.values((await processor.inspect({ data: changed })).annotations)[0]!.replies,
    ).toEqual([expect.objectContaining({ authorId: 'kim', mentions: ['sam'] })])

    // Saving again replaces the replies.
    const again = await write(changed, {
      annotations: {
        [`main:0/${result[0]!.id}`]: { ...change('Third')!, origin: result[0]!.origin },
      },
    })

    expect((await readPage(again)).annotations[0]!.replies).toHaveLength(1)
  })

  it('makes annotations part of the page', async () => {
    const annotation = annotate({ type: 'text', text: 'Burned in' })
    const data = await write(
      await createPdf(),
      { annotations: { [annotation.id]: annotation } },
      { flattenAnnotations: true },
    )

    expect((await readPage(data)).annotations).toHaveLength(0)
    expect((await getText(data))[0]).toContain('Burned in')
  })

  it('appends changes to the file', async () => {
    const original = await createPdf()
    const annotation = annotate({ type: 'rectangle' })
    const data = await write(
      original,
      { annotations: { [annotation.id]: annotation } },
      { incremental: true },
    )

    expect(data.subarray(0, original.length)).toEqual(original)
    expect((await readPage(data)).annotations).toHaveLength(1)
  })
})

describe('forms', () => {
  const fields = {
    name: createField({ name: 'person.name', label: 'Full name', required: true }),
    amount: createField({
      name: 'amount',
      type: 'number',
      format: { kind: 'number', decimals: 2, currency: '$' },
    }),
    price: createField({ name: 'price', type: 'number' }),
    total: createField({
      name: 'total',
      readOnly: true,
      calculation: { operation: 'expression', expression: '{amount} * {price}' },
    }),
    date: createField({
      name: 'date',
      type: 'date',
      format: { kind: 'date', pattern: 'dd.mm.yyyy' },
    }),
    agree: createField({
      name: 'agree',
      type: 'checkbox',
      widgets: [
        { id: 'c', pageId: 'main:0', rect: { x: 50, y: 300, width: 16, height: 16 }, value: 'Yes' },
      ],
    }),
    size: createField({
      name: 'size',
      type: 'radio',
      widgets: ['S', 'L'].map((value, index) => ({
        id: value,
        value,
        pageId: 'main:0',
        rect: { x: 50 + index * 30, y: 250, width: 16, height: 16 },
      })),
    }),
    country: createField({
      name: 'country',
      type: 'dropdown',
      options: [
        { value: 'de', label: 'Germany' },
        { value: 'fr', label: 'France' },
      ],
    }),
    colors: createField({
      name: 'colors',
      type: 'listbox',
      multiple: true,
      options: ['red', 'blue'].map((value) => ({ value, label: value })),
    }),
    extra: createField({
      name: 'extra',
      visibleWhen: { field: 'agree', operator: 'equals', value: 'true' },
    }),
    code: createField({ name: 'code', maxLength: 4, comb: true }),
    signature: createField({ name: 'signature', type: 'signature' }),
  }
  const read = async (data: Uint8Array) =>
    Object.fromEntries(
      (await readPage(data)).fields.map((widget) => [
        `${widget.field.name}${widget.exportValue ? `:${widget.exportValue}` : ''}`,
        widget,
      ]),
    )

  it('creates fields and reads their settings back', async () => {
    const data = await write(await createPdf(), {
      fields: fields as PdfDocumentState['fields'],
      values: {
        'person.name': 'Ada',
        amount: '3',
        price: '1.5',
        agree: true,
        size: 'L',
        country: 'fr',
        colors: ['blue'],
        date: '24.12.2030',
      },
    })
    const result = await read(data)

    expect(result['person.name']).toMatchObject({
      value: 'Ada',
      field: { required: true, label: 'Full name' },
    })
    expect(result.amount).toMatchObject({
      value: '3',
      field: { type: 'number', format: fields.amount.format },
    })
    expect(result.total).toMatchObject({
      value: '4.5',
      field: { readOnly: true, calculation: fields.total.calculation },
    })
    expect(result.date).toMatchObject({
      value: '24.12.2030',
      field: { type: 'date', format: fields.date.format },
    })
    expect(result['agree:Yes']).toMatchObject({ value: true, field: { type: 'checkbox' } })
    expect(result['size:L']).toMatchObject({ value: 'L', field: { type: 'radio' } })
    expect(result['size:S']).toMatchObject({ value: 'L' })
    expect(result.country).toMatchObject({
      value: 'fr',
      field: { type: 'dropdown', options: fields.country.options },
    })
    expect(result.colors).toMatchObject({
      value: ['blue'],
      field: { type: 'listbox', multiple: true },
    })
    expect(result.extra).toMatchObject({ field: { visibleWhen: fields.extra.visibleWhen } })
    expect(result.code).toMatchObject({ field: { maxLength: 4, comb: true } })
    expect(result.signature).toMatchObject({ field: { type: 'signature' } })
  })

  it('fills in fields of a file and calculates', async () => {
    const form = await write(await createPdf(), {
      fields: fields as PdfDocumentState['fields'],
      values: { amount: '3', price: '1.5' },
    })
    const models = Object.values(fields).map((field) => ({ ...field, id: field.name }))
    const data = await write(
      form,
      {
        values: {
          'person.name': 'Grace',
          amount: '10',
          agree: true,
          size: 'S',
          country: 'de',
          colors: ['red', 'blue'],
        },
      },
      { fields: models },
    )
    const result = await read(data)

    expect(result['person.name']!.value).toBe('Grace')
    expect(result.total!.value).toBe('15')
    expect(result['agree:Yes']!.value).toBe(true)
    expect(result['size:S']!.value).toBe('S')
    expect(result.country!.value).toBe('de')
    expect(result.colors!.value).toEqual(['red', 'blue'])

    const cleared = await read(
      await write(
        data,
        { values: { 'person.name': null, agree: false, size: null } },
        { fields: models },
      ),
    )

    expect(cleared['person.name']!.value ?? '').toBe('')
    expect(cleared['agree:Yes']!.value).toBe(false)
    expect(cleared['size:S']!.value).toBeNull()
  })

  it('changes and removes fields of a file', async () => {
    const form = await write(await createPdf(), {
      fields: fields as PdfDocumentState['fields'],
      values: { 'person.name': 'Ada' },
    })
    const data = await write(form, {
      fields: {
        'person.name': { ...fields.name, name: 'person.fullName', origin: { name: 'person.name' } },
        country: null,
      },
    })
    const result = await read(data)

    expect(result['person.name']).toBeUndefined()
    expect(result['person.fullName']!.value).toBe('Ada')
    expect(result.country).toBeUndefined()
    expect((await PDF.load(data)).getForm()!.getFieldNames()).not.toContain('country')
  })

  it('makes fields part of the page without showing hidden ones', async () => {
    const data = await write(
      await createPdf(),
      {
        fields: {
          name: fields.name,
          extra: fields.extra,
          amount: fields.amount,
          price: fields.price,
        },
        values: { 'person.name': 'Ada', extra: 'Secret', amount: '1234.5' },
      },
      { flattenForms: true },
    )
    const [text] = await getText(data)

    expect((await readPage(data)).fields).toHaveLength(0)
    expect(text).toContain('Ada')
    expect(text).toContain('$1,234.50')
    expect(text).not.toContain('Secret')
  })
})

describe('pages', () => {
  it('reorders, duplicates, inserts, removes, rotates and crops', async () => {
    const original = await createPdf()
    const [first, second] = createPages(3)
    const data = await write(original, {
      pages: [
        { ...second!, rotation: 90, label: 'ii' },
        { id: 'blank', source: null, index: 0, rotation: 0, size: { width: 300, height: 400 } },
        { ...first!, crop: { x: 10, y: 500, width: 200, height: 250 } },
        { ...first!, id: 'copy' },
      ],
    })
    const document = await openDocument(data)

    expect(await getText(data)).toEqual(['Second page', '', 'First page', 'First page'])
    expect((await document.getPageInfo(0)).rotation).toBe(90)
    expect((await document.getPageInfo(1)).box).toMatchObject({ width: 300, height: 400 })
    expect((await document.getPageInfo(2)).box).toEqual({ x: 10, y: 500, width: 200, height: 250 })
    expect(await document.getPageLabels()).toEqual(['ii', '2', '3', '4'])
  })

  it('leaves nothing of removed pages in the file', async () => {
    const data = await write(await createPdf(['Keep', 'Confidential']), { pages: createPages(1) })
    const raw = await getRawText(data)

    expect(raw).toContain('Keep')
    expect(raw).not.toContain('Confidential')
    expect(await getText(data)).toEqual(['Keep'])
  })

  it('takes over pages of other files', async () => {
    const data = await write(
      await createPdf(['One']),
      { pages: [...createPages(1), ...createPages(2, 'other').toReversed()] },
      {
        sources: {
          main: { data: await createPdf(['One']) },
          other: { data: await createPdf(['A', 'B']) },
        },
      },
    )

    expect(await getText(data)).toEqual(['One', 'B', 'A'])
  })

  it('extracts pages', async () => {
    expect(await getText(await write(await createPdf(), {}, { pageIds: ['main:2'] }))).toEqual([
      'Third page',
    ])
  })

  it('adds watermarks, headers and page numbers', async () => {
    const base = { color: '#868e96', opacity: 1, fontSize: 12, rotation: 0, margin: 20 }
    const data = await write(await createPdf(), {
      decorations: [
        {
          id: 'w',
          kind: 'watermark',
          text: 'DRAFT',
          position: 'center',
          ...base,
          opacity: 0.3,
          rotation: -45,
          fontSize: 80,
        },
        {
          id: 'n',
          kind: 'pageNumber',
          text: '{page} / {pages}',
          position: 'bottom-center',
          ...base,
          pages: '2-3',
        },
        {
          id: 'b',
          kind: 'bates',
          text: 'ACME-{number}',
          position: 'bottom-right',
          ...base,
          digits: 6,
          start: 41,
        },
      ],
    })
    const text = await getText(data)

    expect(text[0]).toMatch(/First page[\s\S]*DRAFT[\s\S]*ACME-000041/)
    expect(text[0]).not.toContain('1 / 3')
    expect(text[2]).toMatch(/3 \/ 3[\s\S]*ACME-000043/)
  })
})

describe('document', () => {
  it('writes bookmarks, metadata and attachments', async () => {
    const data = await write(await createPdf(), {
      outline: [
        {
          id: '1',
          title: 'Intro',
          pageId: 'main:1',
          top: 700,
          expanded: true,
          bold: true,
          children: [{ id: '2', title: 'التفاصيل', pageId: 'main:2', children: [] }],
        },
        { id: '3', title: 'Site', url: 'https://example.com/', children: [] },
      ],
      metadata: { title: 'Contract', author: 'Sam', keywords: ['a', 'b'], language: 'en' },
      attachments: {
        'notes.txt': { name: 'notes.txt', data: btoa('Hello'), mimeType: 'text/plain' },
      },
    })
    const document = await openDocument(data)
    const outline = await document.getOutline((index) => `main:${index}`)

    expect(outline).toMatchObject([
      {
        title: 'Intro',
        pageId: 'main:1',
        top: 700,
        bold: true,
        expanded: true,
        children: [{ title: 'التفاصيل', pageId: 'main:2' }],
      },
      { title: 'Site', url: 'https://example.com/' },
    ])
    expect(await document.getMetadata()).toMatchObject({
      title: 'Contract',
      author: 'Sam',
      keywords: ['a', 'b'],
      language: 'en',
    })
    expect(await document.getAttachments()).toMatchObject([{ name: 'notes.txt' }])
    expect(new TextDecoder().decode((await document.getAttachmentContent('notes.txt'))!)).toBe(
      'Hello',
    )
  })

  it('protects documents and removes the protection', async () => {
    const data = await write(await createPdf(), {
      protection: {
        userPassword: 'open',
        ownerPassword: 'owner',
        permissions: { print: false, copy: false },
      },
    })

    await expect(openDocument(data)).rejects.toMatchObject({ code: 'password-required' })
    await expect(processor.inspect({ data })).rejects.toMatchObject({ code: 'password-required' })
    await expect(processor.inspect({ data, password: 'wrong' })).rejects.toMatchObject({
      code: 'password-incorrect',
    })

    const document = await openDocument(data, 'open')

    expect(await document.getPermissions()).toMatchObject({
      print: false,
      copy: false,
      annotate: true,
    })
    expect(await processor.inspect({ data, password: 'open' })).toMatchObject({
      encrypted: true,
      isOwner: false,
      permissions: { print: false },
    })
    expect(await processor.inspect({ data, password: 'owner' })).toMatchObject({ isOwner: true })

    const options = (password: string) => ({
      sources: { main: { data, password } },
      state: createDocumentState({ source: 'main', pages: createPages(3), protection: false }),
    })

    expect((await openDocument(await processor.write(options('owner')))).pageCount).toBe(3)
  })

  it('removes hidden information', async () => {
    const source = await write(await createPdf(), {
      metadata: { title: 'Secret title', author: 'Sam' },
      attachments: { 'a.txt': { name: 'a.txt', data: btoa('x') } },
      fields: {
        total: createField({ name: 'total', calculation: { operation: 'sum', fields: ['a'] } }),
      },
    })
    const data = await write(source, {}, { sanitize: true, incremental: true })
    expect(data.subarray(0, source.length)).not.toEqual(source)
    const document = await openDocument(data)

    expect(await document.getMetadata()).toMatchObject({ title: undefined, author: undefined })
    expect(await document.getAttachments()).toEqual([])
    expect((await readPage(data)).fields[0]!.field.calculation).toBeUndefined()
    expect(new TextDecoder('latin1').decode(data)).not.toContain('JavaScript')
  })

  it('rejects files that are not documents', async () => {
    const data = new TextEncoder().encode('This is not a PDF')

    await expect(openDocument(data)).rejects.toMatchObject({ code: 'invalid' })
    await expect(processor.inspect({ data })).rejects.toMatchObject({ code: 'invalid' })
  })

  it('creates documents from images and adds recognized text', async () => {
    const image = {
      data: Uint8Array.from(atob(PNG.split(',')[1]!), (c) => c.charCodeAt(0)),
      width: 4,
      height: 2,
    }
    const scan = await processor.createFromImages([image, image], {
      margin: 10,
      pageSize: { width: 300, height: 200 },
    })
    const data = await processor.addTextLayer({ data: scan }, [
      {
        pageIndex: 1,
        words: [
          { text: 'Hello', rect: { x: 20, y: 100, width: 60, height: 14 } },
          { text: 'مرحبا', rect: { x: 90, y: 100, width: 60, height: 14 } },
        ],
      },
    ])
    const text = await getText(data)

    expect(text[0]).toBe('')
    expect(text[1]).toContain('Hello')
    expect(text[1]).toContain('مرحبا')
  })
})

describe('digital signatures', () => {
  it('signs a field and verifies the signature', async () => {
    const root = await createSigner('Root')
    const { signer } = await createSigner('Alex Signer', { issuer: root })
    const form = await write(await createPdf(), {
      fields: { sign: createField({ name: 'sign', type: 'signature' }) },
    })
    const { data } = await processor.sign(
      { data: form },
      {
        signer,
        fieldName: 'sign',
        reason: 'Approval',
        location: 'Berlin',
        appearance: { image: PNG, text: 'Signed by Alex' },
      },
    )
    const [info] = await processor.verify(data, { trustedCertificates: [root.der] })

    expect(info).toMatchObject({
      fieldName: 'sign',
      status: 'valid',
      intact: true,
      trusted: true,
      certificateValid: true,
      coversWholeDocument: true,
      signer: 'Alex Signer',
      issuer: 'Root',
      reason: 'Approval',
      location: 'Berlin',
      problems: [],
    })
    expect(await processor.verify(data)).toMatchObject([
      { status: 'unknown', intact: true, problems: ['untrusted'] },
    ])

    // The field keeps its place on the page.
    const { fields } = await readPage(data)

    expect(fields[0]).toMatchObject({ rect: { x: 50, y: 400, width: 200, height: 24 } })
    expect((await processor.inspect({ data })).signedFields).toEqual(['sign'])
  })

  it('notices every change', async () => {
    const { signer, der } = await createSigner()
    const { data } = await processor.sign(
      { data: await createPdf() },
      {
        signer,
        placement: { pageIndex: 1, rect: { x: 10, y: 10, width: 100, height: 40 } },
        appearance: { text: 'Alex' },
      },
    )
    const options = { trustedCertificates: [der] }
    const changed = data.slice()

    // One byte in the content of the first page.
    changed[200]! ^= 1
    expect((await processor.verify(data, options))[0]!.status).toBe('valid')
    expect(await processor.verify(changed, options)).toMatchObject([
      { status: 'invalid', intact: false, problems: ['modified'] },
    ])

    // Something added to the end.
    const annotation = annotate({ type: 'text', text: 'Added later' })
    const appended = await write(
      data,
      { annotations: { [annotation.id]: annotation } },
      { incremental: true },
    )

    expect(await processor.verify(appended, options)).toMatchObject([
      {
        status: 'unknown',
        intact: true,
        coversWholeDocument: false,
        problems: ['changed-after-signing'],
      },
    ])
  })

  it('keeps earlier signatures valid when another one is added', async () => {
    const first = await createSigner('First')
    const second = await createSigner('Second')
    const once = await processor.sign({ data: await createPdf() }, { signer: first.signer })
    const twice = await processor.sign({ data: once.data }, { signer: second.signer })
    const result = await processor.verify(twice.data, {
      trustedCertificates: [first.der, second.der],
    })

    expect(result).toMatchObject([
      { fieldName: 'Signature1', signer: 'First', status: 'valid', coversWholeDocument: false },
      { fieldName: 'Signature2', signer: 'Second', status: 'valid', coversWholeDocument: true },
    ])
    await expect(
      processor.sign({ data: twice.data }, { signer: first.signer, fieldName: 'Signature1' }),
    ).rejects.toThrow('signed already')
  })

  it('reports expired certificates', async () => {
    const { signer, der } = await createSigner('Old', { validTo: new Date(Date.now() - 3_600_000) })
    const { data } = await processor.sign({ data: await createPdf() }, { signer })

    expect((await processor.verify(data, { trustedCertificates: [der] }))[0]!.problems).toContain(
      'expired',
    )
  })
})
