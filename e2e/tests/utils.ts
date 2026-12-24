import { expect, type Locator, type Page } from '@playwright/test'

export async function openBoard(page: Page, scenario: string, params: Record<string, string> = {}) {
  await page.goto(`/?${new URLSearchParams({ scenario, ...params })}`)
  await expect(page.locator('[data-kanban-cell]').first()).toBeVisible()
}

export const getCard = (page: Page, id: string) => page.locator(`[data-card-id="${id}"]`)

export const getCell = (page: Page, columnId: string, laneId = '__root__') =>
  page.locator(`[data-kanban-cell][data-column-id="${columnId}"][data-lane-id="${laneId}"]`)

export const getCardIds = (cell: Locator) =>
  cell
    .locator('[data-card-id]')
    .evaluateAll((cards) => cards.map((card) => (card as HTMLElement).dataset.cardId))

async function getCenter(locator: Locator) {
  const box = (await locator.boundingBox())!

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Presses `source` and moves to a point of `target`, without letting go. */
export async function dragTo(
  page: Page,
  source: Locator,
  target: Locator,
  position?: { x: number; y: number },
) {
  const from = await getCenter(source)
  const box = (await target.boundingBox())!
  const to = position
    ? { x: box.x + position.x, y: box.y + position.y }
    : { x: box.x + box.width / 2, y: box.y + box.height / 2 }

  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
}

export async function drag(...args: Parameters<typeof dragTo>) {
  await dragTo(...args)
  await args[0].mouse.up()
}

export async function openChart(
  page: Page,
  scenario = 'gantt',
  params: Record<string, string> = {},
) {
  await page.goto(`/?${new URLSearchParams({ scenario, ...params })}`)

  const viewport = page.locator('.mantine-Gantt-viewport:not([aria-busy])')

  await expect(viewport).toBeVisible()
  // Scrolls to the first date once its size is known.
  await expect
    .poll(() => viewport.evaluate((element) => Math.abs(element.scrollLeft)))
    .toBeGreaterThan(0)
}

export const getBar = (page: Page, id: string) => page.locator(`[data-bar="${id}"]`)

export const getGanttCell = (page: Page, id: string, column: string) =>
  page.locator(`[data-cell="${id}/${column}"]`)
