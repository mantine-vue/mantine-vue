// @vitest-environment node
import { PDF, rgb } from '@libpdf/core'
import { describe, expect, it } from 'vitest'
import {
  annotate,
  contentEngine as content,
  createField,
  createPdf,
  getRawText,
  openDocument,
  PNG,
  write,
} from './fixtures'

const getText = async (data: Uint8Array, pageIndex = 0) =>
  (await (await openDocument(data)).getText(pageIndex)).text.trim()

/** Document with one page that has this content. */
function createRawPdf(drawing: string) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /MarkInfo << /Marked true >> >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>',
    `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let text = '%PDF-1.7\n'
  const entries = objects.map((object, index) => {
    const offset = text.length

    text += `${index + 1} 0 obj\n${object}\nendobj\n`

    return `${String(offset).padStart(10, '0')} 00000 n \n`
  })

  return new TextEncoder().encode(
    `${text}xref\n0 6\n0000000000 65535 f \n${entries.join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${text.length}\n%%EOF`,
  )
}

describe('content', () => {
  it('lists, changes, moves, adds and removes objects', async () => {
    const data = await createPdf(['Hello world'])
    const [text] = await content.getObjects({ data }, 0)

    expect(text).toMatchObject({
      type: 'text',
      text: 'Hello world',
      fontSize: 20,
      color: '#000000',
    })

    const { data: edited } = await content.edit({ data }, [
      { type: 'setText', pageIndex: 0, index: 0, text: 'Goodbye', color: '#ff0000', fontSize: 30 },
      { type: 'move', pageIndex: 0, index: 0, dx: 10, dy: -100 },
      {
        type: 'addText',
        pageIndex: 0,
        text: 'New line',
        at: { x: 50, y: 300 },
        fontSize: 12,
        color: '#0000ff',
      },
    ])
    const objects = await content.getObjects({ data: edited }, 0)

    expect(objects).toMatchObject([
      { text: 'Goodbye', color: '#ff0000', fontSize: 30 },
      { text: 'New line', color: '#0000ff', fontSize: 12 },
    ])
    expect(objects[0]!.rect.y).toBeLessThan(610)

    const { data: removed } = await content.edit({ data: edited }, [
      { type: 'remove', pageIndex: 0, index: 0 },
    ])

    expect(await getText(removed)).toBe('New line')
    await expect(
      content.edit({ data }, [{ type: 'setText', pageIndex: 0, index: 0, text: '日本語' }]),
    ).rejects.toMatchObject({ code: 'unsupported' })
  })

  it('finds the exact place of text', async () => {
    const result = await content.getTextRects({ data: await createPdf(['Call 555-1234 now']) }, 0, {
      source: '\\d{3}-\\d{4}',
      flags: 'g',
    })

    expect(result).toMatchObject([{ text: '555-1234' }])
    expect(result[0]!.rects[0]!.x).toBeGreaterThan(80)
  })
})

describe('redaction', () => {
  const area = { x: 45, y: 690, width: 60, height: 30 }

  it('removes text from the file', async () => {
    const data = await createPdf(['Secret public'])
    const { data: redacted, rasterizedPages } = await content.redact(
      { data },
      { areas: [{ pageIndex: 0, rects: [area], overlayText: 'REDACTED' }] },
    )
    const raw = await getRawText(redacted)

    expect(await getRawText(data)).toContain('Secret')
    expect(raw).not.toContain('Secret')
    expect(await getText(redacted)).toContain('public')
    expect(rasterizedPages).toEqual([])
  })

  it('removes hidden descriptions of the text in tagged documents', async () => {
    // As in documents of Word, where each text has an id and sometimes a replacement.
    const tagged = createRawPdf(`
      /Span <</MCID 0 /ActualText (Hidden secret) /Alt (Alternative secret)>> BDC
      BT /F 12 Tf 50 700 Td (Secret) Tj ET EMC
      /P <</MCID 1>> BDC BT /F 12 Tf 50 600 Td (Other) Tj ET EMC
    `)
    const { data } = await content.redact(
      { data: tagged },
      { areas: [{ pageIndex: 0, rects: [area] }] },
    )
    const raw = await getRawText(data)

    expect(await getRawText(tagged)).toContain('Hidden secret')
    expect(raw).not.toMatch(/secret/i)
    expect(await getText(data)).toContain('Other')
  })

  it('removes annotations and fields below the area', async () => {
    const note = annotate({
      type: 'text',
      text: 'Hidden comment',
      rect: { x: 50, y: 700, width: 80, height: 20 },
    })
    const outside = annotate({ type: 'text', text: 'Visible comment' })
    const field = createField({
      name: 'account',
      widgets: [{ id: 'a', pageId: 'main:0', rect: { x: 50, y: 695, width: 50, height: 20 } }],
    })
    const data = await write(await createPdf(['Text']), {
      annotations: { [note.id]: note, [outside.id]: outside },
      fields: { account: field },
      values: { account: 'DE123456' },
    })
    const { data: redacted } = await content.redact(
      { data },
      { areas: [{ pageIndex: 0, rects: [area] }] },
    )
    const raw = await getRawText(redacted)

    expect(raw).not.toContain('Hidden comment')
    expect(raw).not.toContain('DE123456')
    expect(raw).toContain('Visible comment')
  })

  it('turns a page into an image when a drawing would remain', async () => {
    const draw = async (task: (page: NonNullable<ReturnType<PDF['getPage']>>) => void) => {
      const pdf = await PDF.load(await createPdf(['Public']))

      task(pdf.getPage(0)!)

      return pdf.save()
    }
    const areas = [{ pageIndex: 0, rects: [{ x: 200, y: 200, width: 100, height: 100 }] }]
    const chart = await draw((page) =>
      page.drawCircle({ x: 200, y: 200, radius: 60, color: rgb(1, 0, 0) }),
    )
    const table = await draw((page) => {
      page.drawRectangle({
        x: 100,
        y: 100,
        width: 400,
        height: 400,
        borderColor: rgb(0, 0, 0),
        borderWidth: 1,
      })
      page.drawLine({ start: { x: 100, y: 250 }, end: { x: 500, y: 250 } })
      page.drawCircle({ x: 250, y: 250, radius: 20, color: rgb(1, 0, 0) })
    })
    const redact = (data: Uint8Array, rasterize?: 'never' | 'always') =>
      content.redact({ data }, { areas, rasterize })
    const result = await redact(chart)

    expect(result.rasterizedPages).toEqual([0])
    expect((await content.getObjects({ data: result.data }, 0)).map(({ type }) => type)).toEqual([
      'image',
      'path',
    ])

    // The frame and the line that crosses the area stay. The circle inside is gone.
    const kept = await redact(table)

    expect(kept.rasterizedPages).toEqual([])
    expect((await content.getObjects({ data: kept.data }, 0)).map(({ type }) => type)).toEqual([
      'text',
      'path',
      'path',
      'path',
    ])
    expect((await redact(chart, 'never')).rasterizedPages).toEqual([])
    expect((await redact(table, 'always')).rasterizedPages).toEqual([0])
  })

  it('removes the pixels of images', async () => {
    const image = annotate({
      type: 'image',
      image: PNG,
      rect: { x: 200, y: 200, width: 100, height: 50 },
    })
    const data = await write(
      await createPdf(['Text']),
      { annotations: { [image.id]: image } },
      { flattenAnnotations: true },
    )
    const { data: redacted } = await content.redact(
      { data },
      { areas: [{ pageIndex: 0, rects: [{ x: 190, y: 190, width: 120, height: 70 }] }] },
    )
    const pdf = await PDF.load(redacted)
    let pixels = 0

    pdf.getPages()

    for (let objectNumber = 1; objectNumber < 100; objectNumber += 1) {
      const item = pdf.context.registry.getObject({ objectNumber, generation: 0 } as never)

      if (
        item?.type === 'stream' &&
        item.getName('Subtype')?.value === 'Image' &&
        item.getName('ColorSpace')?.value === 'DeviceRGB'
      ) {
        pixels += [...item.getDecodedData()].filter((value) => value === 200).length
      }
    }

    expect(pixels).toBe(0)
  })
})
