import { randomBytes } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { openPdf } from './pdf-utils'

/*
 * Budgets are generous, so that a busy machine does not fail them. They are there to notice when
 * something starts to grow with the size of the document.
 */

test.describe.configure({ mode: 'default' })

/** PDF with one line of text on each page, and an image that cannot be compressed. */
function createLargePdf(pageCount: number, imageSize = 0) {
  const objects: Buffer[] = []
  const add = (content: string | Buffer) => objects.push(Buffer.from(content))
  const perPage = imageSize ? 3 : 2
  const ids = Array.from({ length: pageCount }, (_, index) => 4 + index * perPage)

  add('<< /Type /Catalog /Pages 2 0 R >>')
  add(`<< /Type /Pages /Count ${pageCount} /Kids [${ids.map((id) => `${id} 0 R`).join(' ')}] >>`)
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  ids.forEach((id, index) => {
    const text = `BT /F1 18 Tf 60 740 Td (Page ${index + 1} of a long document) Tj ET${imageSize ? ' q 480 0 0 480 60 200 cm /I Do Q' : ''}`

    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents ${id + 1} 0 R /Resources << /Font << /F1 3 0 R >>${imageSize ? ` /XObject << /I ${id + 2} 0 R >>` : ''} >> >>`,
    )
    add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`)

    if (imageSize) {
      const pixels = randomBytes(imageSize * imageSize * 3)

      add(
        Buffer.concat([
          Buffer.from(
            `<< /Type /XObject /Subtype /Image /Width ${imageSize} /Height ${imageSize} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${pixels.length} >>\nstream\n`,
          ),
          pixels,
          Buffer.from('\nendstream'),
        ]),
      )
    }
  })

  const parts: Buffer[] = [Buffer.from('%PDF-1.7\n')]
  const offsets: number[] = []
  let length = parts[0]!.length

  objects.forEach((content, index) => {
    const part = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      content,
      Buffer.from('\nendobj\n'),
    ])

    offsets.push(length)
    parts.push(part)
    length += part.length
  })
  parts.push(
    Buffer.from(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF`,
    ),
  )

  return Buffer.concat(parts)
}

/** Serves a file as a web server does. Counts the parts that were requested. */
async function serve(page: Page, data: Buffer, ranges = true) {
  const sent = { bytes: 0, requests: 0 }

  await page.route('**/pdf/large.pdf', async (route) => {
    const range = /bytes=(\d+)-(\d+)?/.exec(route.request().headers().range ?? '')
    const headers: Record<string, string> = {
      'Content-Type': 'application/pdf',
      ...(ranges ? { 'Accept-Ranges': 'bytes' } : undefined),
    }

    sent.requests += 1

    if (range && ranges) {
      const start = Number(range[1])
      const end = Math.min(data.length - 1, Number(range[2] ?? data.length - 1))
      const body = data.subarray(start, end + 1)

      sent.bytes += body.length
      await route.fulfill({
        status: 206,
        headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${data.length}` },
        body,
      })
    } else {
      // PDF.js stops this request as soon as it knows that it can ask for parts.
      await route.fulfill({ status: 200, headers, body: data })
    }
  })

  return sent
}

const note = (type: string, description: unknown) =>
  test.info().annotations.push({ type, description: String(description) })

test('opens 2,000 pages with a small document', async ({ page }) => {
  await serve(page, createLargePdf(2000))

  const startedAt = Date.now()

  await openPdf(page, 'pdf', { url: '/pdf/large.pdf' })
  note('visible after ms', Date.now() - startedAt)

  const count = async () => ({
    pages: await page.locator('[data-page-number]').count(),
    elements: await page.evaluate(() => document.querySelectorAll('*').length),
  })
  const before = await count()

  note('elements', before.elements)
  expect(before.pages).toBeLessThan(6)
  expect(before.elements).toBeLessThan(1500)

  // The last page is as fast as the first one.
  const jumpedAt = Date.now()

  await page.evaluate(() => (window as any).pdf.controller.view.goTo(1999))
  await expect(page.locator('[data-page-number="2000"] [data-rendered]')).toBeAttached()
  note('jump ms', Date.now() - jumpedAt)
  expect(Date.now() - jumpedAt).toBeLessThan(3000)
  expect((await count()).elements).toBeLessThan(1500)
})

test('keeps up while scrolling', async ({ page }) => {
  await serve(page, createLargePdf(500))
  await openPdf(page, 'pdf', { url: '/pdf/large.pdf' })

  const frames = await page.evaluate(async () => {
    const viewport = document.querySelector('[data-pdf-viewport]')!
    const times: number[] = []
    let previous = performance.now()

    for (let step = 0; step < 90; step += 1) {
      await new Promise(requestAnimationFrame)

      const now = performance.now()

      times.push(now - previous)
      previous = now
      viewport.scrollTop += 180
    }

    return times.sort((a, b) => a - b)
  })
  const median = frames[Math.floor(frames.length / 2)]!

  note('median frame ms', median.toFixed(1))
  note('95 % of frames below ms', frames[Math.floor(frames.length * 0.95)]!.toFixed(1))
  expect(median).toBeLessThan(40)
})

test('finds text on 2,000 pages', async ({ page }) => {
  await serve(page, createLargePdf(2000))
  await openPdf(page, 'pdf', { url: '/pdf/large.pdf' })

  const result = await page.evaluate(async () => {
    const { search } = (window as any).pdf.controller
    const startedAt = performance.now()

    await search.run('long document')

    return { ms: performance.now() - startedAt, count: search.matches.value.length }
  })

  note('search ms', result.ms.toFixed())
  expect(result.count).toBe(2000)
  expect(result.ms).toBeLessThan(15_000)
})

test('releases the memory of pages with large pictures', async ({ page }) => {
  await serve(page, createLargePdf(40, 600))
  await openPdf(page, 'pdf', { url: '/pdf/large.pdf' })

  for (let index = 0; index < 40; index += 4) {
    await page.evaluate((target) => (window as any).pdf.controller.view.goTo(target), index)
    await expect(page.locator(`[data-page-number="${index + 1}"] [data-rendered]`)).toBeAttached()
  }

  const pixels = await page.evaluate(() =>
    [...document.querySelectorAll('canvas')].reduce(
      (sum, { width, height }) => sum + width * height,
      0,
    ),
  )

  note('megapixels in use', (pixels / 1e6).toFixed(1))
  expect(pixels).toBeLessThan(40e6)
})

test('only loads the parts of a file that are needed', async ({ page }) => {
  const data = createLargePdf(60, 400)
  const sent = await serve(page, data)

  await openPdf(page, 'pdf', { url: '/pdf/large.pdf', range: 'true' })
  await page.waitForTimeout(500)
  note('loaded', `${(sent.bytes / 1e6).toFixed(1)} of ${(data.length / 1e6).toFixed(1)} MB`)
  expect(sent.requests).toBeGreaterThan(1)
  expect(sent.bytes).toBeLessThan(data.length / 2)
})
