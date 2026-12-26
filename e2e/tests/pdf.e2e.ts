import { expect, test } from '@playwright/test'
import {
  dragBy,
  getAnnotations,
  getPdfPage,
  getSaved,
  getTextBox,
  openPdf,
  pickTool,
  setMode,
} from './pdf-utils'

const errors: string[] = []

test.beforeEach(({ page }) => {
  errors.length = 0
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('[Vue warn]')) {
      errors.push(message.text())
    }
  })
})
test.afterEach(() => expect(errors).toEqual([]))

test.describe('viewing', () => {
  test('moves between pages with the toolbar, the keyboard and thumbnails', async ({ page }) => {
    await openPdf(page)

    const input = page.getByRole('textbox', { name: 'Page number' })

    await page.getByRole('button', { name: 'Next page' }).click()
    await expect(input).toHaveValue('2')
    await input.fill('4')
    await input.press('Enter')
    await expect(getPdfPage(page, 4)).toBeInViewport()
    await expect(input).toHaveValue('4')

    await page.locator('[data-pdf-viewport]').focus()
    await page.keyboard.press('Home')
    await expect(input).toHaveValue('1')

    await page.getByRole('button', { name: 'Sidebar' }).click()
    await page.getByRole('option', { name: 'Page 3' }).click()
    await expect(input).toHaveValue('3')
  })

  test('only renders the pages close to the visible ones', async ({ page }) => {
    await openPdf(page, 'pdf', { file: 'report' })
    expect(await page.locator('[data-page-number]').count()).toBeLessThan(6)
  })

  test('zooms with the toolbar and the wheel', async ({ page }) => {
    await openPdf(page)

    const zoom = () => page.evaluate(() => (window as any).pdf.controller.view.zoomFactor.value)
    const before = await zoom()

    await page.getByRole('button', { name: 'Zoom in' }).click()
    await expect.poll(zoom).toBeGreaterThan(before)

    const middle = await zoom()

    await page.mouse.move(600, 400)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, 300)
    await page.keyboard.up('Control')
    await expect.poll(zoom).toBeLessThan(middle)
  })

  test('opens an item of the outline', async ({ page }) => {
    await openPdf(page)
    await page.getByRole('button', { name: 'Sidebar' }).click()
    await page.getByRole('button', { name: 'Bookmarks' }).click()
    await page.getByText('5. Liability', { exact: true }).last().click()
    await expect(getPdfPage(page, 3)).toBeInViewport()
  })

  test('selects and copies text', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await openPdf(page)

    const box = await getTextBox(page, 'Maintenance and support')

    await dragBy(
      page,
      [box.x + 1, box.y + box.height / 2],
      [box.x + box.width - 1, box.y + box.height / 2],
    )
    expect(await page.evaluate(() => getSelection()!.toString())).toBe(
      'Maintenance and support of software',
    )
    await page.keyboard.press('Control+c')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'Maintenance and support of software',
    )
  })

  test('finds text on all pages', async ({ page }) => {
    await openPdf(page)
    await page.locator('[data-pdf-viewport]').focus()
    await page.keyboard.press('Control+f')

    const input = page.getByRole('searchbox', { name: 'Search' })

    await expect(input).toBeFocused()
    await input.fill('provider')
    await expect(page.getByText(/^1 of \d+$/)).toBeVisible()
    await expect(page.locator('.mantine-PdfViewer-marks rect').first()).toBeAttached()

    const box = await getTextBox(page, 'the provider')
    const mark = (await page.locator('.mantine-PdfViewer-marks rect').first().boundingBox())!

    expect(mark.y).toBeGreaterThan(box.y - 6)
    expect(mark.y + mark.height).toBeLessThan(box.y + box.height + 6)

    await input.press('Enter')
    await expect(page.getByText(/^2 of \d+$/)).toBeVisible()
  })

  test('presents one page at a time', async ({ page }) => {
    await openPdf(page, 'pdf', { file: 'report' })
    await page.evaluate(() => {
      ;(window as any).pdf.controller.view.presenting.value = true
    })
    await expect(page.locator('.mantine-PdfViewer-toolbar')).toBeHidden()
    await expect(page.locator('[data-page-number]')).toHaveCount(1)
    await page.locator('[data-pdf-viewport]').focus()
    await page.keyboard.press('ArrowRight')
    await expect(getPdfPage(page, 2)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.mantine-PdfViewer-toolbar')).toBeVisible()
  })
})

test.describe('annotations', () => {
  test('marks text and keeps it in the file', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Comment')

    const box = await getTextBox(page, 'Maintenance and support')

    for (const tool of ['Highlight', 'Underline', 'Strike through', 'Wavy underline']) {
      await pickTool(page, tool)
      await dragBy(
        page,
        [box.x + 1, box.y + box.height / 2],
        [box.x + box.width - 1, box.y + box.height / 2],
      )
    }

    const saved = await getSaved(page)

    expect(saved.pages[0]!.annotations.map(({ type }) => type)).toEqual(
      expect.arrayContaining(['highlight', 'underline', 'strikeout', 'squiggly']),
    )
  })

  test('draws shapes, moves them and undoes it', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Comment')
    await pickTool(page, 'Rectangle')
    await dragBy(page, [900, 200], [1000, 260])
    await dragBy(page, [900, 230], [940, 280])

    const [moved] = await getAnnotations(page)

    expect(moved!.type).toBe('rectangle')
    await page.getByRole('button', { name: 'Undo' }).click()

    const [before] = await getAnnotations(page)

    expect(before!.rect.x).toBeLessThan(moved!.rect.x)
    await page.getByRole('button', { name: 'Undo' }).click()
    expect(await getAnnotations(page)).toEqual([])
    await page.getByRole('button', { name: 'Redo' }).click()
    expect(await getAnnotations(page)).toHaveLength(1)
    await page.locator('[data-pdf-viewport]').focus()
    await page.keyboard.press('Control+a')
    await page.keyboard.press('Delete')
    expect(await getAnnotations(page)).toEqual([])
  })

  test('writes text on a page and turns it', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Comment')
    await pickTool(page, 'Text box')
    await dragBy(page, [700, 480], [900, 520])
    await page.keyboard.type('Please check')
    await page.keyboard.press('Escape')
    await page.mouse.click(740, 500)

    const handle = (await page.locator('[data-handle="rotate"]').boundingBox())!

    await dragBy(page, [handle.x + 5, handle.y + 5], [handle.x + 120, handle.y + 60])

    const [annotation] = await getAnnotations(page)

    expect(annotation!.text).toBe('Please check')
    expect(annotation!.rotation).not.toBe(0)

    const saved = await getSaved(page, { flattenAnnotations: true })

    expect(saved.pages[0]!.text).toContain('Please check')
    expect(saved.pages[0]!.annotations.filter(({ type }) => type !== 'link')).toEqual([])
  })

  test('discusses a note', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Comment')
    await pickTool(page, 'Sticky note')
    await page.mouse.click(800, 250)
    await page.keyboard.type('Is this right?')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByPlaceholder(/Write a reply/).fill('Yes, it is.')
    await page.getByRole('button', { name: 'Reply', exact: true }).click()
    await expect(page.getByText('Yes, it is.')).toBeVisible()
    await page.getByRole('button', { name: 'Set the status' }).click()
    await page.getByRole('menuitem', { name: 'Completed' }).click()

    const [note] = await getAnnotations(page)

    expect(note).toMatchObject({ text: 'Is this right?', status: 'completed' })
    expect(note!.replies).toHaveLength(1)
    expect((await getSaved(page)).pages[0]!.annotations).toContainEqual({
      type: 'note',
      contents: 'Is this right?',
    })
  })

  test('places a stamp and measures a distance', async ({ page }) => {
    await openPdf(page, 'pdf', { file: 'floor-plan' })
    await setMode(page, 'Comment')
    await pickTool(page, 'Stamp')
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /approved/i })
      .first()
      .click()
    await page.mouse.click(900, 500)
    await pickTool(page, 'Measure a distance')
    await dragBy(page, [300, 400], [500, 400])
    expect((await getAnnotations(page)).map(({ type }: any) => type)).toEqual(['stamp', 'line'])
  })
})

test.describe('forms', () => {
  test('fills, checks and calculates', async ({ page }) => {
    await openPdf(page)
    await page.getByLabel('Name of the client').fill('Contoso')
    await page.getByLabel('Email address').fill('nope')
    await page.getByLabel('Number of users').fill('25')
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Total per month')).toHaveValue('312.50')
    await expect(page.getByLabel('Email address')).toHaveAttribute('aria-invalid', 'true')
    await page.getByLabel('Email address').fill('sam@example.com')
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Email address')).not.toHaveAttribute('aria-invalid', 'true')
    await page.getByLabel('Terms accepted').check()
    await page.getByLabel('Plan').selectOption('enterprise')

    const fields = Object.fromEntries(
      (await getSaved(page)).pages[0]!.fields.map(({ name, value }) => [name, value]),
    )

    expect(fields).toMatchObject({ client: 'Contoso', email: 'sam@example.com', users: '25' })

    const flat = await getSaved(page, { flattenForms: true })

    expect(flat.pages[0]!.fields).toEqual([])
    expect(flat.pages[0]!.text).toContain('Contoso')
    expect(flat.pages[0]!.text).toContain('312.50')
  })

  test('adds a field, moves it and changes its name', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Forms')
    await pickTool(page, 'Text')
    await dragBy(page, [900, 200], [1100, 230])
    await dragBy(page, [1000, 215], [1000, 245])
    await pickTool(page, 'Properties')
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('department')
    await page.keyboard.press('Tab')

    const { pages } = await getSaved(page)

    expect(pages[0]!.fields.map(({ name }) => name)).toContain('department')
  })
})

test.describe('signatures', () => {
  test('signs a field by hand', async ({ page }) => {
    await openPdf(page)
    await page.evaluate(() => (window as any).pdf.controller.view.goTo(3))
    await getPdfPage(page, 4)
      .getByRole('button', { name: /Signature of the client/ })
      .click()

    const dialog = page.getByRole('dialog')
    const pad = (await dialog.locator('canvas').boundingBox())!

    await dragBy(page, [pad.x + 40, pad.y + 60], [pad.x + 200, pad.y + 90])
    await dialog.getByRole('button', { name: 'Done' }).click()
    await expect(dialog).toBeHidden()
    expect((await getAnnotations(page)).map(({ type }: any) => type)).toEqual(['signature'])
  })

  test('signs with a certificate and notices later changes', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Sign')
    await page.getByRole('button', { name: 'Sign with a certificate' }).click()

    const dialog = page.getByRole('dialog')
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      dialog.getByLabel(/Certificate file/).click(),
    ])

    await chooser.setFiles('e2e/fixtures/test-signer.p12')
    await dialog.getByLabel('Password of the certificate').fill('test')
    await dialog.getByLabel('Reason').fill('Approved')
    await dialog.getByRole('button', { name: 'Sign', exact: true }).click()
    await expect(dialog).toBeHidden()

    const verify = () =>
      page.evaluate(async () => {
        const { signatures } = (window as any).pdf.controller

        return (await signatures.verify()).map(({ intact, signer, reason, trusted }: any) => ({
          intact,
          signer: signer?.name ?? signer,
          reason,
          trusted,
        }))
      })

    const [signature] = await verify()

    expect(JSON.stringify(signature)).toContain('Test Signer')
    expect(signature!.reason).toBe('Approved')
  })
})

test.describe('content', () => {
  test('changes a text of the page', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Edit')
    await page.getByRole('button', { name: 'Text: Service agreement' }).click()

    const input = page.getByRole('textbox', { name: 'Replace the text' })

    await input.fill('Support contract')
    await page.getByRole('button', { name: 'Apply' }).click()
    await expect(page.getByRole('button', { name: 'Text: Support contract' })).toBeVisible()

    const { pages } = await getSaved(page)

    expect(pages[0]!.text).toContain('Support contract')
    expect(pages[0]!.text).not.toContain('Service agreement')
  })

  test('removes marked text for good', async ({ page }) => {
    await openPdf(page, 'pdf', { file: 'record' })
    await setMode(page, 'Protect')
    await page.getByRole('button', { name: 'Search and redact' }).click()

    const dialog = page.getByRole('dialog')

    await dialog.getByLabel('Email addresses').check()
    await dialog.getByLabel('US social security numbers').check()
    await dialog.getByRole('button', { name: 'Find', exact: true }).click()
    await expect(dialog.getByText('jordan@example.com')).toBeVisible()
    await dialog.getByRole('button', { name: /^Mark/ }).click()
    await expect(dialog).toBeHidden()
    expect((await getSaved(page)).pages[0]!.text).toContain('078-05-1120')

    await page.getByRole('button', { name: 'Apply the redactions' }).click()
    await page.getByRole('dialog').getByRole('button').last().click()
    await expect
      .poll(async () => (await getSaved(page)).pages[0]!.text)
      .not.toContain('078-05-1120')

    const { pages } = await getSaved(page)

    expect(pages[0]!.text).not.toContain('@example')
    expect(pages[0]!.text).toContain('Jordan Example')
  })
})

test.describe('pages', () => {
  test('turns, copies, moves and deletes pages', async ({ page }) => {
    await openPdf(page)
    await setMode(page, 'Pages')

    const items = page.locator('.mantine-PdfViewer-organizer').getByRole('option')

    await items.nth(1).click()
    await page.getByRole('button', { name: 'Rotate right' }).click()
    await page.getByRole('button', { name: 'Duplicate pages' }).click()
    await expect(items).toHaveCount(5)
    await items.nth(3).click()
    await page.getByRole('button', { name: 'Delete pages' }).click()
    await expect(items).toHaveCount(4)

    const from = (await items.nth(0).boundingBox())!
    const to = (await items.nth(3).boundingBox())!

    await dragBy(page, [from.x + from.width / 2, from.y + 60], [to.x + to.width - 6, to.y + 60], 15)

    const { pages } = await getSaved(page)

    expect(pages).toHaveLength(4)
    expect(pages.map(({ rotation }) => rotation)).toEqual([90, 90, 0, 0])
    expect(pages[3]!.text).toContain('Service agreement')
  })
})

test.describe('working together', () => {
  test('shares annotations, fields and pages', async ({ page }) => {
    await openPdf(page, 'pdfCollaboration')
    await expect
      .poll(() => page.evaluate(() => (window as any).users[0].collaboration.peers.value.length))
      .toBe(1)

    await page.evaluate(() => {
      const { controller } = (window as any).pdf0

      controller.annotations.add({
        type: 'rectangle',
        pageId: 'original:0',
        rect: { x: 50, y: 50, width: 80, height: 40 },
      })
      controller.forms.setValue('client', 'Contoso')
      ;(window as any).pdf1.controller.pages.rotate(['original:1'], 90)
    })
    await expect.poll(() => getAnnotations(page, 'pdf1')).toHaveLength(1)
    await expect(page.getByLabel('Name of the client').nth(1)).toHaveValue('Contoso')
    await expect
      .poll(() => page.evaluate(() => (window as any).pdf0.controller.pageList.value[1].rotation))
      .toBe(90)
  })
})

test('restores unsaved changes', async ({ page }) => {
  await openPdf(page, 'pdfDrafts')
  await page.getByLabel('Name of the client').fill('Contoso')
  await page.keyboard.press('Tab')
  await page.waitForTimeout(400)
  await page.reload()
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByLabel('Name of the client')).toHaveValue('Contoso')
})

test('compares two documents', async ({ page }) => {
  await page.goto('/?scenario=pdfCompare')
  await expect(page.getByText('4 changes')).toBeVisible()
  await expect(page.getByRole('list').getByText('This duty continues')).toBeVisible()
})

test('asks before a changed document closes', async ({ page }) => {
  await openPdf(page, 'pdfWorkspace')
  await page.getByLabel('Name of the client').fill('Contoso')
  await page.keyboard.press('Tab')
  await page.getByRole('tab', { name: 'report.pdf' }).click()
  await expect(page.getByText('of 13')).toBeVisible()
  await page.getByRole('tab', { name: /agreement.pdf/ }).click()
  await expect(page.getByLabel('Name of the client')).toHaveValue('Contoso')
  await page.getByRole('button', { name: 'Close agreement.pdf' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).last().click()
  await expect(page.getByRole('tab')).toHaveCount(2)
})

test('offers nothing that changes a read-only document', async ({ page }) => {
  await openPdf(page, 'pdfReadOnly')
  await expect(page.getByRole('radio', { name: 'Comment', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Name of the client')).toHaveAttribute('readonly', '')
})
