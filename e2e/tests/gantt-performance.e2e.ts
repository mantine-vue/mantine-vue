import { expect, test } from '@playwright/test'
import { getBar, openChart } from './utils'

/*
 * Budgets are generous, so that a busy machine does not fail them. They are there to notice when
 * something starts to grow with the number of tasks.
 */

test.describe.configure({ mode: 'serial' })

test('renders 10,000 tasks with a small document', async ({ page }) => {
  await openChart(page, 'ganttLarge')

  const bars = await page.locator('[data-bar]').count()
  const elements = await page.evaluate(() => document.querySelectorAll('*').length)

  test.info().annotations.push({ type: 'bars', description: `${bars}` })
  test.info().annotations.push({ type: 'elements', description: `${elements}` })
  expect(bars).toBeLessThan(80)
  expect(elements).toBeLessThan(4000)
})

test('keeps up while scrolling and dragging', async ({ page }) => {
  await openChart(page, 'ganttLarge')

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
  const viewport = page.locator('.mantine-Gantt-viewport')
  const scroll = (left: number, top: number) =>
    viewport.evaluate(
      async (element, step) => {
        for (let index = 0; index < 90; index += 1) {
          element.scrollBy(step.left, step.top)
          await new Promise(requestAnimationFrame)
        }
      },
      { left, top },
    )

  await measure()
  await scroll(0, 200)

  const vertical = await stop()

  await viewport.evaluate((element) => element.scrollTo(element.scrollLeft, 0))
  await measure()
  await scroll(120, 0)

  const horizontal = await stop()

  await page.evaluate(() => (window as any).gantt.scrollToTask('phase-0-2'))
  await expect(getBar(page, 'phase-0-2')).toBeInViewport()

  const box = (await getBar(page, 'phase-0-2').boundingBox())!

  await page.mouse.move(box.x + 30, box.y + 8)
  await page.mouse.down()
  await measure()

  for (let step = 0; step < 90; step += 1) {
    await page.mouse.move(box.x + 30 + step * 3, box.y + 8)
  }

  const dragging = await stop()

  await page.mouse.up()
  await test.info().attach('frames in ms', {
    body: JSON.stringify({ vertical, horizontal, dragging }),
    contentType: 'application/json',
  })
  expect(vertical.p95).toBeLessThan(60)
  expect(horizontal.p95).toBeLessThan(60)
  expect(dragging.p95).toBeLessThan(90)
})

test('changes one of 10,000 tasks quickly', async ({ page }) => {
  await openChart(page, 'ganttLarge')

  const duration = await page.evaluate(async () => {
    const { controller } = (window as any).gantt
    const start = performance.now()

    await controller.updateTask('phase-0-2', { duration: 9 })
    await new Promise(requestAnimationFrame)
    await new Promise((resolve) => setTimeout(resolve, 0))

    return performance.now() - start
  })

  await test.info().attach('changing one of 10,000 tasks', {
    body: `${duration}`,
    contentType: 'text/plain',
  })
  expect(duration).toBeLessThan(500)
})
