import { expect, test } from '@playwright/test'
import { drag, dragTo, getCard, getCardIds, getCell, openBoard } from './utils'

test.describe('mouse', () => {
  test('moves a card to another column, and undoes it', async ({ page }) => {
    await openBoard(page, 'basic')
    await drag(page, getCard(page, 'b'), getCell(page, 'review'), { x: 100, y: 20 })

    await expect.poll(() => getCardIds(getCell(page, 'review'))).toEqual(['b', 'f'])
    await expect(page.locator('[role="dialog"]')).toHaveCount(0)

    await page.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(['a', 'b', 'c'])
  })

  test('shows a preview and a placeholder while dragging', async ({ page }) => {
    await openBoard(page, 'basic')
    await dragTo(page, getCard(page, 'b'), getCell(page, 'review'))

    await expect(getCell(page, 'review').locator('[data-kanban-placeholder]')).toBeVisible()
    await expect(page.locator('.mantine-Kanban-dragOverlay')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(page.locator('[data-kanban-placeholder]')).toHaveCount(0)
    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(['a', 'b', 'c'])
  })

  test('moves several selected cards', async ({ page }) => {
    await openBoard(page, 'basic')
    await getCard(page, 'a').click({ modifiers: ['ControlOrMeta'], position: { x: 20, y: 60 } })
    await getCard(page, 'c').click({ modifiers: ['ControlOrMeta'], position: { x: 20, y: 60 } })
    await expect(page.getByRole('toolbar', { name: 'Selected cards' })).toContainText('2 cards')
    await drag(page, getCard(page, 'c'), getCell(page, 'review'), { x: 100, y: 200 })

    await expect.poll(() => getCardIds(getCell(page, 'review'))).toEqual(['f', 'a', 'c'])
  })

  test('refuses what the workflow does not allow', async ({ page }) => {
    await openBoard(page, 'workflow')
    await drag(page, getCard(page, 'b'), getCell(page, 'review'))

    await expect(
      page.locator('[data-status="warning"]', { hasText: 'The workflow does not allow this move' }),
    ).toBeVisible()
    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(['a', 'b', 'c'])
  })

  test('moves cards between boards', async ({ page }) => {
    await openBoard(page, 'transfer')
    await drag(page, getCard(page, 'b'), getCell(page, 'archive'))

    await expect.poll(() => getCardIds(getCell(page, 'archive'))).toEqual(['b'])
    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(['a', 'c'])
  })

  test('reorders columns and swimlanes', async ({ page }) => {
    await openBoard(page, 'lanes')
    await drag(
      page,
      page.locator('[data-kanban-column="todo"]').getByRole('heading'),
      page.locator('[data-kanban-column="review"]'),
      { x: 20, y: 20 },
    )
    await expect
      .poll(() =>
        page
          .locator('[data-kanban-column]')
          .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.kanbanColumn)),
      )
      .toEqual(['doing', 'todo', 'review', 'done'])

    await drag(
      page,
      page.locator('[data-kanban-lane="app"]').getByRole('heading'),
      page.locator('[data-kanban-lane="web"]'),
      { x: 60, y: 2 },
    )
    await expect
      .poll(() =>
        page
          .locator('[data-kanban-lane]')
          .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.kanbanLane)),
      )
      .toEqual(['app', 'web'])
  })

  test('drops a card at the end of a collapsed column', async ({ page }) => {
    await openBoard(page, 'basic')
    await page.getByRole('button', { name: 'Actions for column In progress' }).click()
    await page.getByRole('menuitem', { name: /Collapse/ }).click()
    await expect(getCell(page, 'doing')).toHaveAttribute('data-collapsed', 'true')
    await drag(page, getCard(page, 'b'), getCell(page, 'doing'))
    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(['a', 'c'])

    await page.getByRole('button', { name: 'Expand column In progress', exact: true }).click()
    await expect.poll(async () => (await getCardIds(getCell(page, 'doing'))).at(-1)).toBe('b')
  })

  test('resizes a column', async ({ page }) => {
    await openBoard(page, 'basic')

    const handle = page.getByRole('separator', { name: 'Resize column To do' })
    const box = (await handle.boundingBox())!

    await page.mouse.move(box.x + box.width / 2, box.y + 10)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + 10, { steps: 5 })
    await page.mouse.up()

    await expect
      .poll(async () => Math.round((await getCell(page, 'todo').boundingBox())!.width))
      .toBe(348)
  })

  test('scrolls while a card is held at the edge', async ({ page }) => {
    await openBoard(page, 'large')

    const cell = getCell(page, 'column-0')
    const scroller = cell.locator('.mantine-Kanban-cellScroller')
    const box = (await cell.boundingBox())!

    await dragTo(page, getCard(page, 'card-0'), cell, { x: 100, y: box.height - 60 })
    await expect
      .poll(() => scroller.evaluate((element) => element.scrollTop), { timeout: 10_000 })
      .toBeGreaterThan(400)
    await page.mouse.up()
    await expect(page.locator('[data-kanban-placeholder]')).toHaveCount(0)
  })
})

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } })

  test('drags after a long press, and scrolls otherwise', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch input is sent over the protocol of Chrome')
    await openBoard(page, 'basic')

    const client = await page.context().newCDPSession(page)
    const send = (type: string, x?: number, y?: number) =>
      client.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: x === undefined ? [] : [{ x, y: y! }],
      })
    const box = (await getCard(page, 'a').boundingBox())!
    const x = box.x + 40
    const y = box.y + 60

    // Moving right away belongs to the browser.
    await Promise.all([send('touchStart', x, y), send('touchMove', x, y + 60)])
    await expect(page.locator('[data-kanban-placeholder]')).toHaveCount(0)
    await send('touchEnd')

    await send('touchStart', x, y)
    await expect(page.locator('.mantine-Kanban-dragOverlay')).toBeVisible()

    const last = (await getCard(page, 'c').boundingBox())!

    for (let step = 1; step <= 6; step += 1) {
      await send('touchMove', x, y + ((last.y + last.height + 20 - y) * step) / 6)
    }

    await send('touchEnd')
    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(['b', 'c', 'a'])
  })

  test.describe('on phones', () => {
    test.beforeEach(async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Touch input is sent over the protocol of Chrome')

      await page.addInitScript(() => {
        const add = EventTarget.prototype.addEventListener
        let touching = false

        add.call(window, 'pointerdown', () => (touching = true), true)
        add.call(window, 'touchend', () => (touching = false), true)
        EventTarget.prototype.addEventListener = function (type, listener, options) {
          const late = type === 'touchmove' && touching

          add.call(this, type, listener, late ? { passive: true } : options)
        }
      })
    })

    for (const kind of ['card', 'column'] as const) {
      test(`drags a ${kind} instead of scrolling`, async ({ page }) => {
        await openBoard(page, 'large')

        const client = await page.context().newCDPSession(page)
        const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
          client.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: x === undefined ? [] : [{ x, y: y! }],
          })
        const source =
          kind === 'card'
            ? page.locator('[data-card-id]').nth(1)
            : page.locator('[data-kanban-column]').first()
        const box = (await source.boundingBox())!
        const x = box.x + 60
        const y = box.y + 20
        const overlay = page.locator('.mantine-Kanban-dragOverlay')

        await send('touchStart', x, y)
        await expect(overlay).toBeVisible()

        await source.dispatchEvent('contextmenu', { clientX: x, clientY: y })

        for (let step = 1; step <= 8; step += 1) {
          await send('touchMove', x - step * 10, y - step * 2)
          await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
        }

        await expect(overlay).toBeVisible()
        await expect(page.getByRole('menu')).toHaveCount(0)
        await send('touchEnd')
        await expect(overlay).toHaveCount(0)
      })
    }
  })

  test('uses the compact layout', async ({ page }) => {
    await openBoard(page, 'basic')

    const width = (await getCell(page, 'todo').boundingBox())!.width

    expect(width).toBeGreaterThan(260)
    expect(width).toBeLessThan(370)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  })
})

test.describe('keyboard', () => {
  test('moves a card and keeps the focus on it', async ({ page }) => {
    await openBoard(page, 'basic')
    await getCard(page, 'a').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await expect(getCell(page, 'doing').locator('[data-kanban-placeholder]')).toBeVisible()
    await page.keyboard.press('Space')

    await expect.poll(() => getCardIds(getCell(page, 'doing'))).toEqual(['a', 'd', 'e'])
    await expect(getCard(page, 'a')).toBeFocused()
    await expect(page.locator('[aria-live="assertive"]').first()).toContainText('was dropped')
  })

  test('follows the direction of the text', async ({ page }) => {
    await openBoard(page, 'basic', { dir: 'rtl' })
    await getCard(page, 'a').focus()
    await page.keyboard.press('ArrowLeft')

    await expect(getCard(page, 'd')).toBeFocused()
  })

  test('returns the focus to the card after a dialog', async ({ page }) => {
    await openBoard(page, 'basic')
    await getCard(page, 'a').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(getCard(page, 'a')).toBeFocused()
  })

  test('reaches cards that are not rendered yet', async ({ page }) => {
    await openBoard(page, 'large')
    await getCard(page, 'card-0').focus()
    await page.keyboard.press('End')

    await expect(getCard(page, 'card-9990')).toBeFocused()
    await expect(getCard(page, 'card-9990')).toBeInViewport()
  })
})

test.describe('managing', () => {
  test('creates, edits and deletes a card', async ({ page }) => {
    await openBoard(page, 'manage')
    await getCell(page, 'review')
      .getByRole('button', { name: /Add card/ })
      .click()
    await page.keyboard.type('Written with the keyboard')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')

    const card = getCell(page, 'review').getByText('Written with the keyboard')

    await expect(card).toBeVisible()
    await card.click()

    const dialog = page.getByRole('dialog')

    await dialog.getByLabel('Title').fill('Edited')
    await dialog.getByLabel('Due date').fill('2030-01-02')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(getCell(page, 'review').getByText('Edited')).toBeVisible()
    await expect(getCell(page, 'review').getByText('Jan 2')).toBeVisible()

    await getCell(page, 'review').getByText('Edited').click({ button: 'right' })
    await page.getByRole('menuitem', { name: /Delete/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
    await expect(getCell(page, 'review').getByText('Edited')).toHaveCount(0)
  })

  test('creates a card from a template', async ({ page }) => {
    await openBoard(page, 'manage')
    await getCell(page, 'review')
      .getByRole('button', { name: /Add card/ })
      .click()
    await page.keyboard.type('Something is broken')
    await getCell(page, 'review').getByRole('button', { name: 'From template' }).click()
    await page.getByRole('menuitem', { name: 'Bug report' }).click()

    const card = getCell(page, 'review').locator('[data-type="bug"]', {
      hasText: 'Something is broken',
    })

    await expect(card).toBeVisible()
    await expect(card.getByText('Bug', { exact: true })).toBeVisible()
  })

  test('exports the board and imports it again', async ({ page }) => {
    await openBoard(page, 'manage')

    const choose = async (name: string) => {
      await page.getByRole('button', { name: 'More actions' }).click()
      await page.getByRole('menuitem', { name }).click()
    }
    const save = async (name: string) => {
      const waiting = page.waitForEvent('download')

      await choose(name)

      const download = await waiting
      const file = await download.path()

      return { file, name: download.suggestedFilename() }
    }
    const json = await save('Export as JSON')
    const csv = await save('Export as CSV')

    expect([json.name, csv.name]).toEqual(['board.json', 'cards.csv'])

    const before = await getCardIds(getCell(page, 'todo'))

    await getCard(page, 'b').focus()
    await page.keyboard.press('Delete')
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
    await expect(getCard(page, 'b')).toHaveCount(0)

    const chooser = page.waitForEvent('filechooser')

    await choose('Import from JSON')
    await (await chooser).setFiles(json.file)
    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(before)
  })

  test('resizes a swimlane', async ({ page }) => {
    await openBoard(page, 'lanes')

    const lane = page.locator('[data-kanban-track-lane]').first()
    const id = (await lane.getAttribute('data-kanban-track-lane'))!
    const cell = getCell(page, 'todo', id)
    const { height } = (await cell.boundingBox())!
    const handle = page.getByRole('separator', { name: /Resize swimlane/ }).first()

    await handle.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect.poll(async () => (await cell.boundingBox())!.height).toBeGreaterThan(height)
    await page.keyboard.press('Enter')
    await expect.poll(async () => (await cell.boundingBox())!.height).toBe(height)

    await page.keyboard.press('Home')
    await expect.poll(async () => Math.round((await cell.boundingBox())!.height)).toBe(96)
    await expect
      .poll(() =>
        cell
          .locator('[data-kanban-scroller]')
          .evaluate((element) => element.scrollHeight > element.clientHeight),
      )
      .toBe(true)
  })

  test('does not allow changes on a read-only board', async ({ page }) => {
    await openBoard(page, 'readonly')
    await drag(page, getCard(page, 'b'), getCell(page, 'review'))

    await expect.poll(() => getCardIds(getCell(page, 'todo'))).toEqual(['a', 'b', 'c'])
    await expect(page.getByRole('button', { name: /Add card/ })).toHaveCount(0)
  })
})

test.describe('backend', () => {
  test('loads the next page when it is scrolled to', async ({ page }) => {
    await openBoard(page, 'remote')

    const cell = getCell(page, 'todo')

    await expect(cell.locator('[data-card-id]').first()).toBeVisible()
    await cell
      .locator('.mantine-Kanban-cellScroller')
      .evaluate((element) => element.scrollTo(0, element.scrollHeight))
    await expect(getCard(page, 'card-40')).toBeAttached()
  })

  test('searches on the server', async ({ page }) => {
    await openBoard(page, 'remote')
    // This one is not among the cards that were loaded.
    await page.getByRole('searchbox').fill('Card 118')

    await expect(getCard(page, 'card-118')).toBeVisible()
    await expect.poll(() => page.locator('[data-card-id]').count()).toBe(1)
  })

  test('takes a change back when saving fails', async ({ page }) => {
    await openBoard(page, 'remote', { fail: '1' })
    await expect(getCard(page, 'card-0')).toBeVisible()
    await drag(page, getCard(page, 'card-0'), getCell(page, 'review'))
    await expect(getCell(page, 'review').locator('[data-card-id]')).toHaveCount(1)

    await expect(
      page.locator('[data-status="error"]', { hasText: 'could not be saved' }),
    ).toBeVisible()
    await expect(getCell(page, 'review').locator('[data-card-id]')).toHaveCount(0)
  })

  test('shows what others do', async ({ page }) => {
    await openBoard(page, 'remote')
    await expect(getCard(page, 'card-0')).toBeVisible()
    await page.evaluate(() =>
      (window as any).adapter.emit({
        type: 'card:upsert',
        card: { id: 'theirs', columnId: 'review', title: 'From somebody else' },
      }),
    )

    await expect(getCell(page, 'review').getByText('From somebody else')).toBeVisible()
  })
})
