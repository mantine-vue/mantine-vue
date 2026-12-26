import { existsSync } from 'node:fs'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { openPdf, setMode } from './pdf-utils'

/**
 * The drawings of annotations on the screen are made by the browser, and those in the file by the
 * package. Compares both, which works on every operating system.
 */
test('the saved file looks like the screen', async ({ page }) => {
  await openPdf(page, 'pdf', { file: 'floor-plan' })

  const share = await page.evaluate(async () => {
    const { controller } = (window as any).pdf
    const [{ id: pageId }] = controller.pageList.value
    const { annotations, output, core, view } = controller

    await annotations.loadAll()
    annotations.remove(annotations.all.value.map(({ id }: any) => id))
    view.setZoom(1)

    const shape = (type: string, x: number, y: number, rest: object = {}) => ({
      type,
      pageId,
      rect: { x, y, width: 90, height: 60 },
      style: { color: '#e03131', strokeWidth: 3 },
      ...rest,
    })
    const line = (x: number, y: number) => [
      [
        { x, y },
        { x: x + 90, y: y + 60 },
      ],
    ]

    annotations.add([
      shape('rectangle', 40, 40, { style: { color: '#1c7ed6', fill: '#ffd43b', strokeWidth: 4 } }),
      shape('ellipse', 160, 40),
      shape('line', 280, 40, {
        paths: line(280, 40),
        style: { color: '#2f9e44', strokeWidth: 3, lineEndings: ['none', 'closedArrow'] },
      }),
      shape('ink', 400, 40, { paths: line(400, 40) }),
      shape('stamp', 40, 130, { text: 'APPROVED', rotation: 20 }),
      shape('text', 160, 130, { text: 'Two\nlines', style: { color: '#212529', fontSize: 16 } }),
      shape('polygon', 280, 130, {
        paths: [
          [
            { x: 280, y: 130 },
            { x: 370, y: 130 },
            { x: 325, y: 190 },
          ],
        ],
      }),
    ])
    await new Promise((resolve) => setTimeout(resolve, 600))
    ;(window as any).box = { x: 20, y: 20, width: 480, height: 200 }

    const saved: Blob = await output.captureArea(0, (window as any).box, { dpi: 72 })
    const place = document.querySelector('[data-page-number="1"]')!.getBoundingClientRect()
    const { box } = await core.file.value.document.getPageInfo(0)

    ;(window as any).saved = await new Promise((resolve) => {
      const reader = new FileReader()

      reader.onload = () => resolve(reader.result)
      reader.readAsDataURL(saved)
    })
    ;(document.activeElement as HTMLElement | null)?.blur()
    annotations.select(null)

    const factor = place.width / box.width

    return { top: (box.height - 220) * factor, left: 20 * factor, factor }
  })

  await page.evaluate((top) => {
    document.querySelector('[data-pdf-viewport]')!.scrollTop = Math.max(0, top - 100)
  }, share.top)
  await page.waitForTimeout(500)

  const place = (await page.locator('[data-page-number="1"]').boundingBox())!
  const screen = await page.screenshot({
    clip: {
      x: place.x + share.left,
      y: place.y + share.top,
      width: 480 * share.factor,
      height: 200 * share.factor,
    },
  })

  const difference = await page.evaluate(
    async (data) => {
      const read = async (source: string) => {
        const image = await createImageBitmap(await (await fetch(source)).blob())
        const canvas = new OffscreenCanvas(480, 200)
        const context = canvas.getContext('2d')!

        context.filter = 'blur(1.5px)'
        context.drawImage(image, 0, 0, 480, 200)

        return context.getImageData(0, 0, 480, 200).data
      }
      const [a, b] = await Promise.all([read(data), read((window as any).saved)])
      let count = 0
      let drawn = 0

      for (let index = 0; index < a.length; index += 4) {
        const distance = [0, 1, 2].reduce(
          (sum, part) => sum + Math.abs(a[index + part]! - b[index + part]!),
          0,
        )

        count += distance > 120 ? 1 : 0
        drawn += a[index]! + a[index + 1]! + a[index + 2]! < 700 ? 1 : 0
      }

      return { wrong: count / (480 * 200), drawn: drawn / (480 * 200) }
    },
    `data:image/png;base64,${screen.toString('base64')}`,
  )

  // Something has to be there, and only edges of lines and letters may be different.
  expect(difference.drawn).toBeGreaterThan(0.05)
  expect(difference.wrong).toBeLessThan(0.015)
})

/**
 * Pictures of the interface. Fonts are different on each operating system, so that a comparison
 * needs pictures from the same one: `yarn test:e2e pdf-visual --update-snapshots`.
 */
const compare = async (page: Page, info: TestInfo, name: string) => {
  const update = info.config.updateSnapshots !== 'missing' && info.config.updateSnapshots !== 'none'

  test.skip(!update && !existsSync(info.snapshotPath(name)), 'No pictures of this system.')
  await expect(page).toHaveScreenshot(name, { maxDiffPixelRatio: 0.01, animations: 'disabled' })
}

for (const [name, params, mode] of [
  ['view', {}, null],
  ['annotate-dark', { scheme: 'dark' }, 'Comment'],
  ['forms-rtl', { dir: 'rtl' }, 'Forms'],
  ['pages', { file: 'report' }, 'Pages'],
] as const) {
  test(`looks the same: ${name}`, async ({ page }, info) => {
    await openPdf(page, 'pdf', params)

    if (mode) {
      await setMode(page, mode)
    }

    await page.mouse.move(0, 0)
    await page.waitForTimeout(800)
    await compare(page, info, `pdf-${name}.png`)
  })
}
