import { expect, type Locator, type Page } from '@playwright/test'

export async function openPdf(page: Page, scenario = 'pdf', params: Record<string, string> = {}) {
  await page.goto(`/?${new URLSearchParams({ scenario, ...params })}`)
  // The server compiles the package when it is opened for the first time.
  await expect(page.locator('.mantine-PdfViewer-root[data-status="ready"]').first()).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.locator('[data-pdf-canvas][data-rendered]').first()).toBeVisible()
}

export const getPdfPage = (page: Page, number = 1) => page.locator(`[data-page-number="${number}"]`)

export const setMode = (page: Page, name: string) =>
  page.locator('.mantine-PdfViewer-toolbar').getByText(name, { exact: true }).click()

export const pickTool = (page: Page, name: string) =>
  page.locator('.mantine-PdfViewer-toolRow').getByRole('button', { name, exact: true }).click()

/** Drags from one point of the window to another one. */
export async function dragBy(page: Page, from: [number, number], to: [number, number], steps = 8) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps })
  await page.mouse.up()
}

/** Box of a text on a page, to click or drag relative to it. */
export async function getTextBox(page: Page, text: string, number = 1) {
  const locator: Locator = getPdfPage(page, number)
    .locator('[data-text-layer] span')
    .filter({ hasText: text })
    .first()

  await expect(locator).toBeAttached()
  await locator.scrollIntoViewIfNeeded()

  return (await locator.boundingBox())!
}

export const getAnnotations = (page: Page, name = 'pdf') =>
  page.evaluate(
    (viewer) =>
      (window as any)[viewer].controller.annotations.all.value
        .filter(({ type }: any) => type !== 'link')
        .map(({ id, type, text, contents, rect, pageId, rotation, replies, status }: any) => ({
          id,
          type,
          text,
          contents,
          rect,
          pageId,
          rotation,
          replies,
          status,
        })),
    name,
  )

/** Writes the document, and reads the new file with PDF.js. */
export const getSaved = (page: Page, options: Record<string, unknown> = {}) =>
  page.evaluate(async (settings) => {
    const { controller } = (window as any).pdf
    const data: Uint8Array = await controller.output.getBytes(settings)
    const document = await controller.core.engine.open({ data: data.slice() })
    const pages: { text: string; annotations: any[]; fields: any[]; rotation: number }[] = []

    for (let index = 0; index < document.pageCount; index += 1) {
      const [{ text }, { annotations, fields }, { rotation }] = await Promise.all([
        document.getText(index),
        document.getAnnotations(index),
        document.getPageInfo(index),
      ])

      pages.push({
        text,
        rotation,
        annotations: annotations.map(({ type, contents, text: own }: any) => ({
          type,
          contents: contents ?? own,
        })),
        fields: fields.map(({ field, value }: any) => ({ name: field.name, value })),
      })
    }

    await document.destroy()

    return { size: data.length, pages }
  }, options)
