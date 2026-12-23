import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, shallowRef } from 'vue'
import { flushPromises as flush } from '@vue/test-utils'
import { Kanban, type KanbanExposed, type KanbanProps } from '../components/Kanban'
import { createKanbanMemoryAdapter } from '../adapters/create-memory-adapter'
import type { KanbanCard } from '../types'
import { createCard, createCards, createColumns, createLanes, USERS } from './fixtures'
import { click, keydown, mountWithProvider } from './test-utils'

/** Queries the document, since dialogs and menus render in portals. */
const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<T>(selector)
const $$ = <T extends Element = HTMLElement>(selector: string) => [
  ...document.body.querySelectorAll<T>(selector),
]

const card = (id: string) => $(`[data-card-id="${id}"]`)!
const cell = (columnId: string, laneId = '__root__') =>
  $(`[data-kanban-cell][data-column-id="${columnId}"][data-lane-id="${laneId}"]`)!
const cardsIn = (columnId: string, laneId?: string) =>
  [...cell(columnId, laneId).querySelectorAll<HTMLElement>('[data-card-id]')].map(
    (element) => element.dataset.cardId,
  )
const button = (label: string) => $<HTMLButtonElement>(`button[aria-label="${label}"]`)!
const action = (id: string) => $<HTMLButtonElement>(`[data-action="${id}"]`)!
const buttonWithText = (text: string) =>
  $$<HTMLButtonElement>('button').find((element) => element.textContent?.trim() === text)!

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

const mounted: ReturnType<typeof mountWithProvider>[] = []

async function render(props: KanbanProps & Record<string, any> = {}, slots = {}) {
  const wrapper = mountWithProvider(
    Kanban as any,
    {
      ...(props.adapter ? {} : { defaultCards: createCards(), defaultColumns: createColumns() }),
      users: USERS,
      ...props,
    },
    slots,
  )

  mounted.push(wrapper)
  await flush()

  const { controller } = wrapper.findComponent({ name: 'Kanban' }).vm as unknown as KanbanExposed

  return { wrapper, controller }
}

async function openMenu(id: string) {
  card(id).dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }),
  )
  await flush()
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
  localStorage.clear()
})

describe('rendering', () => {
  it('draws columns with their cards and counts', async () => {
    await render()

    expect($$('[data-kanban-column] [role="heading"]').map((item) => item.textContent)).toEqual([
      'To do',
      'In progress',
      'Done',
    ])
    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])
    expect(cardsIn('doing')).toEqual(['d'])
    expect($('[data-kanban-column="todo"] [role="img"]')?.getAttribute('aria-label')).toBe(
      '3 cards',
    )
  })

  it('names the board, its columns and cards for assistive technology', async () => {
    await render({ defaultCards: [createCard('a', 'todo', { locked: true })] })

    expect($('[role="region"]')?.getAttribute('aria-label')).toBe('Kanban board')
    expect(cell('todo').querySelector('[role="list"]')?.getAttribute('aria-label')).toBe(
      'To do, 1 card',
    )
    expect(card('a').getAttribute('aria-label')).toBe('Card a, Locked')
    expect(card('a').getAttribute('aria-roledescription')).toBe('card')
  })

  it('draws the fields of a card', async () => {
    await render({
      labelOptions: [{ id: 'bug', name: 'Bug', color: 'red' }],
      defaultCards: [
        createCard('a', 'todo', {
          description: 'Some text',
          labelIds: ['bug'],
          priority: 'high',
          dueDate: '2030-05-04',
          assigneeIds: ['ann', 'bob'],
          checklist: [
            { id: '1', text: 'One', done: true },
            { id: '2', text: 'Two', done: false },
          ],
          data: { amount: 1200 },
        }),
      ],
      cardFields: [
        'title',
        'labels',
        'description',
        { name: 'data.amount', label: 'Amount', format: (value) => `$${value}` },
        'priority',
        'dueDate',
        'checklist',
        'assignees',
      ],
    })

    const text = card('a').textContent

    expect(text).toContain('Bug')
    expect(text).toContain('Some text')
    expect(text).toContain('$1200')
    expect(text).toContain('High')
    expect(text).toContain('May 4')
    expect(text).toContain('1/2')
    expect($('[aria-label="Ann Lee, Bob Stone"]')).toBeTruthy()
  })

  it('hides sections', async () => {
    await render({ sections: { toolbar: false, columnHeaders: false, addCard: false } })

    expect($('[role="group"][aria-label="Board toolbar"]')).toBeNull()
    expect($('[data-kanban-column]')).toBeNull()
    expect(cell('todo').textContent).not.toContain('Add card')
  })

  it('draws nested columns with a header that spans them', async () => {
    await render({
      defaultColumns: [
        { id: 'todo', title: 'To do' },
        { id: 'work', title: 'Work' },
        { id: 'doing', title: 'Doing', parentId: 'work' },
        { id: 'done', title: 'Done', parentId: 'work' },
      ],
    })

    expect($('[data-kanban-column="work"]')?.style.gridColumn).toBe('2 / span 2')
    expect($('[data-kanban-column="todo"]')?.style.gridRow).toBe('1 / span 2')
    expect(cardsIn('doing')).toEqual(['d'])
  })

  it('replaces the content of cards, headers and empty columns', async () => {
    await render(
      { defaultCards: [createCard('a')] },
      {
        card: ({ card: data }: any) => h('b', { class: 'custom' }, `#${data.id}`),
        columnHeader: ({ column }: any) => h('i', { class: 'header' }, column.title),
        emptyColumn: () => h('em', 'Nothing here'),
      },
    )

    expect(card('a').querySelector('.custom')?.textContent).toBe('#a')
    expect($$('.header')).toHaveLength(3)
    expect(cell('done').textContent).toContain('Nothing here')
  })

  it('takes a custom arrangement of its parts', async () => {
    await render(
      {},
      {
        default: ({ controller }: any) => [
          h('header', [h(Kanban.Search), h('output', `${controller.cards.value.length} cards`)]),
          h(Kanban.Board),
        ],
      },
    )

    expect($('header input[type="search"]')).toBeTruthy()
    expect($('output')?.textContent).toBe('5 cards')
    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])
    expect($('[aria-label="Board toolbar"]')).toBeNull()
  })

  it('follows the Styles API and the theme', async () => {
    await render({
      classNames: { root: 'my-root', card: 'my-card' },
      styles: { columnTitle: { fontSize: '20px' } },
      radius: 'xl',
      density: 'compact',
    })

    expect($('.my-root')?.classList.contains('mantine-Kanban-root')).toBe(true)
    expect(card('a').classList.contains('my-card')).toBe(true)
    expect($('.mantine-Kanban-columnTitle')?.style.fontSize).toBe('20px')
    expect($('.my-root')?.style.getPropertyValue('--kb-radius')).toBe('var(--mantine-radius-xl)')
    expect($('.my-root')?.style.getPropertyValue('--kb-gap')).toBe('6px')
  })

  it('respects selection and inline editing settings in keyboard shortcuts', async () => {
    const { controller } = await render({ selectable: false, inlineEditing: false })

    keydown(card('a'), 'a', { ctrlKey: true })
    keydown(card('a'), 'F2')
    await flush()

    expect(controller.selectedIds.value.size).toBe(0)
    expect(card('a').querySelector('input, textarea')).toBeNull()
  })

  it('cannot be used while disabled', async () => {
    const { controller } = await render({ disabled: true })

    expect($('[role="region"]')?.hasAttribute('inert')).toBe(true)
    expect((await controller.deleteCards('a')).rejection?.code).toBe('read-only')
  })
})

describe('states', () => {
  it('shows an empty board', async () => {
    await render({ defaultColumns: [], defaultCards: [] })

    expect($('[role="region"]')?.textContent).toContain('This board has no columns')
  })

  it('shows that it is loading, and then the board', async () => {
    const adapter = createKanbanMemoryAdapter({
      cards: createCards(),
      columns: createColumns(),
      latency: 20,
    })

    const wrapper = mountWithProvider(Kanban as any, { adapter })

    mounted.push(wrapper)
    await nextTick()
    expect($('[role="status"][aria-label="Loading board"]')).toBeTruthy()

    await vi.waitFor(() => expect(cardsIn('todo')).toEqual(['a', 'b', 'c']))
  })

  it('offers to try again after loading failed', async () => {
    const adapter = createKanbanMemoryAdapter({ cards: createCards(), columns: createColumns() })
    const load = vi.spyOn(adapter, 'load').mockRejectedValueOnce(new Error('Offline'))

    await render({ adapter })
    expect($('[role="alert"]')?.textContent).toContain('The board could not be loaded')

    click(buttonWithText('Try again'))
    await vi.waitFor(() => expect(cardsIn('todo')).toEqual(['a', 'b', 'c']))

    expect(load).toHaveBeenCalledTimes(2)
  })

  it('explains that nothing matches, and resets the query', async () => {
    const { controller } = await render()

    controller.search.value = 'nothing like this'
    await flush()
    expect(document.body.textContent).toContain('No cards match')

    click(buttonWithText('Clear filters'))
    await flush()
    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])
  })

  it('explains why a change was rejected', async () => {
    const onNotice = vi.fn()
    const { controller } = await render({
      onNotice,
      rules: [{ id: 'no', on: 'card:move', validate: () => 'Not on a Friday' }],
    })

    await controller.moveCards('a', { columnId: 'done' })
    await flush()

    expect($('[data-status="warning"]')?.textContent).toContain('Not on a Friday')
    expect(onNotice).toHaveBeenCalledWith({ status: 'warning', message: 'Not on a Friday' })
  })

  it('reverts a change that could not be saved, and says so', async () => {
    const adapter = createKanbanMemoryAdapter({
      cards: createCards(),
      columns: createColumns(),
      onPersist: () => {
        throw new Error('Offline')
      },
    })
    const { controller } = await render({ adapter })
    await vi.waitFor(() => expect(cardsIn('todo')).toEqual(['a', 'b', 'c']))

    const move = controller.moveCards('a', { columnId: 'done' })
    await nextTick()
    expect(cardsIn('done')).toEqual(['e', 'a'])

    await move
    await vi.waitFor(() => expect(cardsIn('todo')).toEqual(['a', 'b', 'c']))
    expect($('[data-status="error"]')?.textContent).toContain('could not be saved')
  })
})

describe('v-model', () => {
  it('reports changes and follows its props', async () => {
    const cards = shallowRef(createCards())
    const onUpdate = vi.fn((value: KanbanCard[]) => {
      cards.value = value
    })
    const wrapper = mountWithProvider({
      setup: () => () =>
        h(Kanban as any, {
          cards: cards.value,
          'onUpdate:cards': onUpdate,
          columns: createColumns(),
        }),
    })

    mounted.push(wrapper)
    await flush()

    const { controller } = wrapper.findComponent({ name: 'Kanban' }).vm as unknown as KanbanExposed

    await controller.moveCards('a', { columnId: 'done' })
    await flush()
    expect(onUpdate).toHaveBeenCalledTimes(1)
    expect(cardsIn('done')).toEqual(['e', 'a'])

    cards.value = [createCard('z', 'doing')]
    await flush()
    expect(cardsIn('doing')).toEqual(['z'])
    expect(cardsIn('done')).toEqual([])
  })

  it('binds search, grouping, sort and selection', async () => {
    const onSearch = vi.fn()
    const onSort = vi.fn()
    const onGroupBy = vi.fn()
    const onSelected = vi.fn()
    const { controller } = await render({
      'onUpdate:search': onSearch,
      'onUpdate:sort': onSort,
      'onUpdate:groupBy': onGroupBy,
      'onUpdate:selectedIds': onSelected,
    })

    type($<HTMLInputElement>('input[type="search"]')!, 'card a')
    controller.sort.value = { field: 'title', direction: 'desc' }
    controller.groupBy.value = ['priority']
    controller.setSelection(['b'])
    await flush()

    expect(onSearch).toHaveBeenLastCalledWith('card a')
    expect(onSort).toHaveBeenLastCalledWith({ field: 'title', direction: 'desc' })
    expect(onGroupBy).toHaveBeenLastCalledWith(['priority'])
    expect(onSelected).toHaveBeenLastCalledWith(['b'])
  })
})

describe('keyboard', () => {
  it('has one tab stop per column and moves with the arrow keys', async () => {
    await render()

    expect($$('[data-card-id][tabindex="0"]').map((item) => item.dataset.cardId)).toEqual([
      'a',
      'd',
      'e',
    ])

    card('a').focus()
    keydown(card('a'), 'ArrowDown')
    await flush()
    expect(document.activeElement).toBe(card('b'))
    expect(card('b').tabIndex).toBe(0)
    expect(card('a').tabIndex).toBe(-1)

    keydown(card('b'), 'End')
    await flush()
    expect(document.activeElement).toBe(card('c'))

    keydown(card('c'), 'ArrowRight')
    await flush()
    expect(document.activeElement).toBe(card('d'))

    keydown(card('d'), 'ArrowRight')
    await flush()
    expect(document.activeElement).toBe(card('e'))
  })

  it('moves a card and tells where it is', async () => {
    const { controller } = await render()
    const live = $('[aria-live="assertive"]')!

    card('b').focus()
    keydown(card('b'), ' ')
    await flush()
    expect(live.textContent).toContain('Picked up Card b. Position 2 of 3 in To do.')
    expect($('[data-kanban-placeholder]')).toBeTruthy()

    keydown(card('b'), 'ArrowRight')
    await flush()
    expect(cell('doing').querySelector('[data-kanban-placeholder]')).toBeTruthy()
    expect(live.textContent).toContain('in In progress')

    keydown(card('b'), 'Home')
    keydown(card('b'), ' ')
    await flush()

    expect(live.textContent).toContain('Card b was dropped at position 1 of 2 in In progress.')
    expect(cardsIn('doing')).toEqual(['b', 'd'])
    expect(document.activeElement).toBe(card('b'))
    expect(controller.canUndo.value).toBe(true)
  })

  it('cancels a move with escape', async () => {
    const { controller } = await render()

    card('a').focus()
    keydown(card('a'), ' ')
    await flush()
    keydown(card('a'), 'ArrowRight')
    keydown(card('a'), 'Escape')
    await flush()

    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])
    expect(controller.canUndo.value).toBe(false)
    expect(document.activeElement).toBe(card('a'))
    expect($('[data-kanban-placeholder]')).toBeNull()
  })

  it('does not pick up cards that cannot be moved', async () => {
    await render({ readOnly: true })

    card('a').focus()
    keydown(card('a'), ' ')
    await flush()

    expect($('[data-kanban-placeholder]')).toBeNull()
  })

  it('selects, renames, duplicates, deletes and undoes', async () => {
    const { controller } = await render({ confirmDelete: false })

    card('a').focus()
    keydown(card('a'), ' ', { ctrlKey: true })
    await flush()
    expect(controller.selectedIds.value.has('a')).toBe(true)
    keydown(card('a'), 'Escape')
    await flush()
    expect(controller.selectedIds.value.size).toBe(0)

    keydown(card('a'), 'F2')
    await flush()

    const input = card('a').querySelector('textarea')!

    expect(document.activeElement).toBe(input)
    type(input, 'New title')
    keydown(input, 'Enter')
    await flush()
    expect(controller.getCard('a')?.title).toBe('New title')
    expect(document.activeElement).toBe(card('a'))

    keydown(card('a'), 'd', { ctrlKey: true })
    await flush()
    expect(controller.cards.value).toHaveLength(6)

    keydown(card('b'), 'Delete')
    await flush()
    expect(controller.getCard('b')).toBeUndefined()

    keydown(card('a'), 'z', { ctrlKey: true })
    await flush()
    expect(controller.getCard('b')).toBeTruthy()
  })

  it('focuses the next card after the focused one was deleted', async () => {
    await render({ confirmDelete: false })

    card('b').focus()
    keydown(card('b'), 'Delete')
    await vi.waitFor(() => expect(document.activeElement).toBe(card('c')))
  })

  it('extends the selection with shift', async () => {
    const { controller } = await render()

    card('a').focus()
    keydown(card('a'), 'ArrowDown', { shiftKey: true })
    await flush()
    keydown(card('b'), 'ArrowDown', { shiftKey: true })
    await flush()

    expect([...controller.selectedIds.value]).toEqual(['a', 'b', 'c'])
  })

  it('leaves the keys of fields alone', async () => {
    const { controller } = await render()
    const input = $<HTMLInputElement>('input[type="search"]')!

    input.focus()
    keydown(input, 'Delete')
    keydown(input, 'a', { ctrlKey: true })
    await flush()

    expect(controller.cards.value).toHaveLength(5)
    expect(controller.selectedIds.value.size).toBe(0)
  })

  it('turns shortcuts off', async () => {
    const { controller } = await render({ shortcuts: false, confirmDelete: false })

    keydown(card('a'), 'Delete')
    await flush()

    expect(controller.getCard('a')).toBeTruthy()
  })
})

describe('selection', () => {
  it('follows modifier keys, and offers bulk actions', async () => {
    const { controller } = await render({ confirmDelete: false })

    click(card('a'), { ctrlKey: true })
    click(card('c'), { shiftKey: true })
    await flush()

    expect([...controller.selectedIds.value]).toEqual(['a', 'b', 'c'])

    const bar = $('[role="toolbar"][aria-label="Selected cards"]')!

    expect(bar.textContent).toContain('3 cards')
    click(bar.querySelector('[data-action="delete"]')!)
    await flush()

    expect(cardsIn('todo')).toEqual([])
    expect($('[role="toolbar"]')).toBeNull()

    await controller.undo()
    await flush()
    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])
  })

  it('selects with the checkbox of a card, without opening it', async () => {
    const onCardOpen = vi.fn()
    const { controller } = await render({ onCardOpen })
    const checkbox = $<HTMLInputElement>('input[aria-label="Select Card a"]')!

    checkbox.click()
    await flush()

    expect([...controller.selectedIds.value]).toEqual(['a'])
    expect(onCardOpen).not.toHaveBeenCalled()
  })

  it('selects instead of opening on click when asked to', async () => {
    const onCardOpen = vi.fn()
    const { controller } = await render({ cardClick: 'select', onCardOpen })

    click(card('a'))
    click(card('b'))
    expect([...controller.selectedIds.value]).toEqual(['b'])

    card('b').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    expect(onCardOpen).toHaveBeenCalledTimes(1)
  })
})

describe('menus', () => {
  it('moves a card without dragging it', async () => {
    await render()
    await openMenu('a')

    expect(
      action('moveUp').hasAttribute('disabled') || action('moveUp').dataset.disabled,
    ).toBeTruthy()

    click(action('moveToBottom'))
    await flush()
    expect(cardsIn('todo')).toEqual(['b', 'c', 'a'])
    expect($('[aria-live="assertive"]')?.textContent).toContain('Card a is at position 3 of 3')

    await openMenu('a')
    click(action('moveTo'))
    await flush()
    click(action('moveTo:done'))
    await flush()
    expect(cardsIn('done')).toEqual(['e', 'a'])
  })

  it('leaves out what is not permitted', async () => {
    await render({ permissions: { 'card:delete': false, 'card:create': false } })
    await openMenu('a')

    expect(action('delete')).toBeNull()
    expect(action('duplicate')).toBeNull()
    expect(action('rename')).toBeTruthy()
    expect(cell('todo').textContent).not.toContain('Add card')
  })

  it('runs custom actions', async () => {
    const run = vi.fn()

    await render({
      cardMenu: ['open', 'divider', { id: 'ship', label: 'Ship it', run }],
    })
    await openMenu('a')
    click(action('ship'))
    await flush()

    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0][0].cards.map((item: KanbanCard) => item.id)).toEqual(['a'])
  })

  it('asks before deleting', async () => {
    const { controller } = await render()

    await openMenu('a')
    click(action('delete'))
    await flush()

    const dialog = $('[role="dialog"]')!

    expect(dialog.textContent).toContain('The card is removed from the board.')
    expect(controller.getCard('a')).toBeTruthy()

    click([...dialog.querySelectorAll('button')].find((item) => item.textContent === 'Delete')!)
    await flush()
    expect(controller.getCard('a')).toBeUndefined()
  })

  it('renames, moves, collapses and hides columns', async () => {
    const { controller } = await render()
    const open = async (title: string) => {
      click(button(`Actions for column ${title}`))
      await flush()
    }

    await open('To do')
    click(action('moveColumnRight'))
    await flush()
    expect(controller.columns.value.map((column) => column.id)).toEqual(['doing', 'todo', 'done'])

    await open('To do')
    click(action('collapseColumn'))
    await flush()
    expect(cell('todo').dataset.collapsed).toBe('true')
    expect(cardsIn('todo')).toEqual([])
    click(button('Expand column To do'))
    await flush()
    expect(cardsIn('todo')).toEqual(['a', 'b', 'c'])

    await open('To do')
    click(action('renameColumn'))
    await flush()

    const input = $<HTMLInputElement>('[data-kanban-column="todo"] input')!

    type(input, 'Backlog')
    keydown(input, 'Enter')
    await flush()
    expect(controller.getColumn('todo')?.title).toBe('Backlog')

    await open('Backlog')
    click(action('hideColumn'))
    await flush()
    expect($('[data-kanban-column="todo"]')).toBeNull()
  })
})

describe('adding', () => {
  it('adds cards in a column, one after the other', async () => {
    const { controller } = await render()

    click(cell('doing').querySelector('button[aria-label="Add card to In progress"]')!)
    await flush()

    const input = cell('doing').querySelector('textarea')!

    expect(document.activeElement).toBe(input)
    type(input, 'First')
    keydown(input, 'Enter')
    await flush()
    type(input, 'Second')
    keydown(input, 'Enter')
    await flush()

    expect(controller.getColumnCards('doing').map((item) => item.title)).toEqual([
      'Card d',
      'First',
      'Second',
    ])

    keydown(input, 'Escape')
    await flush()
    expect(cell('doing').querySelector('textarea')).toBeNull()
  })

  it('puts new cards into the group they are added to', async () => {
    const { controller } = await render({
      defaultView: { groupBy: ['assignee'] },
      defaultCards: [createCard('a', 'todo', { assigneeIds: ['ann'] }), createCard('b')],
    })
    const lane = 'assignee:ann'

    click(cell('doing', lane).querySelector('button')!)
    await flush()

    const input = cell('doing', lane).querySelector('textarea')!

    type(input, 'For Ann')
    keydown(input, 'Enter')
    await flush()

    expect(controller.cards.value.at(-1)).toMatchObject({
      title: 'For Ann',
      columnId: 'doing',
      assigneeIds: ['ann'],
    })
  })

  it('adds columns and swimlanes', async () => {
    const { controller } = await render({
      defaultSwimlanes: createLanes(),
      sections: { addColumn: true, addSwimlane: true },
    })

    click(button('Add column'))
    await flush()

    const column = $<HTMLInputElement>('input[aria-label="Column title"]')!

    type(column, 'Archive')
    keydown(column, 'Enter')
    await flush()
    expect(controller.columns.value.at(-1)?.title).toBe('Archive')

    click(buttonWithText('Add swimlane'))
    await flush()

    const lane = $<HTMLInputElement>('input[aria-label="Swimlane title"]')!

    type(lane, 'Desktop')
    keydown(lane, 'Enter')
    await flush()
    expect(controller.swimlanes.value.at(-1)?.title).toBe('Desktop')
  })
})

describe('swimlanes', () => {
  const lanes = createLanes()
  const cards = [
    createCard('a', 'todo', { swimlaneId: 'web' }),
    createCard('b', 'todo', { swimlaneId: 'app' }),
    createCard('c', 'doing', { swimlaneId: 'app' }),
  ]

  it('draws, counts and collapses them', async () => {
    await render({ defaultSwimlanes: lanes, defaultCards: cards })

    expect(cardsIn('todo', 'web')).toEqual(['a'])
    expect(cardsIn('todo', 'app')).toEqual(['b'])
    expect($('[data-kanban-lane="app"] [role="img"]')?.textContent?.trim()).toBe('2')

    const toggle = $<HTMLButtonElement>('[data-kanban-lane="app"] button[aria-expanded]')!

    click(toggle)
    await flush()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(cell('todo', 'app')).toBeNull()
  })

  it('shows limits of single cells', async () => {
    await render({
      defaultSwimlanes: lanes,
      defaultCards: cards,
      defaultColumns: [
        { id: 'todo', title: 'To do' },
        { id: 'doing', title: 'Doing', limit: { max: 0, scope: 'cell' } },
      ],
    })

    expect(cell('doing', 'app').dataset.limit).toBe('above')
    expect(cell('doing', 'web').dataset.limit).toBe('reached')
    expect(cell('todo', 'app').dataset.limit).toBeUndefined()
  })

  it('moves between them with the keyboard', async () => {
    await render({ defaultSwimlanes: lanes, defaultCards: cards })

    card('a').focus()
    keydown(card('a'), 'ArrowDown')
    await flush()
    expect(document.activeElement).toBe(card('b'))

    keydown(card('b'), ' ')
    await flush()
    keydown(card('b'), 'ArrowUp')
    keydown(card('b'), 'Enter')
    await flush()
    expect(cardsIn('todo', 'web')).toEqual(['a', 'b'])
  })
})

describe('editor', () => {
  const field = (name: string) => $<HTMLInputElement>(`[role="dialog"] [data-field="${name}"]`)!

  it('saves only what was changed, as one step', async () => {
    const onChange = vi.fn()
    const { controller } = await render({ onChange })

    click(card('a'))
    await flush()
    expect(field('title').value).toBe('Card a')

    type(field('title'), 'Edited')
    type(field('dueDate'), '2030-01-02')
    await flush()
    click(buttonWithText('Save'))
    await flush()

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0].operation).toEqual({
      type: 'card:update',
      updates: [{ id: 'a', changes: { title: 'Edited', dueDate: '2030-01-02' } }],
    })
    expect(controller.getCard('a')).toMatchObject({ title: 'Edited', dueDate: '2030-01-02' })
  })

  it('saves an allowed custom field without overwriting protected fields', async () => {
    const { controller } = await render({
      defaultCards: [createCard('a', 'todo', { data: { amount: 50 } })],
      editorFields: [{ name: 'data.amount' }, { name: 'data.invoice' }],
      permissions: { 'card:update': ({ field }) => field === 'data.invoice' },
    })

    click(card('a'))
    await flush()
    expect(field('data.amount').disabled).toBe(true)
    type(field('data.invoice'), 'INV-1')
    controller.applyRemote({
      type: 'card:upsert',
      card: createCard('a', 'todo', { data: { amount: 75 } }),
    })
    await flush()
    click(buttonWithText('Save'))
    await flush()
    expect(controller.getCard('a')?.data).toEqual({ amount: 75, invoice: 'INV-1' })
  })

  it('checks required and custom fields', async () => {
    const { controller } = await render({
      editorFields: [
        'title',
        {
          name: 'data.amount',
          label: 'Amount',
          type: 'number',
          required: true,
          validate: (value) => (value < 0 ? 'Has to be positive' : null),
        },
      ],
    })

    click(card('a'))
    await vi.waitFor(() =>
      expect($('[role="dialog"]')?.contains(document.activeElement)).toBe(true),
    )
    type(field('title'), ' ')
    click(buttonWithText('Save'))
    await flush()

    expect($('[role="dialog"]')?.textContent).toContain('Fill in first: Title.')
    expect($('[role="dialog"]')?.textContent).toContain('Fill in first: Amount.')
    expect(document.activeElement).toBe(field('title'))

    type(field('title'), 'Deal')
    type(field('data.amount'), '500')
    await flush()
    click(buttonWithText('Save'))
    await flush()
    expect(controller.getCard('a')).toMatchObject({ title: 'Deal', data: { amount: 500 } })
  })

  it('shows why the board rejected the changes, and keeps them', async () => {
    const { controller } = await render({
      rules: [{ id: 'freeze', on: 'card:update', validate: () => 'The sprint is frozen' }],
    })

    click(card('a'))
    await flush()
    type(field('title'), 'Edited')
    await flush()
    click(buttonWithText('Save'))
    await flush()

    expect($('[role="dialog"] [role="alert"]')?.textContent).toContain('The sprint is frozen')
    expect(field('title').value).toBe('Edited')
    expect(controller.getCard('a')?.title).toBe('Card a')
  })

  it('asks before changes are lost', async () => {
    const { controller } = await render()

    click(card('a'))
    await flush()
    type(field('title'), 'Edited')
    await flush()
    click(buttonWithText('Cancel'))
    await flush()

    expect(document.body.textContent).toContain('Discard changes?')
    click(buttonWithText('Discard'))
    await flush()
    expect(controller.getCard('a')?.title).toBe('Card a')
  })

  it('keeps a checklist, comments and dependencies', async () => {
    const { controller } = await render({ currentUser: USERS[0] })

    click(card('a'))
    await flush()

    const item = $<HTMLInputElement>('[role="dialog"] input[aria-label="Add item"]')!

    type(item, 'Write tests')
    await flush()
    keydown(item, 'Enter')
    await flush()

    const comment = $<HTMLTextAreaElement>('textarea[aria-label="Write a comment"]')!

    type(comment, 'On it')
    await flush()
    click(buttonWithText('Comment'))
    await flush()
    expect(controller.getCard('a')?.comments).toMatchObject([{ body: 'On it', authorId: 'ann' }])

    click(buttonWithText('Save'))
    await flush()
    expect(controller.getCard('a')?.checklist).toMatchObject([{ text: 'Write tests', done: false }])
    expect(controller.getCard('a')?.comments).toHaveLength(1)
  })

  it('does not link to unsafe addresses', async () => {
    await render({
      defaultCards: [
        createCard('a', 'todo', {
          attachments: [
            { id: '1', name: 'evil', url: `${'java'}script:alert(1)` },
            { id: '2', name: 'good', url: 'https://example.com/a.pdf' },
          ],
        }),
      ],
    })

    click(card('a'))
    await flush()

    expect($$<HTMLAnchorElement>('[role="dialog"] a').map((link) => link.href)).toEqual([
      'https://example.com/a.pdf',
    ])
  })

  it('creates cards with the complete form', async () => {
    const { controller } = await render({ addCardMode: 'editor', defaultSwimlanes: createLanes() })

    click(cell('doing', 'app').querySelector('button')!)
    await flush()
    type(field('title'), 'From the form')
    await flush()
    click(buttonWithText('Create'))
    await flush()

    expect(controller.cards.value.at(-1)).toMatchObject({
      title: 'From the form',
      columnId: 'doing',
      swimlaneId: 'app',
    })
  })

  it('leaves editing to the application', async () => {
    const onCardOpen = vi.fn()

    await render({ editor: 'none', onCardOpen })
    click(card('a'))
    await flush()

    expect(onCardOpen.mock.calls[0][0].id).toBe('a')
    expect($('[role="dialog"]')).toBeNull()
  })

  it('cannot save a read-only card', async () => {
    await render({ readOnly: true })
    click(card('a'))
    await flush()

    expect(field('title').disabled).toBe(true)
    expect(buttonWithText('Save')).toBeUndefined()
    expect(buttonWithText('Close')).toBeTruthy()
  })
})

describe('toolbar', () => {
  it('filters, groups and sorts', async () => {
    const { controller } = await render({
      defaultCards: [
        createCard('a', 'todo', { priority: 'low' }),
        createCard('b', 'todo', { priority: 'urgent' }),
      ],
    })

    click(buttonWithText('Sort'))
    await flush()
    click($$('[role="menuitemradio"]').find((item) => item.textContent?.trim() === 'Priority')!)
    await flush()
    click($$('[role="menuitemradio"]').find((item) => item.textContent?.trim() === 'Descending')!)
    await flush()
    expect(cardsIn('todo')).toEqual(['b', 'a'])
    expect(controller.isManualOrder.value).toBe(false)

    click(buttonWithText('Group by'))
    await flush()
    click($$('[role="menuitemcheckbox"]').find((item) => item.textContent?.trim() === 'Priority')!)
    await flush()
    expect(cardsIn('todo', 'priority:urgent')).toEqual(['b'])
    // Every priority has a lane, so that cards can be moved into it.
    expect($$('[data-kanban-lane]')).toHaveLength(4)
  })

  it('switches between views', async () => {
    const onViewChange = vi.fn()
    const { controller } = await render({
      views: [
        { id: 'all', label: 'Everything', state: {} },
        { id: 'priority', label: 'By priority', state: { groupBy: ['priority'] } },
      ],
      onViewChange,
    })

    click(buttonWithText('Views: Everything'))
    await flush()
    click($$('[role="menuitemradio"]').find((item) => item.textContent?.trim() === 'By priority')!)
    await flush()

    expect(controller.groupBy.value).toEqual(['priority'])
    expect(onViewChange.mock.calls[0][0].id).toBe('priority')
    expect(buttonWithText('Views: By priority')).toBeTruthy()

    controller.search.value = 'x'
    await flush()
    expect(buttonWithText('Views: Custom view')).toBeTruthy()
  })
})

describe('resizing', () => {
  it('works with the keyboard', async () => {
    const { controller } = await render()
    const handle = $('[role="separator"][aria-label="Resize column To do"]')!

    expect(handle.getAttribute('aria-valuenow')).toBe('288')
    keydown(handle, 'ArrowRight')
    await flush()
    expect(controller.columnWidths.value).toEqual({ todo: 304 })
    expect(handle.getAttribute('aria-valuenow')).toBe('304')

    keydown(handle, 'Home')
    await flush()
    expect(controller.columnWidths.value).toEqual({ todo: 200 })

    keydown(handle, 'Enter')
    await flush()
    expect(controller.columnWidths.value).toEqual({})
  })
})

describe('virtualization', () => {
  const manyCards = (count: number) =>
    Array.from({ length: count }, (_, index) => createCard(`c${index}`, 'todo'))

  /** Places the whole board far below the visible area. */
  const placeOutside = () =>
    vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, 5000, 300, 400))

  afterEach(() => vi.restoreAllMocks())

  it('renders all cards of a small board that is not visible', async () => {
    placeOutside()

    const { wrapper } = await render({ defaultCards: manyCards(12) })

    expect(wrapper.element.querySelectorAll('[data-card-id]')).toHaveLength(12)
  })

  it('skips large boards that are not visible, unless told otherwise', async () => {
    placeOutside()

    const { wrapper } = await render({ defaultCards: manyCards(201) })
    const complete = await render({ defaultCards: manyCards(201), virtualize: false })

    expect(wrapper.element.querySelectorAll('[data-card-id]')).toHaveLength(0)
    expect(complete.wrapper.element.querySelectorAll('[data-card-id]')).toHaveLength(201)
  })
})
