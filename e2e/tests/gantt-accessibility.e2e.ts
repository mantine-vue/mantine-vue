import { expect, test } from '@playwright/test'
import { getViolations } from './axe'
import { getBar, getGanttCell, openChart } from './utils'

for (const scheme of ['light', 'dark']) {
  for (const scenario of ['gantt', 'ganttOverlays', 'ganttReadOnly', 'ganttEmpty', 'ganttLarge']) {
    test(`${scenario}, ${scheme}`, async ({ page }) => {
      await openChart(page, scenario, { scheme })
      expect(await getViolations(page)).toEqual([])
    })
  }

  for (const panel of ['utilization', 's-curve']) {
    test(`panel ${panel}, ${scheme}`, async ({ page }) => {
      await openChart(page, 'ganttOverlays', { scheme, panel })
      expect(await getViolations(page)).toEqual([])
    })
  }

  test(`task form, ${scheme}`, async ({ page }) => {
    await openChart(page, 'gantt', { scheme })
    await getBar(page, 'foundation').focus()
    await page.keyboard.press('Enter')

    const dialog = page.getByRole('dialog')

    await expect(dialog).toBeVisible()

    for (const tab of ['General', 'Dependencies', 'Resources', 'Advanced', 'Notes']) {
      await dialog.getByRole('tab', { name: tab }).click()
      expect(await getViolations(page), tab).toEqual([])
    }
  })

  test(`menus, selection, filters and editing, ${scheme}`, async ({ page }) => {
    await openChart(page, 'gantt', { scheme })
    await getGanttCell(page, 'survey', 'name').click({ button: 'right' })
    await expect(page.getByRole('menu')).toBeVisible()
    expect(await getViolations(page)).toEqual([])

    await page.keyboard.press('Escape')
    await getGanttCell(page, 'survey', 'name').click()
    await getGanttCell(page, 'walls', 'name').click({ modifiers: ['ControlOrMeta'] })
    await expect(page.getByText('2 selected')).toBeVisible()
    expect(await getViolations(page)).toEqual([])

    await page.keyboard.press('F2')
    await expect(getGanttCell(page, 'walls', 'name').locator('input')).toBeVisible()
    expect(await getViolations(page)).toEqual([])
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Filter' }).click()
    await expect(page.getByLabel('Condition', { exact: true })).toBeVisible()
    expect(await getViolations(page)).toEqual([])
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: /^Conflicts/ }).click()
    await expect(page.getByText('Level resource').first()).toBeVisible()
    expect(await getViolations(page)).toEqual([])
  })

  test(`calendar of a date, ${scheme}`, async ({ page }) => {
    await openChart(page, 'ganttDates', { scheme })
    await getGanttCell(page, 'survey', 'visit').dblclick()
    await page.keyboard.type('4/17/2030 9:30')
    await expect(page.locator('[data-calendar]')).toContainText('April 2030')
    await expect(page.getByLabel('Hours')).toHaveValue('09')
    expect(await getViolations(page)).toEqual([])
    await page.keyboard.press('Escape')

    await getBar(page, 'permit').dblclick()

    const dialog = page.getByRole('dialog', { name: 'Edit task' })

    await dialog.getByLabel('Start').click()
    await expect(page.locator('[data-calendar]')).toBeVisible()
    expect(await getViolations(page)).toEqual([])
  })
}

test('full screen', async ({ page }) => {
  await openChart(page)
  await page.getByRole('button', { name: 'Full screen' }).click()
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeVisible()
  expect(await getViolations(page)).toEqual([])
})

test('small screens', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await openChart(page)
  expect(await getViolations(page)).toEqual([])
})

test('controls are large enough to touch', async ({ page }) => {
  await openChart(page)

  // Target size (minimum) of WCAG 2.2.
  const small = await page.locator('button').evaluateAll((elements) =>
    elements.flatMap((element) => {
      const { width, height } = element.getBoundingClientRect()

      return width > 0 && (width < 24 || height < 24)
        ? [`${element.getAttribute('aria-label') ?? element.textContent} ${width}x${height}`]
        : []
    }),
  )

  expect(small).toEqual([])
})
