import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { flushPromises as flush } from '@vue/test-utils'
import { Kanban, type KanbanExposed, type KanbanProps } from '../components/Kanban'
import { getScrollSpeed, scrollAtEdges } from '../core/dnd/auto-scroll'
import { getCollisionDetector, intersectRects, type KanbanDropCell } from '../core/dnd/collision'
import { startPointerSession } from '../core/dnd/pointer-session'
import type { KanbanCard } from '../types'
import { createCard, createCards, createColumns, createLanes } from './fixtures'
import { keydown, mountWithProvider } from './test-utils'

const COLUMN_WIDTH = 200
const CARD_HEIGHT = 50
const HEADER_HEIGHT = 40
const BOARD_HEIGHT = 600

const createRect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect

/**
 * Lays the board out the way a browser would, since jsdom does not: columns of a fixed width next
 * to each other, boards and lanes below each other, cards from the top of their cell.
 */
function getRect(element: HTMLElement): DOMRect {
  const boards = [...document.querySelectorAll('[role="region"]')]
  const root = element.closest<HTMLElement>('[role="region"]')

  if (!root) {
    return createRect(0, 0, 0, 0)
  }

  const boardTop = boards.indexOf(root) * BOARD_HEIGHT
  const cells = [...root.querySelectorAll<HTMLElement>('[data-kanban-cell]')]
  const columnIds = [...new Set(cells.map((cell) => cell.dataset.columnId!))]
  const laneIds = [...new Set(cells.map((cell) => cell.dataset.laneId!))]
  const laneHeight = (BOARD_HEIGHT - HEADER_HEIGHT) / Math.max(1, laneIds.length)
  const getCellRect = (cell: HTMLElement) =>
    createRect(
      columnIds.indexOf(cell.dataset.columnId!) * COLUMN_WIDTH,
      boardTop + HEADER_HEIGHT + laneIds.indexOf(cell.dataset.laneId!) * laneHeight,
      COLUMN_WIDTH,
      laneHeight,
    )

  if (element.dataset.kanbanCell !== undefined) {
    return getCellRect(element)
  }

  if (element.dataset.kanbanColumn !== undefined) {
    const index = columnIds.indexOf(element.dataset.kanbanColumn)

    return createRect(index * COLUMN_WIDTH, boardTop, COLUMN_WIDTH, HEADER_HEIGHT)
  }

  if (element.dataset.kanbanLane !== undefined) {
    const top = boardTop + HEADER_HEIGHT + laneIds.indexOf(element.dataset.kanbanLane) * laneHeight

    return createRect(0, top, columnIds.length * COLUMN_WIDTH, 20)
  }

  const cell = element.closest<HTMLElement>('[data-kanban-cell]')

  if (cell && element.dataset.cardId !== undefined) {
    const { left, top } = getCellRect(cell)
    const index = [...cell.querySelectorAll('[data-card-id]')].indexOf(element)

    return createRect(left, top + index * CARD_HEIGHT, COLUMN_WIDTH, CARD_HEIGHT)
  }

  return createRect(0, boardTop, columnIds.length * COLUMN_WIDTH, BOARD_HEIGHT)
}

const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<T>(selector)
const card = (id: string) => $(`[data-card-id="${id}"]`)!
const cardsIn = (columnId: string, laneId = '__root__') =>
  [
    ...document.querySelectorAll<HTMLElement>(
      `[data-kanban-cell][data-column-id="${columnId}"][data-lane-id="${laneId}"] [data-card-id]`,
    ),
  ].map((element) => element.dataset.cardId)

function pointer(
  type: string,
  target: EventTarget,
  [clientX, clientY]: [number, number],
  init: Record<string, unknown> = {},
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX,
    clientY,
    button: 0,
    ...init,
  })

  Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: 'mouse', ...init })
  target.dispatchEvent(event)
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

const getCenter = (element: Element): [number, number] => {
  const { left, top, width, height } = element.getBoundingClientRect()

  return [left + width / 2, top + height / 2]
}

/** Presses an element and moves the pointer without letting go. */
async function dragOver(element: HTMLElement, to: [number, number]) {
  pointer('pointerdown', element, getCenter(element))
  pointer('pointermove', window, to)
  await nextFrame()
  await flush()
}

async function drag(element: HTMLElement, to: [number, number]) {
  await dragOver(element, to)
  pointer('pointerup', window, to)
  await flush()
}

const mounted: ReturnType<typeof mountWithProvider>[] = []

async function render(props: KanbanProps & Record<string, any> = {}) {
  const wrapper = mountWithProvider(Kanban as any, {
    defaultCards: createCards(),
    defaultColumns: createColumns(),
    dropAnimation: false,
    ...props,
  })

  mounted.push(wrapper)
  await flush()

  const { controller } = wrapper.findComponent({ name: 'Kanban' }).vm as unknown as KanbanExposed

  return controller
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function rect(this: HTMLElement) {
      return getRect(this)
    },
  )
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  if (vi.isFakeTimers()) {
    vi.advanceTimersByTime(0)
    vi.useRealTimers()
  }
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('dragging cards', () => {
  it('reorders within a column', async () => {
    await render()
    await drag(card('a'), [100, HEADER_HEIGHT + 3 * CARD_HEIGHT])

    expect(cardsIn('todo')).toEqual(['b', 'c', 'a'])
  })

  it('moves in front of a card of another column', async () => {
    const onChange = vi.fn()
    const controller = await render({ onChange })

    await drag(card('a'), [300, HEADER_HEIGHT + 5])

    expect(cardsIn('doing')).toEqual(['a', 'd'])
    expect(onChange).toHaveBeenCalledTimes(1)

    await controller.undo()
    await flush()
    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])
  })

  it('shows where the card would land, and a preview', async () => {
    await render()
    await dragOver(card('a'), [300, HEADER_HEIGHT + 5])

    const placeholder = $('[data-kanban-placeholder]')

    expect(placeholder?.closest<HTMLElement>('[data-kanban-cell]')?.dataset.columnId).toBe('doing')
    expect($('.mantine-Kanban-dragOverlay')?.textContent).toContain('Card a')

    pointer('pointerup', window, [300, HEADER_HEIGHT + 5])
    await flush()
    expect($('[data-kanban-placeholder]')).toBeNull()
    expect($('.mantine-Kanban-dragOverlay')).toBeNull()
  })

  it('moves every selected card, in order', async () => {
    const controller = await render()

    controller.setSelection(['a', 'c'])
    await flush()
    await drag(card('c'), [500, 500])

    expect(cardsIn('todo')).toEqual(['b'])
    expect(cardsIn('done')).toEqual(['e', 'a', 'c'])
  })

  it('moves between swimlanes', async () => {
    const controller = await render({
      defaultSwimlanes: createLanes(),
      defaultCards: [createCard('a', 'todo', { swimlaneId: 'web' })],
    })

    await drag(card('a'), [300, 500])

    expect(controller.getCard('a')).toMatchObject({ columnId: 'doing', swimlaneId: 'app' })
  })

  it('leaves the card where it is after escape', async () => {
    const onDragEnd = vi.fn()

    await render({ onDragEnd })
    await dragOver(card('a'), [300, 100])
    keydown(document.body, 'Escape')
    await flush()

    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])
    expect($('[data-kanban-placeholder]')).toBeNull()
    expect(onDragEnd).toHaveBeenCalledWith({ type: 'card', ids: ['a'], dropped: false })
  })

  it('does not start before the pointer moved far enough', async () => {
    const onDragStart = vi.fn()

    await render({ onDragStart })
    pointer('pointerdown', card('a'), [100, 60])
    pointer('pointermove', window, [102, 61])
    pointer('pointerup', window, [102, 61])
    await flush()

    expect(onDragStart).not.toHaveBeenCalled()
  })

  it('respects transitions, locks and custom conditions', async () => {
    const controller = await render({
      transitions: [{ from: 'todo', to: 'doing' }],
      defaultCards: [createCard('a'), createCard('b', 'todo', { locked: true }), createCard('c')],
      isCardDraggable: (item: KanbanCard) => item.id !== 'c',
    })

    await dragOver(card('a'), [500, 100])
    expect($('[data-kanban-cell][data-column-id="done"]')?.dataset.over).toBeTruthy()
    pointer('pointerup', window, [500, 100])
    await flush()
    expect(controller.getCard('a')?.columnId).toBe('todo')

    await drag(card('b'), [300, 100])
    await drag(card('c'), [300, 100])
    expect(controller.getCard('b')?.columnId).toBe('todo')
    expect(controller.getCard('c')?.columnId).toBe('todo')

    await drag(card('a'), [300, 100])
    expect(controller.getCard('a')?.columnId).toBe('doing')
  })

  it('starts on the handle only when there is one', async () => {
    await render({ withDragHandle: true })

    await drag(card('a'), [300, 100])
    expect(cardsIn('doing')).toEqual(['d'])

    const handle = card('a').querySelector<HTMLElement>('[data-kanban-handle]')!

    pointer('pointerdown', handle, [10, 60])
    pointer('pointermove', window, [300, 100])
    await nextFrame()
    pointer('pointerup', window, [300, 100])
    await flush()
    expect(cardsIn('doing')).toContain('a')
  })

  it('keeps the order that a sort decides about', async () => {
    const controller = await render({
      defaultView: { sort: { field: 'title', direction: 'asc' } },
    })

    await drag(card('a'), [100, 500])
    expect(controller.canUndo.value).toBe(false)

    await drag(card('a'), [300, 500])
    expect(cardsIn('doing')).toEqual(['a', 'd'])
  })

  it('stops when the card is removed meanwhile', async () => {
    const controller = await render()

    await dragOver(card('a'), [300, 100])
    controller.applyRemote({ type: 'card:delete', id: 'a' })
    await flush()

    expect($('[data-kanban-placeholder]')).toBeNull()
    pointer('pointerup', window, [300, 100])
    await flush()
    expect(cardsIn('doing')).toEqual(['d'])
  })
})

describe('dragging between boards', () => {
  it('moves cards to a board of the same group', async () => {
    const left = await render({ dragGroup: 'work' })
    const right = await render({
      dragGroup: 'work',
      defaultCards: [createCard('z')],
      mapIncomingCard: (item: KanbanCard) => ({ ...item, type: 'imported' }),
    })

    await drag(card('a'), [100, BOARD_HEIGHT + 500])

    expect(left.getCard('a')).toBeUndefined()
    expect(right.getCard('a')).toMatchObject({ columnId: 'todo', type: 'imported' })
  })

  it('keeps cards on boards without a common group', async () => {
    const left = await render({ dragGroup: 'one' })
    const right = await render({ dragGroup: 'two', defaultCards: [] })

    await drag(card('a'), [100, BOARD_HEIGHT + 500])

    expect(left.getCard('a')).toBeTruthy()
    expect(right.cards.value).toEqual([])
  })
})

describe('dragging columns and swimlanes', () => {
  it('reorders columns', async () => {
    const controller = await render()

    await drag($('[data-kanban-column="todo"]')!, [550, 10])

    expect(controller.columns.value.map((column) => column.id)).toEqual(['doing', 'done', 'todo'])
  })

  it('reorders swimlanes', async () => {
    const controller = await render({ defaultSwimlanes: createLanes() })

    await drag($('[data-kanban-lane="app"]')!, [50, HEADER_HEIGHT + 2])

    expect(controller.swimlanes.value.map((lane) => lane.id)).toEqual(['app', 'web'])
  })

  it('leaves locked columns in place', async () => {
    const [first, ...rest] = createColumns()
    const controller = await render({ defaultColumns: [{ ...first, locked: true }, ...rest] })

    await drag($('[data-kanban-column="todo"]')!, [550, 10])

    expect(controller.columns.value[0].id).toBe('todo')
  })
})

describe('drops from outside', () => {
  const drop = (type: string, target: Element, dataTransfer: object) => {
    const event = new Event(type, { bubbles: true, cancelable: true })

    Object.assign(event, { dataTransfer })
    target.dispatchEvent(event)

    return event
  }

  it('creates cards from what the application accepts', async () => {
    const controller = await render({
      externalDrop: {
        accept: (event: DragEvent) => event.dataTransfer!.types.includes('text/plain'),
        getCards: (event: DragEvent) => [{ title: event.dataTransfer!.getData('text/plain') }],
      },
    })
    const cell = $('[data-kanban-cell][data-column-id="doing"]')!
    const data = { types: ['text/plain'], getData: () => 'From a list' }

    expect(drop('dragover', cell, data).defaultPrevented).toBe(true)
    drop('drop', cell, data)
    await flush()

    expect(controller.getColumnCards('doing').map((item) => item.title)).toEqual([
      'Card d',
      'From a list',
    ])
  })

  it('attaches files that are dropped on a card', async () => {
    const controller = await render()
    const data = { types: ['Files'], files: [new File(['Hello'], 'notes.txt')] }

    expect(drop('dragover', $('[data-card-id="a"]')!, data).defaultPrevented).toBe(true)
    drop('drop', $('[data-card-id="a"]')!, data)
    await flush()

    expect(controller.getCard('a')?.attachments).toMatchObject([{ name: 'notes.txt', size: 5 }])
  })

  it('ignores everything else', async () => {
    await render()

    const cell = $('[data-kanban-cell][data-column-id="doing"]')!

    expect(drop('dragover', cell, { types: ['text/plain'] }).defaultPrevented).toBe(false)
  })
})

describe('touch', () => {
  const touchmove = () => {
    const event = new Event('touchmove', { bubbles: true, cancelable: true })

    $('[data-kanban-cell][data-column-id="todo"]')!.dispatchEvent(event)

    return event.defaultPrevented
  }

  it('keeps the browser from scrolling only while a card is dragged', async () => {
    await render({ activation: { touchDelay: 0 } })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    expect(touchmove()).toBe(false)

    pointer('pointerdown', card('a'), [100, 60], { pointerType: 'touch' })
    expect(touchmove()).toBe(false)

    await vi.advanceTimersByTimeAsync(0)
    expect(touchmove()).toBe(true)

    pointer('pointerup', window, [100, 60], { pointerType: 'touch' })
    await flush()
    expect(touchmove()).toBe(false)
  })

  it('does not open the menu of a card during a long press', async () => {
    await render()

    const menu = () => new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    const seen = vi.fn()

    card('a').addEventListener('contextmenu', seen)
    pointer('pointerdown', card('a'), [100, 60], { pointerType: 'touch' })
    card('a').dispatchEvent(menu())
    expect(seen).not.toHaveBeenCalled()

    pointer('pointerup', window, [100, 60], { pointerType: 'touch' })
    card('a').dispatchEvent(menu())
    expect(seen).toHaveBeenCalledOnce()
  })
})

describe('pointer session', () => {
  const start = (type: string) => {
    const handlers = { onStart: vi.fn(), onMove: vi.fn(), onEnd: vi.fn() }
    const element = document.body.appendChild(document.createElement('div'))

    element.addEventListener('pointerdown', (event) => startPointerSession(event, handlers), {
      once: true,
    })
    pointer('pointerdown', element, [0, 0], { pointerType: type })

    return handlers
  }

  it('lets a finger scroll, and drags after it rested', () => {
    vi.useFakeTimers()

    const scrolling = start('touch')

    pointer('pointermove', window, [0, 30], { pointerType: 'touch' })
    vi.advanceTimersByTime(500)
    expect(scrolling.onStart).not.toHaveBeenCalled()

    const dragging = start('touch')

    pointer('pointermove', window, [0, 3], { pointerType: 'touch' })
    vi.advanceTimersByTime(250)
    expect(dragging.onStart).toHaveBeenCalledTimes(1)

    pointer('pointermove', window, [0, 60], { pointerType: 'touch' })
    expect(dragging.onMove).toHaveBeenCalledWith({ x: 0, y: 60 })
    pointer('pointercancel', window, [0, 60], { pointerType: 'touch' })
    expect(dragging.onEnd).toHaveBeenCalledWith(true)
  })

  it('removes its listeners', () => {
    const added = vi.spyOn(window, 'addEventListener')
    const removed = vi.spyOn(window, 'removeEventListener')

    start('mouse')
    pointer('pointerup', window, [0, 0])

    const names = (spy: typeof added | typeof removed) =>
      spy.mock.calls.map(([name]) => name).sort()

    expect(names(added).length).toBeGreaterThan(0)
    expect(names(removed)).toEqual(names(added))
  })

  it('ignores other pointers', () => {
    const handlers = start('mouse')

    pointer('pointermove', window, [50, 50], { pointerId: 2 })
    expect(handlers.onStart).not.toHaveBeenCalled()
    pointer('pointerup', window, [0, 0])
  })
})

describe('collision detection', () => {
  const cell = (columnId: string, left: number, width: number): KanbanDropCell => ({
    laneId: '__root__',
    columnId,
    rect: { left, top: 0, width, height: 100 },
    element: document.createElement('div'),
  })
  const cells = [cell('narrow', 0, 100), cell('wide', 110, 400)]

  it.each([
    ['pointer', { x: 90, y: 50 }, 'narrow'],
    ['pointer', { x: 107, y: 50 }, 'wide'],
    ['center', { x: 90, y: 50 }, 'narrow'],
    ['overlap', { x: 90, y: 50 }, 'wide'],
  ] as const)('%s at %o finds %s', (detection, point, expected) => {
    const found = getCollisionDetector(detection)({
      pointer: point,
      dragRect: { left: 60, top: 0, width: 200, height: 50 },
      cells,
    })

    expect(found?.columnId).toBe(expected)
  })

  it('takes a function, and finds nothing without cells', () => {
    const input = { pointer: { x: 0, y: 0 }, dragRect: cells[0].rect, cells }

    expect(getCollisionDetector((value) => value.cells[1])(input)?.columnId).toBe('wide')
    expect(getCollisionDetector()({ ...input, cells: [] })).toBeNull()
  })

  it('intersects rectangles', () => {
    expect(intersectRects(cells[0].rect, cells[1].rect)).toBeNull()
    expect(intersectRects(cells[0].rect, { left: 50, top: 50, width: 100, height: 100 })).toEqual({
      left: 50,
      top: 50,
      width: 50,
      height: 50,
    })
  })
})

describe('auto-scroll', () => {
  it('gets faster towards the edge', () => {
    expect(getScrollSpeed(300, 0, 600)).toBe(0)
    expect(getScrollSpeed(28, 0, 600)).toBe(-9)
    expect(getScrollSpeed(0, 0, 600)).toBe(-18)
    expect(getScrollSpeed(700, 0, 600)).toBe(18)
    expect(getScrollSpeed(590, 0, 600, { threshold: 20, maxSpeed: 10 })).toBe(5)
    expect(getScrollSpeed(0, 0, 0)).toBe(0)
  })

  it('scrolls the innermost container that can move', () => {
    vi.restoreAllMocks()

    const createScroller = (canMove: boolean) => {
      const element = document.createElement('div')
      let top = 0

      element.getBoundingClientRect = () => createRect(0, 0, 200, 200)
      Object.defineProperty(element, 'scrollTop', {
        get: () => top,
        set: (value: number) => {
          top = canMove ? value : 0
        },
      })

      return element
    }
    const inner = createScroller(false)
    const outer = createScroller(true)

    expect(scrollAtEdges([inner, outer], { x: 100, y: 200 })).toBe(true)
    expect(outer.scrollTop).toBe(18)
    expect(scrollAtEdges([inner], { x: 100, y: 200 })).toBe(false)
    expect(scrollAtEdges([outer], { x: 100, y: 100 })).toBe(false)
  })
})

describe('virtualization', () => {
  it('renders the cards around the visible area', async () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(BOARD_HEIGHT)

    await render({
      defaultCards: Array.from({ length: 3000 }, (_, index) => createCard(`c${index}`)),
    })

    const count = document.querySelectorAll('[data-card-id]').length

    expect(count).toBeGreaterThan(4)
    expect(count).toBeLessThan(40)
  })

  it('renders everything when it is turned off', async () => {
    await render({
      virtualize: false,
      defaultCards: Array.from({ length: 120 }, (_, index) => createCard(`c${index}`)),
    })

    expect(document.querySelectorAll('[data-card-id]')).toHaveLength(120)
  })
})

it('can be rendered next to other content', () => {
  const wrapper = mountWithProvider({ setup: () => () => [h('p', 'Text'), h(Kanban as any)] })

  mounted.push(wrapper)
  expect(document.body.textContent).toContain('This board has no columns')
})
