import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { getBar, getGanttCell, openChart } from './utils'

const DAY = 28

const text = (page: Page, id: string, column: string) =>
  getGanttCell(page, id, column)
    .innerText()
    .then((value) => value.trim())

const evaluate = <T>(page: Page, callback: (controller: any) => T) =>
  page.evaluate(`(${callback})(window.gantt.controller)`) as Promise<T>

const getStart = (page: Page, id: string) =>
  page.evaluate(
    (taskId) =>
      new Date((window as any).gantt.controller.getScheduled(taskId).start)
        .toISOString()
        .slice(0, 10),
    id,
  )

const getConnector = (page: Page, id: string) =>
  getBar(page, id).locator('.mantine-Gantt-connector[data-side="end"]')

async function dragBy(page: Page, target: Locator, x: number, y = 0, release = true) {
  const box = (await target.boundingBox())!
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + x, from.y + y, { steps: 10 })

  if (release) {
    await page.mouse.up()
  }
}

test.describe('bars', () => {
  test('move with their successors', async ({ page }) => {
    await openChart(page)
    await dragBy(page, getBar(page, 'permit'), 4 * DAY)

    // Four days later is a Monday. The foundation needs the permit.
    await expect.poll(() => getStart(page, 'permit')).toBe('2030-04-08')
    expect(await getStart(page, 'foundation')).toBe('2030-04-15')

    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(() => getStart(page, 'permit')).toBe('2030-04-04')
  })

  test('show where successors go before they are dropped, and Escape cancels', async ({ page }) => {
    await openChart(page)

    const foundation = getBar(page, 'foundation')
    const before = (await foundation.boundingBox())!

    await dragBy(page, getBar(page, 'permit'), 4 * DAY, 0, false)
    await expect
      .poll(async () => (await foundation.boundingBox())!.x)
      .toBeGreaterThan(before.x + 50)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect.poll(async () => (await foundation.boundingBox())!.x).toBeCloseTo(before.x, 0)
    expect(await getStart(page, 'permit')).toBe('2030-04-04')
  })

  test('change their duration and progress', async ({ page }) => {
    await openChart(page)

    const bar = getBar(page, 'foundation')

    await bar.hover()
    // Two days of work and a Saturday.
    await dragBy(page, bar.locator('[data-side="end"]').first(), 3 * DAY)
    await expect.poll(() => evaluate(page, (c) => c.getTask('foundation').duration)).toBe(7)

    await bar.hover()

    const box = (await bar.boundingBox())!

    await dragBy(page, bar.locator('.mantine-Gantt-progressHandle'), box.width / 2)
    await expect
      .poll(() => evaluate(page, (c) => c.getTask('foundation').progress))
      .toBeGreaterThan(60)
  })

  test('are linked by dragging from one to another', async ({ page }) => {
    await openChart(page)
    await getBar(page, 'survey').hover()

    const from = (await getConnector(page, 'survey').boundingBox())!
    const target = (await getBar(page, 'foundation').boundingBox())!

    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(target.x + 12, target.y + target.height / 2, { steps: 10 })
    await expect(page.locator('[data-pending]')).toHaveCount(1)
    await page.mouse.up()

    await expect
      .poll(() =>
        evaluate(page, (c) =>
          c.data.value.dependencies.some(
            ({ from: a, to: b }: any) => a === 'survey' && b === 'foundation',
          ),
        ),
      )
      .toBe(true)
  })

  test('refuse links that would close a circle', async ({ page }) => {
    await openChart(page)
    await getBar(page, 'foundation').hover()

    const from = (await getConnector(page, 'foundation').boundingBox())!
    const target = (await getBar(page, 'survey').boundingBox())!

    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(target.x + 12, target.y + target.height / 2, { steps: 10 })
    await expect(page.locator('[data-pending][data-invalid]')).toHaveCount(1)
    await page.mouse.up()
    expect(await evaluate(page, (c) => c.data.value.dependencies.length)).toBe(9)
  })

  test('move with a finger after a long press', async ({ browser }) => {
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 1100, height: 800 },
    })
    const page = await context.newPage()

    await openChart(page)

    const box = (await getBar(page, 'permit').boundingBox())!
    const client = await context.newCDPSession(page)
    const touch = (type: string, x?: number) =>
      client.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: x === undefined ? [] : [{ x, y: box.y + box.height / 2 }],
      })
    const x = box.x + 40

    await touch('touchStart', x)
    await expect(page.locator('.mantine-Gantt-viewport')).toHaveAttribute('data-dragging', 'move')

    for (let step = 1; step <= 8; step += 1) {
      await touch('touchMove', x + step * 14)
    }

    await touch('touchEnd')
    await expect.poll(() => getStart(page, 'permit')).toBe('2030-04-08')
    await context.close()
  })
})

test.describe('timeline', () => {
  test('goes on when its end is reached', async ({ page }) => {
    await openChart(page)

    const viewport = page.locator('.mantine-Gantt-viewport')
    const width = await viewport.evaluate((element) => element.scrollWidth)

    await viewport.evaluate((element) => element.scrollTo(element.scrollWidth, 0))
    await expect
      .poll(() => viewport.evaluate((element) => element.scrollWidth))
      .toBeGreaterThan(width)
  })

  test('keeps its place when it goes on at the start', async ({ page }) => {
    await openChart(page)

    const viewport = page.locator('.mantine-Gantt-viewport')

    await viewport.evaluate((element) => element.scrollTo(0, 0))
    await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(100)
  })

  test('zooms with the wheel where the pointer is', async ({ page }) => {
    await openChart(page)

    const bar = getBar(page, 'permit')
    const before = (await bar.boundingBox())!

    await page.mouse.move(before.x, before.y + 10)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -60)
    await page.keyboard.up('Control')
    await expect
      .poll(async () => (await bar.boundingBox())!.width)
      .toBeGreaterThan(before.width * 1.2)
    expect(Math.abs((await bar.boundingBox())!.x - before.x)).toBeLessThan(6)
  })

  test('fits the whole plan', async ({ page }) => {
    await openChart(page)
    await page.evaluate(() => (window as any).gantt.zoomToFit())
    await expect(getBar(page, 'survey')).toBeInViewport()
    await expect(getBar(page, 'handover')).toBeInViewport()
  })

  test('scrolls to a bar that is not on the screen', async ({ page }) => {
    await openChart(page)
    await getGanttCell(page, 'handover', 'name').click()
    await page.getByRole('button', { name: 'Scroll to task: Handover' }).click()
    await expect(getBar(page, 'handover')).toBeInViewport()
  })
})

test.describe('grid', () => {
  test('edits cells one after the other', async ({ page }) => {
    await openChart(page)
    await getGanttCell(page, 'survey', 'name').dblclick()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Land survey')
    await page.keyboard.press('Enter')
    expect(await text(page, 'survey', 'name')).toContain('Land survey')
  })

  test('scrolls to columns that are not visible', async ({ page }) => {
    await openChart(page)
    await getGanttCell(page, 'survey', 'name').click()
    await page.keyboard.press('End')
    await expect(getGanttCell(page, 'survey', 'resources')).toBeFocused()
    await expect(getGanttCell(page, 'survey', 'resources')).toBeInViewport()
  })

  test('moves rows by dragging', async ({ page }) => {
    await openChart(page)

    const row = page.locator('[role="row"][data-row="roof"]')

    await row.hover()

    const from = (await row.locator('.mantine-Gantt-rowHandle').boundingBox())!
    const to = (await page.locator('[role="row"][data-row="foundation"]').boundingBox())!

    await page.mouse.move(from.x + 5, from.y + 5)
    await page.mouse.down()
    await page.mouse.move(from.x + 8, to.y + 3, { steps: 10 })
    await page.mouse.up()
    await expect.poll(() => text(page, 'roof', 'wbs')).toBe('2.1')
  })

  test('resizes and reorders columns', async ({ page }) => {
    await openChart(page)

    const name = page.locator('[data-column="name"]')
    const width = (await name.boundingBox())!.width

    await dragBy(page, name.locator('.mantine-Gantt-columnResizer'), 40)
    await expect.poll(async () => (await name.boundingBox())!.width).toBeCloseTo(width + 40, 0)

    await dragBy(page, page.locator('[data-column="start"]'), -220)
    await expect
      .poll(() =>
        page
          .locator('[data-column]')
          .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.column)),
      )
      .toEqual(expect.arrayContaining(['start', 'name']))
  })

  test('copies rows as text for spreadsheets', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await openChart(page)
    await getGanttCell(page, 'survey', 'name').click()
    await page.keyboard.press('ControlOrMeta+c')
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain('Site survey\t')
    await page.keyboard.press('ControlOrMeta+v')
    await expect.poll(() => evaluate(page, (c) => c.data.value.tasks.length)).toBe(13)
  })
})

test.describe('form', () => {
  test('changes a task and its dependencies in one step', async ({ page }) => {
    await openChart(page)
    await getBar(page, 'foundation').dblclick()

    const dialog = page.getByRole('dialog')

    await dialog.getByLabel('Name').fill('Base slab')
    await dialog.getByRole('tab', { name: 'Dependencies' }).click()
    await dialog.getByRole('button', { name: /Remove predecessor/ }).click()
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog).toBeHidden()
    expect(await text(page, 'foundation', 'name')).toContain('Base slab')
    expect(await evaluate(page, (c) => c.data.value.dependencies.length)).toBe(8)

    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(() => evaluate(page, (c) => c.data.value.dependencies.length)).toBe(9)
    await expect.poll(() => text(page, 'foundation', 'name')).toContain('Foundation')
  })
})

test('groups resource conflicts and links each affected task', async ({ page }) => {
  await openChart(page)
  await page.getByRole('button', { name: 'Conflicts: 1' }).click()
  await expect(page.getByText('Bob Stone is overallocated.')).toBeVisible()
  await expect(page.getByText('Peak load 200% · Capacity 100%')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Level resource' })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Show Walls' })).toBeVisible()
  await page.getByRole('button', { name: 'Show Wiring' }).click()
  await expect(getBar(page, 'wiring')).toBeInViewport()
})

test('highlights related tasks and clears them on pointer exit', async ({ page }) => {
  await openChart(page)
  await getBar(page, 'permit').hover()
  await expect(getBar(page, 'survey')).toHaveAttribute('data-connected')
  await expect(page.locator('[data-link][data-connected]').first()).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(page.locator('[data-connected]')).toHaveCount(0)
})

test('fits the schedule and switches compact views on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openChart(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })

  await button('Zoom to fit').click()
  await expect(getBar(page, 'handover')).toBeInViewport({ ratio: 1 })
  const start = await page.getByText('Project start', { exact: true }).boundingBox()
  const status = await page.getByText('Status date', { exact: true }).boundingBox()
  expect(Math.abs(start!.y - status!.y)).toBeGreaterThanOrEqual(start!.height)
  await page.setViewportSize({ width: 320, height: 670 })
  await button('Zoom to fit').click()
  await expect(getBar(page, 'handover')).toBeInViewport({ ratio: 1 })
  const toolbar = await page.getByRole('group', { name: 'Toolbar' }).boundingBox()
  expect(toolbar!.height).toBeLessThan(80)
  await button('Grid').click()
  await expect(getBar(page, 'survey')).toHaveCount(0)
  await button('Show next columns').click()
  await expect(button('Show previous columns')).toBeEnabled()
  await button('Show previous columns').click()
  await expect(button('Show previous columns')).toBeDisabled()
  await button('Timeline').click()
  await expect(page.getByRole('treegrid')).toHaveCount(0)
  await button('Grid and timeline').click()
  await expect(page.getByRole('columnheader')).toHaveCount(1)
})

test.describe('dates', () => {
  test('explains an impossible date and accepts a correction', async ({ page }) => {
    await openChart(page)
    const cell = getGanttCell(page, 'survey', 'start')
    await cell.dblclick()
    const input = cell.locator('input')
    await input.fill('4/31/2030')
    await input.press('Enter')
    await expect(page.locator('[data-date-error]')).toHaveText(
      'Enter a valid date or choose one from the calendar.',
    )
    await expect(page.locator('[data-date-error]')).toBeVisible()
    expect(await getStart(page, 'survey')).toBe('2030-04-01')
    await input.fill('4/3/2030')
    await input.press('Enter')
    await expect.poll(() => getStart(page, 'survey')).toBe('2030-04-03')
  })

  const getCalendar = (page: Page) => page.locator('[data-calendar]')
  const getDay = (page: Page, label: string) =>
    getCalendar(page).getByRole('button', { name: new RegExp(label) })

  test('are chosen from a calendar in a cell', async ({ page }) => {
    await openChart(page)
    await getGanttCell(page, 'survey', 'start').dblclick()
    await expect(getCalendar(page)).toBeInViewport({ ratio: 1 })
    await getDay(page, 'April 3, 2030').click()
    await expect(getCalendar(page)).toHaveCount(0)
    await expect(getGanttCell(page, 'survey', 'start')).toBeFocused()
    expect(await getStart(page, 'survey')).toBe('2030-04-03')
  })

  test('are typed in a cell, and saved by clicking elsewhere', async ({ page }) => {
    await openChart(page)
    await getGanttCell(page, 'survey', 'start').click()
    await page.keyboard.type('4/9')
    await page.keyboard.press('Enter')
    await expect.poll(() => getStart(page, 'survey')).toBe('2030-04-09')

    await getGanttCell(page, 'survey', 'start').dblclick()
    await page.keyboard.type('April 10, 2030')
    await getGanttCell(page, 'handover', 'name').click()
    await expect(getCalendar(page)).toHaveCount(0)
    expect(await getStart(page, 'survey')).toBe('2030-04-10')
  })

  test('are saved after going through the calendar with the keyboard', async ({ page }) => {
    await openChart(page)
    await getGanttCell(page, 'survey', 'start').click()
    await page.keyboard.press('F2')
    await page.keyboard.press('ArrowDown')
    await expect(getDay(page, 'April 1, 2030')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowRight')
    await expect(getDay(page, 'April 9, 2030')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect.poll(() => getStart(page, 'survey')).toBe('2030-04-09')
    await expect(getGanttCell(page, 'survey', 'start')).toBeFocused()

    await page.keyboard.press('F2')
    await page.keyboard.press('ArrowDown')
    await expect(getDay(page, 'April 9, 2030')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(getCalendar(page)).toHaveCount(0)
    await expect(getGanttCell(page, 'survey', 'start').locator('input')).toBeFocused()

    await page.keyboard.press('ArrowDown')
    await expect(getDay(page, 'April 9, 2030')).toBeFocused()
    await getGanttCell(page, 'handover', 'name').click()
    await expect(getCalendar(page)).toHaveCount(0)
    await expect(getGanttCell(page, 'survey', 'start').locator('input')).toHaveCount(0)
  })

  test('keep the focus in the calendar while the month changes', async ({ page }) => {
    await openChart(page)
    await getGanttCell(page, 'survey', 'start').click()
    await page.keyboard.press('F2')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Shift+Tab')

    const next = getCalendar(page).getByRole('button', { name: 'Next' })

    await expect(next).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(getCalendar(page)).toContainText('May 2030')
    await expect(next).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(getCalendar(page)).toContainText('June 2030')

    for (let count = 0; count < 5; count += 1) {
      await page.keyboard.press('Tab')
      await expect(getCalendar(page).locator(':focus')).toHaveCount(1)
    }
  })

  for (const scenario of ['gantt', 'ganttModal']) {
    test(`change in the form, where Escape closes the calendar first, ${scenario}`, async ({
      page,
    }) => {
      await openChart(page, scenario)
      await getBar(page, 'permit').dblclick()

      const dialog = page.getByRole('dialog', { name: 'Edit task' })

      await dialog.getByRole('tab', { name: 'Advanced' }).click()

      const deadline = dialog.getByLabel('Deadline')

      await expect(deadline).toHaveValue('Apr 12, 2030')
      await deadline.click()
      await expect(getCalendar(page)).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(getCalendar(page)).toHaveCount(0)
      await expect(dialog).toBeVisible()

      await deadline.click()
      await getDay(page, 'April 26, 2030').click()
      await expect(deadline).toHaveValue('Apr 26, 2030')
      await expect(deadline).toBeFocused()

      await deadline.press('ArrowDown')
      await expect(getDay(page, 'April 26, 2030')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(deadline).toBeFocused()
      await expect(dialog).toBeVisible()

      await dialog.getByRole('button', { name: 'Save' }).click()
      await expect(dialog).toHaveCount(0)
      expect(await evaluate(page, (c) => c.getTask('permit').deadline)).toBe('2030-04-26')
    })
  }

  test('filter without closing the filters', async ({ page }) => {
    await openChart(page)
    await page.evaluate(() => {
      ;(window as any).gantt.controller.view.filters = [
        { id: 'f', field: 'start', operator: 'gte', value: '2030-05-01' },
      ]
    })
    await page.getByRole('button', { name: /^Filter/ }).click()

    const value = page.getByLabel('Value', { exact: true })

    await expect(value).toHaveValue('May 1, 2030')
    await value.click()
    await expect(getCalendar(page)).toBeInViewport({ ratio: 1 })
    await getDay(page, 'May 13, 2030').click()
    await expect(value).toHaveValue('May 13, 2030')
    await expect(getCalendar(page)).toHaveCount(0)
    expect(await evaluate(page, (c) => c.view.filters[0].value)).toBe('2030-05-13')

    await value.click()
    await page.keyboard.press('Escape')
    await expect(getCalendar(page)).toHaveCount(0)
    await expect(value).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(value).toHaveCount(0)
  })

  test('have a time, in the language of the chart', async ({ page }) => {
    await openChart(page, 'ganttDates', { locale: 'de' })
    await getGanttCell(page, 'permit', 'visit').dblclick()

    const input = getGanttCell(page, 'permit', 'visit').locator('input')

    await input.fill('18.4.2030 9:30')
    await expect(getCalendar(page)).toContainText('April 2030')
    await expect(getDay(page, '19. April 2030, Good Friday')).toHaveAttribute('data-free')
    await getDay(page, '17. April 2030').click()
    await expect(input).toHaveValue('17. Apr. 2030 09:30')
    await page.getByLabel('Hours').click()
    await page.keyboard.type('14')
    await page.keyboard.press('Enter')
    await expect(getCalendar(page)).toHaveCount(0)
    expect(await evaluate(page, (c) => c.getTask('permit').data.visit)).toBe('2030-04-17T14:30')
  })

  test('are chosen in full screen', async ({ page }) => {
    await openChart(page)
    await page.getByRole('button', { name: 'Full screen' }).click()
    await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeVisible()
    await getGanttCell(page, 'survey', 'start').dblclick()
    await getDay(page, 'April 3, 2030').click()
    await expect.poll(() => getStart(page, 'survey')).toBe('2030-04-03')
  })

  test('are chosen on a phone without its keyboard', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 700 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()

    await page.goto('/?scenario=gantt')
    await page.evaluate(() => (window as any).gantt.openTask('permit'))

    const dialog = page.getByRole('dialog', { name: 'Edit task' })

    await dialog.getByRole('tab', { name: 'Advanced' }).tap()
    await dialog.getByLabel('Deadline').tap()
    await expect(dialog.getByLabel('Deadline')).toHaveAttribute('inputmode', 'none')
    await expect(getCalendar(page)).toBeInViewport({ ratio: 1 })
    await getDay(page, 'April 26, 2030').tap()
    await expect(dialog.getByLabel('Deadline')).toHaveValue('Apr 26, 2030')
    await context.close()
  })
})

test.describe('submenus', () => {
  for (const [name, open] of [
    ['Plan', (page: Page) => page.getByRole('button', { name: 'Plan', exact: true }).click()],
    ['View', (page: Page) => page.getByRole('button', { name: 'View', exact: true }).click()],
    ['More', (page: Page) => page.getByRole('button', { name: 'More', exact: true }).click()],
    ['task', (page: Page) => getBar(page, 'permit').click({ button: 'right' })],
  ] as const) {
    test(`of the ${name} menu open beside it`, async ({ page }) => {
      await openChart(page)
      await open(page)

      const menu = page.locator('[data-menu-dropdown]').first()
      const items = menu.locator(':scope > [data-sub-menu-item]:not([data-disabled])')
      await expect(items.first()).toBeVisible()

      for (const item of await items.all()) {
        await item.hover()
        await expect(item).toHaveAttribute('aria-controls', /.+/)

        const submenu = menu.locator(`[id="${await item.getAttribute('aria-controls')}"]`)
        await expect(submenu).toBeVisible()

        const parent = (await menu.boundingBox())!
        const box = (await submenu.boundingBox())!
        const overlap =
          Math.min(parent.x + parent.width, box.x + box.width) - Math.max(parent.x, box.x)

        expect(overlap).toBeLessThanOrEqual(8)

        const isUncovered = await submenu.evaluate((element) => {
          const { left, top, right, bottom } = element.getBoundingClientRect()

          return [
            [left + 6, top + 6],
            [right - 6, bottom - 6],
          ].every(([x, y]) => element.contains(document.elementFromPoint(x, y)))
        })
        expect(isUncovered).toBe(true)
      }
    })
  }
})

test.describe('files', () => {
  for (const [name, start] of [
    ['Excel', 'PK'],
    ['CSV', ''],
    ['PDF', '%PDF-1.'],
    ['PNG image', '\u0089PNG'],
    ['SVG image', '<svg'],
    ['Microsoft Project XML', '<?xml'],
    ['Calendar (ICS)', 'BEGIN:VCALENDAR'],
    ['JSON', '{'],
  ]) {
    test(`exports ${name}`, async ({ page }) => {
      await openChart(page)
      await page.getByRole('button', { name: 'More' }).click()
      await page.getByRole('menuitem', { name: 'Export' }).hover()

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name, exact: true }).click(),
      ])
      const content = readFileSync(await download.path()).toString('latin1')

      expect(content.length).toBeGreaterThan(200)
      expect(content.replace('ï»¿', '').startsWith(start)).toBe(true)
    })
  }

  test('imports what it exported', async ({ page }) => {
    await openChart(page)
    await page.getByRole('button', { name: 'More' }).click()
    await page.getByRole('menuitem', { name: 'Export' }).hover()

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menuitem', { name: 'Microsoft Project XML' }).click(),
    ])
    const path = await download.path()

    await openChart(page, 'ganttEmpty')
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: 'plan.xml', mimeType: 'text/xml', buffer: readFileSync(path) })
    await expect.poll(() => evaluate(page, (c) => c.data.value.tasks.length)).toBe(12)
    expect(
      await evaluate(
        page,
        (c) => c.data.value.tasks.find(({ name }: any) => name === 'Walls').duration,
      ),
    ).toBe(8)
  })
})

test.describe('full screen', () => {
  const getRoot = (page: Page) => page.locator('.mantine-Gantt-root')
  const isPageFullscreen = (page: Page) =>
    page.evaluate(() => document.fullscreenElement === document.documentElement)

  async function expectToFillWindow(page: Page) {
    await expect
      .poll(async () => {
        const box = await getRoot(page).boundingBox()
        const size = await page.evaluate(() => ({
          width: window.innerWidth,
          height: window.innerHeight,
        }))

        return box && [box.x, box.y, box.width - size.width, box.height - size.height]
      })
      .toEqual([0, 0, 0, 0])
  }

  test('fills the screen, keeps menus and forms visible, and goes back', async ({ page }) => {
    await openChart(page)

    const before = await getRoot(page).boundingBox()

    await page.getByRole('button', { name: 'Full screen' }).click()
    await expect.poll(() => isPageFullscreen(page)).toBe(true)
    await expectToFillWindow(page)

    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Collapse all' }).click()
    await expect(page.getByRole('menu')).toHaveCount(0)
    await evaluate(page, (c) => c.expandAll())

    await getBar(page, 'foundation').dblclick()
    await page.getByRole('dialog').getByRole('tab', { name: 'Notes' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByRole('button', { name: 'Exit full screen' }).click()
    await expect.poll(() => isPageFullscreen(page)).toBe(false)
    await expect.poll(() => getRoot(page).boundingBox()).toEqual(before)
  })

  for (const scenario of ['ganttNested', 'ganttInDialog']) {
    test(`covers the page around it, ${scenario}`, async ({ page }) => {
      await openChart(page, scenario)

      const before = await getRoot(page).boundingBox()

      await page.getByRole('button', { name: 'Full screen' }).click()
      await expectToFillWindow(page)

      const isInFront = await getRoot(page).evaluate((root) =>
        [
          [2, 2],
          [window.innerWidth / 2, 30],
          [window.innerWidth - 2, window.innerHeight - 2],
        ].every(([x, y]) => root.contains(document.elementFromPoint(x, y))),
      )

      expect(isInFront).toBe(true)

      await getBar(page, 'permit').dblclick()

      const form = page.getByRole('dialog', { name: 'Edit task' })

      await form.getByRole('tab', { name: 'Notes' }).click()
      await form.getByRole('button', { name: 'Cancel' }).click()
      await expect(form).toHaveCount(0)

      await page.getByRole('button', { name: 'Exit full screen' }).click()
      await expect.poll(() => getRoot(page).boundingBox()).toEqual(before)
    })
  }

  test('follows the browser when the user leaves', async ({ page }) => {
    await openChart(page)
    await page.getByRole('button', { name: 'Full screen' }).click()
    await expect.poll(() => isPageFullscreen(page)).toBe(true)
    await page.evaluate(() => document.exitFullscreen())
    await expect(page.getByRole('button', { name: 'Full screen', exact: true })).toBeVisible()
    await expect(getRoot(page)).not.toHaveAttribute('data-fullscreen')
  })

  test('fills the window where the browser does not allow it', async ({ page }) => {
    await page.addInitScript(() => {
      Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('Not allowed'))
    })
    await openChart(page)
    await page.getByRole('button', { name: 'Full screen' }).click()
    await expectToFillWindow(page)
    expect(await isPageFullscreen(page)).toBe(false)

    await page.keyboard.press('Escape')
    await expect(getRoot(page)).not.toHaveAttribute('data-fullscreen')
  })
})

test.describe('backend', () => {
  test('reverts what could not be saved', async ({ page }) => {
    await openChart(page, 'ganttRemote', { fail: '' })
    await dragBy(page, getBar(page, 'survey'), 7 * DAY)
    await expect(page.locator('.mantine-Gantt-notices')).toContainText(/./)
    await expect.poll(() => text(page, 'survey', 'start')).toBe('Apr 1, 2030')
  })
})

test.describe('right to left', () => {
  test('moves bars in the direction they are dragged', async ({ page }) => {
    await openChart(page, 'gantt', { dir: 'rtl' })
    await dragBy(page, getBar(page, 'permit'), -4 * DAY)
    await expect.poll(() => getStart(page, 'permit')).toBe('2030-04-08')
  })
})
