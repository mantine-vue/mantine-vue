import { expect, test } from '@playwright/test'
import { openBoard } from './utils'

// A trace keeps snapshots of the page, and with them everything that was on it.
test.use({ trace: 'off' })

test('frees what it used when it is unmounted', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Garbage is collected over the protocol of Chrome')
  await openBoard(page, 'toggle')
  // Development builds of Vue keep every component for three seconds, in case devtools connect.
  await page.waitForTimeout(3500)

  const client = await page.context().newCDPSession(page)
  const measure = async () => {
    await client.send('HeapProfiler.collectGarbage')

    const { nodes, jsEventListeners } = await client.send('Memory.getDOMCounters')

    return { nodes, jsEventListeners }
  }
  const toggle = async (times: number) => {
    for (let index = 0; index < times; index += 1) {
      await page.evaluate(() => (window as any).toggleBoard())
      await page.evaluate(() => new Promise(requestAnimationFrame))
    }
  }

  // Ends without a board, after everything that is created once exists.
  await toggle(5)

  const before = await measure()

  await toggle(20)

  const after = await measure()

  await test.info().attach('after 20 more boards', {
    body: JSON.stringify({ before, after }),
    contentType: 'application/json',
  })
  expect(after.nodes - before.nodes).toBeLessThan(50)
  expect(after.jsEventListeners - before.jsEventListeners).toBeLessThan(5)
})
