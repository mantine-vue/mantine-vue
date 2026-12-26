import { expect, test, type Page } from '@playwright/test'
import { openPdf, setMode } from './pdf-utils'
import { getViolations } from './axe'

const phone = { width: 390, height: 844 }
const desktop = { width: 1280, height: 800 }
const tablet = { width: 1024, height: 720 }

async function expectMatch(page: Page, number: number) {
  const sheet = page.locator('[data-page-number="' + number + '"]')
  const mark = sheet.locator('.mantine-PdfViewer-marks rect[data-active]').first()
  await expect(mark).toBeInViewport({ ratio: 0.9 })
  await expect
    .poll(() =>
      sheet.evaluate((node) => {
        const active = node
          .querySelector('.mantine-PdfViewer-marks rect[data-active]')
          ?.getBoundingClientRect()
        if (!active) return 'missing'
        const viewport = node.closest('[data-pdf-viewport]')!.getBoundingClientRect()
        if (
          active.top < viewport.top ||
          active.bottom > viewport.bottom ||
          active.left < viewport.left ||
          active.right > viewport.right
        )
          return { viewport: viewport.toJSON(), active: active.toJSON() }
        const candidates: object[] = []
        const aligned = [...node.querySelectorAll('[data-text-layer] span')].some((span) => {
          const text = span.firstChild
          if (!text || text.nodeType !== Node.TEXT_NODE) return false
          const index = text.nodeValue!.toLowerCase().indexOf('agreement')
          if (index < 0) return false
          const range = document.createRange()
          range.setStart(text, index)
          range.setEnd(text, index + 9)
          const rect = range.getBoundingClientRect()
          candidates.push(rect.toJSON())
          return (
            Math.abs(active.x - rect.x) < 2 &&
            Math.abs(active.y - rect.y) < 2 &&
            Math.abs(active.width - rect.width) < 2 &&
            Math.abs(active.height - rect.height) < 2
          )
        })
        return aligned || { active: active.toJSON(), candidates }
      }),
    )
    .toBe(true)
}

test('keeps the active search result aligned through resize, zoom and rotation', async ({
  page,
}) => {
  await page.setViewportSize(tablet)
  await openPdf(page)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('searchbox').fill('agreement')
  await page.locator('[data-match="2"]').click()
  await expectMatch(page, 2)
  await page.setViewportSize(phone)
  await expect(page.locator('[data-searching]')).toBeVisible()
  await expectMatch(page, 2)
  await expect(page.getByRole('textbox', { name: 'Page number' })).toHaveValue('2')
  const panel = page.getByRole('complementary', { name: 'Search' })
  await expect
    .poll(async () => (await panel.boundingBox())!.height)
    .toBeLessThan(phone.height * 0.45)
  await page.getByRole('button', { name: /^Zoom:/ }).click()
  await page.getByRole('menuitem', { name: '100%', exact: true }).click()
  await expectMatch(page, 2)
  await page.getByRole('button', { name: 'Next match' }).click()
  await expect(page.getByText('4 of 6')).toBeVisible()
  await expectMatch(page, 2)
  await page.setViewportSize(desktop)
  await page.evaluate(() => (window as any).pdf.controller.view.rotate())
  await expectMatch(page, 2)
})

test('offers labelled touch controls and defers validation until requested', async ({ page }) => {
  await page.setViewportSize(phone)
  await openPdf(page)
  const client = page.locator('[data-forms] input[aria-label="Name of the client"]').first()
  await expect(client).toBeVisible()
  await expect(client).not.toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'Fill in the form' }).click()
  const editor = page.locator('[data-form-editor]')
  const users = editor.getByLabel('Number of users', { exact: true })
  await expect(users).toBeVisible()
  expect((await users.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await users.fill('24')
  await expect(editor.getByLabel('Total per month', { exact: true })).toHaveValue('300.00')
  await editor.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Check the form' }).click()
  await expect(editor.getByRole('textbox', { name: 'Name of the client' })).toHaveAttribute(
    'aria-invalid',
    'true',
  )
  await expect(editor.getByRole('textbox', { name: 'Name of the client' })).toBeFocused()
  await page.getByRole('button', { name: 'Close', exact: true }).first().click()
  await expect(page.locator('[data-forms] input[type=checkbox]').first()).toBeChecked()
})

test('fits tablet tools on one line and exposes the offscreen phone tools', async ({ page }) => {
  await page.setViewportSize(tablet)
  await openPdf(page)
  const toolbar = page.locator('.mantine-PdfViewer-toolbar')
  await expect.poll(async () => (await toolbar.boundingBox())!.height).toBeLessThan(58)
  await toolbar.getByRole('button', { name: 'Mode: View' }).click()
  await page.getByRole('menuitemradio', { name: 'Comment' }).click()
  await page.setViewportSize(phone)
  const row = page.locator('.mantine-PdfViewer-toolRow')
  await page.getByRole('button', { name: 'Show more tools' }).click()
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50)
  await page.getByRole('button', { name: 'Show previous tools' }).click()
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBe(0)
})

test('thumbnails keep visible content across rotate, undo and redo', async ({ page }) => {
  await openPdf(page)
  await setMode(page, 'Pages')
  const check = async () => {
    await expect
      .poll(() =>
        page.locator('[data-organize] canvas').evaluateAll(
          (canvases) =>
            canvases.filter((node) => {
              const canvas = node as HTMLCanvasElement
              if (!canvas.width || !canvas.height) return false
              const pixels = canvas
                .getContext('2d')!
                .getImageData(0, 0, canvas.width, canvas.height).data
              return pixels.some((value, i) => i % 4 === 0 && value < 180 && pixels[i + 3]! > 0)
            }).length,
        ),
      )
      .toBe(4)
  }
  await check()
  await page.getByRole('option', { name: 'Page 2' }).click()
  const preview = page.getByRole('option', { name: 'Page 2' }).locator('canvas')
  // Keep the original canvas mounted until its replacement is ready.
  await preview.evaluate((canvas) => {
    const host = canvas.parentElement!
    new MutationObserver(() => {
      if (!host.querySelector('canvas')) host.dataset.blank = 'true'
    }).observe(host, { childList: true })
  })
  for (const name of ['Rotate right', 'Undo', 'Redo']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect
      .poll(() =>
        preview.evaluate((node) => {
          const rect = node.getBoundingClientRect()
          return rect.width > rect.height
        }),
      )
      .toBe(name !== 'Undo')
    await check()
    await expect(page.locator('[data-organize] [data-blank]')).toHaveCount(0)
  }
})

test('keeps the visible row of previews when the viewer goes offscreen', async ({ page }) => {
  await openPdf(page)
  await setMode(page, 'Pages')
  const previews = page.locator('[data-organize] canvas')
  await expect(previews).toHaveCount(4)
  const viewer = page.locator('.mantine-PdfViewer-root')
  await viewer.evaluate((node: HTMLElement) => {
    node.style.transform = 'translateY(200vh)'
  })
  await expect(viewer).not.toBeInViewport()
  await expect(previews).toHaveCount(4)
  await viewer.evaluate((node: HTMLElement) => {
    node.style.transform = ''
  })
  await expect(previews.first()).toBeInViewport()
})

test('preserves a page number being typed while the document scrolls', async ({ page }) => {
  await openPdf(page)
  const input = page.getByRole('textbox', { name: 'Page number' })
  await input.fill('4')
  await page.evaluate(() => (window as any).pdf.controller.view.goTo(1))
  await expect(page.locator('[data-page-number="2"]')).toBeInViewport()
  await expect(input).toHaveValue('4')
  await input.press('Enter')
  await expect(page.locator('[data-page-number="4"]')).toBeInViewport()
})

test('keeps search options when switching between phone and tablet layouts', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await openPdf(page)
  const toolbar = page.locator('.mantine-PdfViewer-toolbar')
  await expect.poll(() => toolbar.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('button', { name: 'Search options' }).click()
  await expect(page.getByRole('button', { name: 'Check the form' })).toBeInViewport({ ratio: 1 })
  const exactCase = page.getByRole('checkbox', { name: 'Match case' })
  await exactCase.check()
  await page.getByRole('searchbox').fill('AGREEMENT')
  await expect(
    page.getByRole('search').getByText('Nothing was found.', { exact: true }),
  ).toBeVisible()
  await page.setViewportSize(tablet)
  await expect(exactCase).toBeChecked()
  await exactCase.uncheck()
  await expect(page.getByText('1 of 6')).toBeVisible()
})

test('compact form and search panels pass automated accessibility checks', async ({ page }) => {
  await page.setViewportSize(phone)
  await openPdf(page)
  await page.getByRole('button', { name: 'Fill in the form' }).click()
  await expect(page.locator('[data-form-editor]')).toBeVisible()
  expect(await getViolations(page)).toEqual([])
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByRole('searchbox')).toBeVisible()
  expect(await getViolations(page)).toEqual([])
})
