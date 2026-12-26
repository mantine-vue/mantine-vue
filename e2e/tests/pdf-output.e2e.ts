import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import {
  dragBy,
  getAnnotations,
  getPdfPage,
  getSaved,
  openPdf,
  pickTool,
  setMode,
} from './pdf-utils'

const errors: string[] = []

test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', (error) => errors.push(String(error)))
})
test.afterEach(() => expect(errors).toEqual([]))

/** A document with one layer that is visible, and one that is not. */
function createLayers() {
  const drawing =
    '/OC /A BDC 1 0 0 rg 50 50 100 100 re f EMC /OC /B BDC 0 0 1 rg 200 50 100 100 re f EMC'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [5 0 R 6 0 R] /D << /Order [5 0 R 6 0 R] /OFF [6 0 R] >> >> >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Contents 4 0 R /Resources << /Properties << /A 5 0 R /B 6 0 R >> >> >>',
    `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`,
    '<< /Type /OCG /Name (Walls) >>',
    '<< /Type /OCG /Name (Wiring) >>',
  ]
  let file = '%PDF-1.7\n'
  const offsets = objects.map((object, index) => {
    const offset = file.length

    file += `${index + 1} 0 obj\n${object}\nendobj\n`

    return offset
  })
  const start = file.length

  file += `xref\n0 7\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}`

  return `${file}trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`
}

/** Color of a point of the drawing of the first page, as a share of its size. */
const getColor = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([left, top]) => {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-page-number="1"] canvas')!
      const { data } = canvas
        .getContext('2d')!
        .getImageData(Math.round(canvas.width * left!), Math.round(canvas.height * top!), 1, 1)

      return [...data.slice(0, 3)]
    },
    [x, y],
  )

test('downloads the changed document', async ({ page }) => {
  await openPdf(page)
  await page.getByLabel('Name of the client').fill('Contoso')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download', exact: true }).click(),
  ])

  expect(download.suggestedFilename()).toBe('agreement.pdf')
  expect((await readFile(await download.path())).subarray(0, 5).toString()).toBe('%PDF-')
  expect(await page.evaluate(() => (window as any).pdf.controller.isDirty.value)).toBe(false)
})

test('prints the chosen pages', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      const images = [...document.images]

      ;(window.top as any).printed = {
        count: images.length,
        drawn: images.every(({ naturalWidth }) => naturalWidth > 1000),
        css: document.querySelector('style')?.textContent,
      }
    }
  })
  await openPdf(page)
  await page.getByRole('button', { name: 'Print', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByRole('radio', { name: 'Selected pages' }).check()
  await dialog.getByRole('textbox', { name: 'Selected pages' }).fill('2-3')
  await dialog.getByRole('button', { name: 'Print' }).click()
  await page.waitForFunction(() => (window as any).printed)

  const printed = await page.evaluate(() => (window as any).printed)

  expect(printed).toMatchObject({ count: 2, drawn: true })
  expect(printed.css).toContain('size: 595')
})

test('exports pages as images', async ({ page }) => {
  await openPdf(page)

  const images = await page.evaluate(async () => {
    const { controller } = (window as any).pdf
    const result = await controller.output.exportImages({
      range: '1, 4',
      dpi: 144,
      type: 'image/jpeg',
    })

    return Promise.all(
      result.map(async (item: any) => {
        const blob: Blob = item.blob ?? item
        const { width, height } = await createImageBitmap(blob)

        return { type: blob.type, width, height }
      }),
    )
  })

  expect(images).toHaveLength(2)
  images.forEach(({ type, width, height }) => {
    expect(type).toBe('image/jpeg')
    expect(Math.abs(width - 1190)).toBeLessThan(3)
    expect(Math.abs(height - 1684)).toBeLessThan(3)
  })
})

test('copies an area as an image', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openPdf(page)
  await page.evaluate(() => (window as any).pdf.ui.setTool('snapshot'))

  const box = (await getPdfPage(page).boundingBox())!

  await dragBy(page, [box.x + 40, box.y + 40], [box.x + 240, box.y + 140])
  await expect(page.getByText('The image was copied.')).toBeVisible()

  const size = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const { width, height } = await createImageBitmap(await item!.getType('image/png'))

    return width / height
  })

  expect(size).toBeCloseTo(2, 1)
})

test('crops all pages', async ({ page }) => {
  await openPdf(page)
  await setMode(page, 'Edit')
  await pickTool(page, 'Crop')
  await page.getByRole('button', { name: 'Apply to all pages' }).click()

  const sizes = await page.evaluate(async () => {
    const { controller } = (window as any).pdf
    const data = await controller.output.getBytes()
    const document = await controller.core.engine.open({ data })

    return Promise.all([0, 3].map((index) => document.getPageInfo(index)))
  })

  sizes.forEach(({ box: { width, height } }: any) => {
    expect(width).toBeCloseTo(595 * 0.9, -1)
    expect(height).toBeCloseTo(842 * 0.9, -1)
  })
})

test('adds a watermark and page numbers', async ({ page }) => {
  await openPdf(page)
  await setMode(page, 'Pages')
  await page.getByRole('button', { name: 'Watermark, header and footer' }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByRole('button', { name: '+ Watermark' }).click()
  await dialog.getByRole('textbox', { name: 'Text', exact: true }).fill('Secret copy')
  await dialog.getByRole('button', { name: '+ Page numbers' }).click()
  await dialog.getByRole('textbox', { name: 'Text', exact: true }).fill('Page {page} of {pages}')
  await dialog.getByRole('textbox', { name: /^Pages/ }).fill('2-4')
  await dialog.getByRole('button', { name: 'Done' }).click()

  const { pages } = await getSaved(page)

  expect(pages[0]!.text).toContain('Secret copy')
  expect(pages[0]!.text).not.toContain('Page 1 of 4')
  expect(pages[1]!.text).toContain('Page 2 of 4')
})

test('protects a document with a password, and asks for it', async ({ page }) => {
  await openPdf(page)
  await setMode(page, 'Protect')
  await page.getByRole('button', { name: 'Password and permissions' }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('Password to open the document').fill('test-password')
  await dialog.getByRole('button', { name: 'Protect', exact: true }).click()
  await expect(page.getByText('The document will be saved with a password.')).toBeVisible()
  await page.evaluate(async () => {
    const { controller } = (window as any).pdf

    void controller.open(await controller.output.getBytes())
  })
  await expect(page.getByText('Enter the password to open it.')).toBeVisible()

  const input = page.getByRole('textbox', { name: 'Password', exact: true })

  await input.fill('wrong')
  await input.press('Enter')
  await expect(page.getByText('This password is not correct.')).toBeVisible()
  await input.fill('test-password')
  await input.press('Enter')
  await expect(page.getByLabel('Name of the client')).toBeVisible()
})

test('adds, downloads and removes an attachment', async ({ page }) => {
  await openPdf(page)
  await page.getByRole('button', { name: 'Sidebar' }).click()
  await page.getByRole('button', { name: 'Attachments' }).click()

  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Attach a file' }).click(),
  ])

  await chooser.setFiles({ name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from('a;b') })
  await expect(page.getByText('data.csv')).toBeVisible()
  // The file has to contain it, and not only the list.
  await page.evaluate(async () => {
    const { controller } = (window as any).pdf

    await controller.open(await controller.output.getBytes())
  })

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download data.csv' }).click(),
  ])

  expect(await readFile(await download.path(), 'utf8')).toBe('a;b')
  await page.getByRole('button', { name: 'Delete: data.csv' }).click()
  await expect(page.getByText('This document has no attachments.')).toBeVisible()
})

test('shows and hides layers', async ({ page }) => {
  await page.route('**/layers.pdf', (route) =>
    route.fulfill({ contentType: 'application/pdf', body: createLayers() }),
  )
  await openPdf(page, 'pdf', { url: '/layers.pdf' })
  await page.getByRole('button', { name: 'Sidebar' }).click()
  await page.getByRole('button', { name: 'Layers' }).click()
  await expect.poll(() => getColor(page, 0.25, 0.5)).toEqual([255, 0, 0])
  expect(await getColor(page, 0.62, 0.5)).toEqual([255, 255, 255])
  await expect(page.getByLabel('Wiring')).not.toBeChecked()
  await page.getByLabel('Wiring').check()
  await page.getByLabel('Walls').uncheck()
  await expect.poll(() => getColor(page, 0.62, 0.5)).toEqual([0, 0, 255])
  await expect.poll(() => getColor(page, 0.25, 0.5)).toEqual([255, 255, 255])

  // Exported and printed pages look like the ones on the screen.
  const colors = await page.evaluate(async () => {
    const [{ blob }] = await (window as any).pdf.controller.output.exportImages({ dpi: 72 })
    const image = await createImageBitmap(blob)
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext('2d')!

    context.drawImage(image, 0, 0)

    return [100, 250].map((x) => [...context.getImageData(x, 100, 1, 1).data.slice(0, 3)])
  })

  expect(colors).toEqual([
    [255, 255, 255],
    [0, 0, 255],
  ])
})

test('asks before a link opens', async ({ page, context }) => {
  await context.route('https://mantine-vue.dev/**', (route) => route.fulfill({ body: 'ok' }))
  await openPdf(page)

  const link = page.getByRole('link', { name: /mantine-vue\.dev/ }).first()

  await link.scrollIntoViewIfNeeded()
  await link.click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.getByText('https://mantine-vue.dev')).toBeVisible()

  const [opened] = await Promise.all([
    context.waitForEvent('page'),
    dialog.getByRole('button').last().click(),
  ])

  expect(opened.url()).toContain('mantine-vue.dev')
})

test('fills the screen', async ({ page }) => {
  await openPdf(page)
  await page.evaluate(() => (window as any).pdf.toggleFullscreen())
  await expect(page.locator('.mantine-PdfViewer-root[data-fullscreen]')).toBeVisible()
  // Menus have to be visible in it as well.
  await page.getByRole('button', { name: 'More actions', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Export pages as images' })).toBeInViewport()
  await page.keyboard.press('Escape')
  await page.evaluate(() => (window as any).pdf.toggleFullscreen())
  await expect(page.locator('.mantine-PdfViewer-root[data-fullscreen]')).toHaveCount(0)
})

test('reduces the size of images', async ({ page }) => {
  await openPdf(page)

  const [before, after] = await page.evaluate(async () => {
    const { controller } = (window as any).pdf
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!

    canvas.width = canvas.height = 2400

    for (let index = 0; index < 20_000; index += 1) {
      context.fillStyle = `hsl(${index % 360} 80% 50%)`
      context.fillRect((index * 97) % 2400, (index * 53) % 2400, 40, 40)
    }

    const image = await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 1),
    )

    await controller.pages.insertImages([image])

    const full = await controller.output.getBytes()
    const small = await controller.output.getBytes({
      optimize: { maxImageSize: 800, imageQuality: 0.6 },
    })

    return [full.length, small.length]
  })

  expect(after).toBeLessThan(before! / 4)
})

test('writes in a worker', async ({ page }) => {
  await openPdf(page, 'pdfWorker')
  await page.getByLabel('Name of the client').fill('Wörker 日本')

  // A dedicated worker of ours has to run next to the one of PDF.js.
  const { pages } = await getSaved(page)

  expect(page.workers().some((worker) => worker.url().includes('pdf.worker.ts'))).toBe(true)
  expect(pages[0]!.fields.find(({ name }) => name === 'client')?.value).toBe('Wörker 日本')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true })

  test('works with a finger', async ({ page }) => {
    await openPdf(page)

    const zoom = () => page.evaluate(() => (window as any).pdf.controller.view.zoomFactor.value)
    const before = await zoom()
    const session = await page.context().newCDPSession(page)
    const touch = (type: string, points: [number, number][]) =>
      session.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })

    await touch('touchStart', [
      [170, 400],
      [220, 400],
    ])

    for (let step = 1; step <= 8; step += 1) {
      await touch('touchMove', [
        [170 - step * 8, 400],
        [220 + step * 8, 400],
      ])
    }

    await touch('touchEnd', [])
    await expect.poll(zoom).toBeGreaterThan(before * 1.5)

    await page.evaluate(() => {
      const { controller, ui } = (window as any).pdf

      controller.view.setZoom('page-width')
      ui.setMode?.('annotate')
      ui.mode.value = 'annotate'
      ui.setTool('ink')
    })
    await touch('touchStart', [[120, 420]])

    for (let step = 1; step <= 8; step += 1) {
      await touch('touchMove', [[120 + step * 10, 420 + step * 5]])
    }

    await touch('touchEnd', [])
    await expect
      .poll(async () => (await getAnnotations(page)).map(({ type }: any) => type))
      .toEqual(['ink'])
  })

  test('has everything in reach', async ({ page }) => {
    await openPdf(page)

    const root = page.locator('.mantine-PdfViewer-root')

    expect(await root.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
    await page.getByRole('button', { name: 'More' }).click()
    await expect(page.getByRole('menuitem', { name: 'Print' })).toBeVisible()
    await page.getByRole('menuitem', { name: 'Comments', exact: true }).click()
    await expect(page.getByText('There are no comments yet.')).toBeVisible()
  })
})
