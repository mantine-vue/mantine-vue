import { expect, test } from '@playwright/test'
import { dragTo, getCard, getCell, openBoard } from './utils'

/*
 * Budgets are generous, so that a busy machine does not fail them. They are there to notice when
 * something starts to grow with the number of cards.
 */

test.describe.configure({ mode: 'serial' })

test('renders 10,000 cards with a small document', async ({ page }) => {
  await openBoard(page, 'large')

  const cards = await page.locator('[data-card-id]').count()
  const elements = await page.evaluate(() => document.querySelectorAll('*').length)

  test.info().annotations.push({ type: 'cards', description: `${cards}` })
  test.info().annotations.push({ type: 'elements', description: `${elements}` })
  expect(cards).toBeLessThan(200)
  expect(elements).toBeLessThan(5000)
})

test('keeps up while scrolling and dragging', async ({ page }) => {
  await openBoard(page, 'large')

  const measure = () =>
    page.evaluate(() => {
      const frames: number[] = []
      let previous = performance.now()
      let running = true

      const tick = (now: number) => {
        frames.push(now - previous)
        previous = now

        if (running) {
          requestAnimationFrame(tick)
        }
      }

      requestAnimationFrame(tick)
      ;(window as any).stopMeasuring = () => {
        running = false
        const sorted = frames.slice(1).sort((a, b) => a - b)

        return { p50: sorted[sorted.length >> 1], p95: sorted[Math.floor(sorted.length * 0.95)] }
      }
    })
  const stop = () => page.evaluate(() => (window as any).stopMeasuring())

  await measure()
  await getCell(page, 'column-0')
    .locator('.mantine-Kanban-cellScroller')
    .evaluate(async (element) => {
      for (let step = 0; step < 90; step += 1) {
        element.scrollTop += 240
        await new Promise(requestAnimationFrame)
      }
    })

  const scrolling = await stop()

  await getCell(page, 'column-0')
    .locator('.mantine-Kanban-cellScroller')
    .evaluate((element) => element.scrollTo(0, 0))
  await expect(getCard(page, 'card-0')).toBeVisible()
  await measure()
  await dragTo(page, getCard(page, 'card-0'), getCell(page, 'column-1'))

  for (let step = 0; step < 90; step += 1) {
    await page.mouse.move(300 + step * 6, 300 + (step % 30) * 6)
  }

  const dragging = await stop()

  await page.mouse.up()
  await test.info().attach('frames in ms', {
    body: JSON.stringify({ scrolling, dragging }),
    contentType: 'application/json',
  })
  expect(scrolling.p95).toBeLessThan(60)
  expect(dragging.p95).toBeLessThan(60)
})

test('a move does not render the cards of other columns again', async ({ page }) => {
  await openBoard(page, 'large')

  const time = await page.evaluate(async () => {
    const touched = new Set<string>()
    const observer = new MutationObserver((records) =>
      records.forEach(({ target }) => {
        const cell = (target as HTMLElement).closest?.('[data-kanban-cell]') as HTMLElement | null

        if (cell) {
          touched.add(cell.dataset.columnId!)
        }
      }),
    )

    observer.observe(document.body, { childList: true, subtree: true, attributes: true })

    const card = document.querySelector<HTMLElement>('[data-card-id="card-0"]')!
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )

    card.focus()
    press(' ')
    press('ArrowRight')

    const start = performance.now()

    press(' ')
    await new Promise(requestAnimationFrame)
    await new Promise((resolve) => setTimeout(resolve, 0))

    const duration = performance.now() - start

    observer.disconnect()

    return { duration, touched: [...touched].sort() }
  })

  await test.info().attach('dropping one of 10,000 cards', {
    body: JSON.stringify(time),
    contentType: 'application/json',
  })
  expect(time.touched).toEqual(['column-0', 'column-1'])
  expect(time.duration).toBeLessThan(300)
})
