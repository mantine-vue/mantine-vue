import { expect, test, type Page } from '@playwright/test'
import { getViolations } from './axe'
import { openPdf, pickTool, setMode } from './pdf-utils'

const setPanel = (page: Page, panel: string) =>
  page.evaluate((value) => {
    ;(window as any).pdf.ui.panel.value = value
  }, panel)

for (const scheme of ['light', 'dark']) {
  test(`modes and panels, ${scheme}`, async ({ page }) => {
    await openPdf(page, 'pdf', { scheme })
    await page.getByRole('button', { name: 'Sidebar' }).click()
    expect(await getViolations(page), 'pages').toEqual([])
    await page.getByRole('button', { name: 'Bookmarks' }).click()
    expect(await getViolations(page), 'bookmarks').toEqual([])

    for (const mode of ['Comment', 'Forms', 'Edit', 'Pages', 'Sign', 'Protect']) {
      await setMode(page, mode)
      await page.waitForTimeout(300)
      expect(await getViolations(page), mode).toEqual([])
    }

    await setMode(page, 'Comment')

    for (const panel of ['search', 'comments', 'properties', 'fields']) {
      await setPanel(page, panel)
      await page.waitForTimeout(150)
      expect(await getViolations(page), panel).toEqual([])
    }
  })

  test(`dialogs, ${scheme}`, async ({ page }) => {
    await openPdf(page, 'pdf', { scheme })

    for (const [mode, buttons] of Object.entries({
      Comment: ['Stamp'],
      Edit: ['Watermark, header and footer', 'Document properties'],
      Sign: ['Your signature', 'Sign with a certificate'],
      Protect: ['Search and redact', 'Password and permissions'],
    })) {
      await setMode(page, mode)

      for (const button of buttons) {
        await pickTool(page, button)
        await expect(page.getByRole('dialog')).toBeVisible()
        expect(await getViolations(page), button).toEqual([])
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)
      }
    }
  })

  test(`compare, pages and tabs, ${scheme}`, async ({ page }) => {
    await page.goto(`/?scenario=pdfCompare&scheme=${scheme}`)
    await expect(page.getByText('4 changes')).toBeVisible()
    expect(await getViolations(page), 'compare').toEqual([])
    await openPdf(page, 'pdfWorkspace', { scheme })
    expect(await getViolations(page), 'workspace').toEqual([])
    await page.goto(`/?scenario=pdfPages&scheme=${scheme}`)
    await expect(page.locator('[data-rendered]').first()).toBeVisible()
    expect(await getViolations(page), 'pages').toEqual([])
  })
}
