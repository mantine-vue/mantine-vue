import { expect, test } from '@playwright/test'
import { getViolations } from './axe'
import { getCard, openBoard } from './utils'

for (const scheme of ['light', 'dark']) {
  for (const scenario of ['manage', 'lanes', 'nested', 'readonly', 'large']) {
    test(`${scenario} board, ${scheme}`, async ({ page }) => {
      await openBoard(page, scenario, { scheme })
      expect(await getViolations(page)).toEqual([])
    })
  }

  test(`card form, ${scheme}`, async ({ page }) => {
    await openBoard(page, 'basic', { scheme })
    await getCard(page, 'a').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await getViolations(page)).toEqual([])
  })

  test(`menus, selection and filters, ${scheme}`, async ({ page }) => {
    await openBoard(page, 'basic', { scheme })
    await getCard(page, 'a').click({ button: 'right' })
    await expect(page.getByRole('menu')).toBeVisible()
    expect(await getViolations(page)).toEqual([])

    await page.keyboard.press('Escape')
    await getCard(page, 'a').click({ modifiers: ['ControlOrMeta'], position: { x: 20, y: 60 } })
    await expect(page.getByRole('toolbar', { name: 'Selected cards' })).toBeVisible()
    expect(await getViolations(page)).toEqual([])

    await page.getByRole('button', { name: 'Filters' }).click()
    await expect(page.getByRole('combobox', { name: 'Assignees' })).toBeVisible()
    expect(await getViolations(page)).toEqual([])
  })
}

test('controls are large enough to touch', async ({ page }) => {
  await openBoard(page, 'manage')

  // Target size (minimum) of WCAG 2.2.
  const small = await page.locator('button, [role="separator"]').evaluateAll((elements) =>
    elements.flatMap((element) => {
      const { width, height } = element.getBoundingClientRect()

      return width > 0 && (width < 24 || height < 24)
        ? [`${element.getAttribute('aria-label') ?? element.textContent} ${width}x${height}`]
        : []
    }),
  )

  expect(small.filter((item) => !item.startsWith('Resize'))).toEqual([])
})

test('does not animate for people who prefer less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openBoard(page, 'basic')

  const duration = await getCard(page, 'a').evaluate(
    (element) => getComputedStyle(element).transitionDuration,
  )

  expect(Number.parseFloat(duration)).toBeLessThan(0.01)
})
