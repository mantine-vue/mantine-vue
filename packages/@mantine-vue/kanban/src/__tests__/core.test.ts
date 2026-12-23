// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { aggregateCards, getLimitStatus } from '../core/aggregate'
import {
  createCells,
  createColumnLayout,
  createLaneLayout,
  getCellKey,
  UNASSIGNED_LANE_ID,
} from '../core/layout'
import { reduceBoard } from '../core/operations'
import { applyPatch, createPatch, invertPatch, toActivities, toChangeSet } from '../core/patch'
import { createRolePermissions } from '../core/permissions'
import {
  countActiveFilters,
  createSearchPredicate,
  isOverdue,
  matchesFilters,
  sortCards,
  type KanbanQueryContext,
} from '../core/query'
import { cardsToCsv, parseBoard, parseCsvCards, serializeBoard } from '../core/transfer'
import { getFieldValue, setFieldValue } from '../core/utils'
import { DEFAULT_KANBAN_LABELS, getRejectionMessage, mergeKanbanLabels } from '../labels'
import type { KanbanBoardData, KanbanCard, KanbanColumn, KanbanOperation } from '../types'
import { createCard, createCards, createColumns, createLanes, idsIn } from './fixtures'

const createBoard = (rest: Partial<KanbanBoardData> = {}): KanbanBoardData => ({
  cards: createCards(),
  columns: createColumns(),
  swimlanes: [],
  ...rest,
})

const NONE: ReadonlySet<string> = new Set()

const context = (rest: Partial<KanbanQueryContext> = {}): KanbanQueryContext => ({
  users: new Map([['ann', { id: 'ann', name: 'Ann Lee' }]]),
  labels: new Map([['bug', { id: 'bug', name: 'Bug' }]]),
  priorities: new Map([
    ['high', { id: 'high', label: 'High', weight: 3 }],
    ['low', { id: 'low', label: 'Low', weight: 1 }],
  ]),
  isDone: (card) => card.columnId === 'done',
  isBlocked: () => false,
  ...rest,
})

describe('reduceBoard', () => {
  const move = (
    to: Partial<Extract<KanbanOperation, { type: 'card:move' }>['to']>,
    cardIds = ['a'],
    board = createBoard(),
  ) =>
    reduceBoard(board, { type: 'card:move', cardIds, to: { columnId: 'todo', ...to } }).board.cards

  it('moves a card in front of another one', () => {
    expect(idsIn(move({ beforeId: 'c' }), 'todo')).toEqual(['b', 'a', 'c'])
  })

  it('moves a card to the end of a column', () => {
    expect(idsIn(move({ columnId: 'doing', beforeId: null }), 'doing')).toEqual(['d', 'a'])
  })

  it('moves a card to an index of a column', () => {
    expect(idsIn(move({ columnId: 'doing', index: 0 }), 'doing')).toEqual(['a', 'd'])
    expect(idsIn(move({ columnId: 'doing', index: 9 }), 'doing')).toEqual(['d', 'a'])
  })

  it('moves several cards in the order of the operation', () => {
    expect(idsIn(move({ columnId: 'done', beforeId: 'e' }, ['c', 'a']), 'done')).toEqual([
      'c',
      'a',
      'e',
    ])
  })

  it('keeps the place when cards are dropped in front of themselves', () => {
    expect(idsIn(move({ beforeId: 'b' }, ['a', 'b']), 'todo')).toEqual(['a', 'b', 'c'])
    expect(idsIn(move({ beforeId: 'c' }, ['c']), 'todo')).toEqual(['a', 'b', 'c'])
  })

  it('changes only the swimlane that is given', () => {
    const board = createBoard({ cards: [createCard('a', 'todo', { swimlaneId: 'web' })] })

    expect(move({ columnId: 'done' }, ['a'], board)[0].swimlaneId).toBe('web')
    expect(move({ swimlaneId: null }, ['a'], board)[0].swimlaneId).toBeNull()
  })

  it('keeps the identity of untouched entities', () => {
    const board = createBoard()
    const next = reduceBoard(board, {
      type: 'card:update',
      updates: [{ id: 'a', changes: { title: 'New' } }],
    }).board

    expect(next.cards[0]).not.toBe(board.cards[0])
    expect(next.cards[1]).toBe(board.cards[1])
    expect(next.columns).toBe(board.columns)
  })

  it('merges custom data key by key', () => {
    const board = createBoard({ cards: [createCard('a', 'todo', { data: { x: 1, y: 2 } })] })
    const next = reduceBoard(board, {
      type: 'card:update',
      updates: [{ id: 'a', changes: { data: { y: 3 } } }],
    }).board

    expect(next.cards[0].data).toEqual({ x: 1, y: 3 })
  })

  it('removes references to deleted cards', () => {
    const board = createBoard({
      cards: [
        createCard('a'),
        createCard('b', 'todo', {
          parentId: 'a',
          dependencies: [
            { cardId: 'a', type: 'blocked-by' },
            { cardId: 'z', type: 'relates-to' },
          ],
        }),
      ],
    })
    const [card] = reduceBoard(board, { type: 'card:delete', cardIds: ['a'] }).board.cards

    expect(card.parentId).toBeNull()
    expect(card.dependencies).toEqual([{ cardId: 'z', type: 'relates-to' }])
  })

  it('deletes a column with its nested columns, and moves or deletes the cards', () => {
    const board = createBoard({
      columns: [...createColumns(), { id: 'review', title: 'Review', parentId: 'doing' }],
      cards: [createCard('a', 'review'), createCard('b')],
    })

    const deleted = reduceBoard(board, { type: 'column:delete', id: 'doing' }).board
    const moved = reduceBoard(board, {
      type: 'column:delete',
      id: 'doing',
      moveCardsTo: 'done',
    }).board

    expect(deleted.columns.map((column) => column.id)).toEqual(['todo', 'done'])
    expect(deleted.cards.map((card) => card.id)).toEqual(['b'])
    expect(moved.cards[0].columnId).toBe('done')
  })

  it('keeps the cards of a deleted swimlane', () => {
    const board = createBoard({
      swimlanes: createLanes(),
      cards: [createCard('a', 'todo', { swimlaneId: 'web' })],
    })

    expect(
      reduceBoard(board, { type: 'swimlane:delete', id: 'web' }).board.cards[0].swimlaneId,
    ).toBeNull()
  })

  it('does not move a column into its own subtree', () => {
    const columns: KanbanColumn[] = [
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B', parentId: 'a' },
    ]
    const { board, touched } = reduceBoard(createBoard({ columns }), {
      type: 'column:move',
      id: 'a',
      beforeId: null,
      parentId: 'b',
    })

    expect(board.columns).toEqual(columns)
    expect(touched.columns.size).toBe(0)
  })
})

describe('patches', () => {
  const operations: KanbanOperation[] = [
    {
      type: 'card:add',
      cards: [createCard('x'), createCard('y')],
      to: { columnId: 'todo', index: 1 },
    },
    { type: 'card:update', updates: [{ id: 'b', changes: { title: 'New', data: { x: 1 } } }] },
    { type: 'card:move', cardIds: ['a', 'b'], to: { columnId: 'done' } },
    { type: 'card:move', cardIds: ['c', 'a'], to: { columnId: 'todo', beforeId: 'b' } },
    { type: 'card:move', cardIds: ['a', 'b', 'c', 'd'], to: { columnId: 'done', beforeId: null } },
    { type: 'card:delete', cardIds: ['a', 'c', 'e'] },
    { type: 'column:move', id: 'done', beforeId: 'todo' },
    { type: 'column:delete', id: 'todo' },
    { type: 'column:add', column: { id: 'new', title: 'New' }, beforeId: 'doing' },
    {
      type: 'board:import',
      board: { cards: [createCard('b', 'q')], columns: [{ id: 'q', title: 'Q' }], swimlanes: [] },
    },
  ]

  it.each(operations.map((operation) => [operation.type, operation] as const))(
    '%s can be undone and redone',
    (_name, operation) => {
      const before = createBoard()
      const { board: after, touched } = reduceBoard(before, operation)
      const patch = createPatch(before, after, touched)

      expect(applyPatch(after, invertPatch(patch))).toEqual(before)
      expect(applyPatch(before, patch)).toEqual(after)
    },
  )

  it('undoes random sequences of moves', () => {
    let seed = 7
    const random = (max: number) => {
      seed = (seed * 16807) % 2147483647
      return seed % max
    }
    const columns = ['todo', 'doing', 'done']
    let board = createBoard({
      cards: Array.from({ length: 12 }, (_, index) => createCard(`${index}`, columns[index % 3])),
    })

    for (let step = 0; step < 300; step += 1) {
      const before = board
      const cardIds = [...new Set([`${random(12)}`, `${random(12)}`, `${random(12)}`])]
      const { board: after, touched } = reduceBoard(before, {
        type: 'card:move',
        cardIds,
        to: { columnId: columns[random(3)], beforeId: random(4) ? `${random(12)}` : null },
      })
      const patch = createPatch(before, after, touched)

      expect(applyPatch(after, invertPatch(patch)).cards).toEqual(before.cards)
      expect(applyPatch(before, patch).cards).toEqual(after.cards)
      board = after
    }
  })

  it('leaves fields alone that were changed by somebody else', () => {
    const before = createBoard()
    const { board, touched } = reduceBoard(before, {
      type: 'card:update',
      updates: [{ id: 'a', changes: { title: 'Mine' } }],
    })
    const patch = createPatch(before, board, touched)
    const remote = {
      ...board,
      cards: board.cards.map((card) =>
        card.id === 'a' ? { ...card, description: 'Theirs' } : card,
      ),
    }

    expect(applyPatch(remote, invertPatch(patch)).cards[0]).toEqual({
      ...before.cards[0],
      description: 'Theirs',
    })
  })

  it('does not bring back a card that somebody else deleted', () => {
    const before = createBoard()
    const { board, touched } = reduceBoard(before, {
      type: 'card:update',
      updates: [{ id: 'a', changes: { title: 'Mine' } }],
    })
    const patch = createPatch(before, board, touched)
    const remote = { ...board, cards: board.cards.slice(1) }

    expect(applyPatch(remote, invertPatch(patch)).cards.map((card) => card.id)).not.toContain('a')
  })

  it('describes what a backend has to store', () => {
    const before = createBoard()
    const { board, touched } = reduceBoard(before, {
      type: 'card:move',
      cardIds: ['a'],
      to: { columnId: 'doing', beforeId: 'd' },
    })
    const changes = toChangeSet(createPatch(before, board, touched), board)

    expect(changes.cards).toEqual({
      created: [],
      deleted: [],
      updated: [
        {
          id: 'a',
          changes: { columnId: 'doing' },
          entity: { ...before.cards[0], columnId: 'doing' },
          position: { afterId: null, beforeId: 'd', index: 0 },
        },
      ],
    })
  })

  it('reports removed fields as null', () => {
    const before = createBoard({ cards: [createCard('a', 'todo', { dueDate: '2026-01-01' })] })
    const { board, touched } = reduceBoard(before, {
      type: 'card:update',
      updates: [{ id: 'a', changes: { dueDate: undefined } }],
    })

    expect(
      toChangeSet(createPatch(before, board, touched), board).cards.updated[0].changes,
    ).toEqual({ dueDate: null })
  })

  it('creates audit records', () => {
    const before = createBoard()
    const { board, touched } = reduceBoard(before, {
      type: 'card:update',
      updates: [{ id: 'a', changes: { title: 'New' } }],
    })
    const [record] = toActivities(createPatch(before, board, touched), 'user', 'ann')

    expect(record).toMatchObject({
      action: 'updated',
      entity: 'card',
      entityId: 'a',
      userId: 'ann',
      changes: [{ field: 'title', from: 'Card a', to: 'New' }],
    })
  })
})

describe('column layout', () => {
  const nested: KanbanColumn[] = [
    { id: 'plan', title: 'Plan' },
    { id: 'dev', title: 'Development' },
    { id: 'code', title: 'Code', parentId: 'dev' },
    { id: 'review', title: 'Review', parentId: 'dev', keys: ['qa'] },
    { id: 'done', title: 'Done' },
  ]

  it('spans groups over their columns', () => {
    const layout = createColumnLayout(nested, NONE, NONE)
    const cell = (id: string) => layout.header.find((item) => item.column.id === id)

    expect(layout.depth).toBe(2)
    expect(layout.tracks.map((track) => track.id)).toEqual(['plan', 'code', 'review', 'done'])
    expect(cell('dev')).toMatchObject({ start: 1, span: 2, row: 0, rowSpan: 1, isGroup: true })
    expect(cell('plan')).toMatchObject({ start: 0, span: 1, rowSpan: 2 })
    expect(cell('review')).toMatchObject({ row: 1, siblingIds: ['code', 'review'] })
  })

  it('replaces a collapsed group with a single track', () => {
    const layout = createColumnLayout(nested, new Set(['dev']), NONE)

    expect(layout.tracks.map((track) => track.id)).toEqual(['plan', 'dev', 'done'])
    expect(layout.tracks[1].columnIds).toEqual(['code', 'review'])
    expect(layout.trackByKey.get('qa')).toBe('dev')
    expect(layout.depth).toBe(1)
  })

  it('leaves out hidden columns, and groups without a visible column', () => {
    const layout = createColumnLayout(nested, NONE, new Set(['code', 'review']))

    expect(layout.tracks.map((track) => track.id)).toEqual(['plan', 'done'])
    expect(layout.trackByKey.has('code')).toBe(false)
    expect(layout.leaves).toHaveLength(4)
  })

  it('survives unknown and circular parents', () => {
    const layout = createColumnLayout(
      [
        { id: 'a', title: 'A', parentId: 'b' },
        { id: 'b', title: 'B', parentId: 'a' },
        { id: 'c', title: 'C', parentId: 'missing' },
      ],
      NONE,
      NONE,
    )

    expect(layout.tracks.map((track) => track.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('lane layout', () => {
  const layout = (rest = {}) =>
    createLaneLayout({
      swimlanes: createLanes(),
      groupings: [],
      cards: [],
      collapsed: NONE,
      unassignedTitle: 'None',
      ...rest,
    })

  it('adds a lane for cards without a swimlane only when there are some', () => {
    expect(layout().lanes.map((lane) => lane.id)).toEqual(['web', 'app'])
    expect(layout({ cards: [createCard('a')] }).lanes.at(-1)?.id).toBe(UNASSIGNED_LANE_ID)
  })

  it('nests swimlanes and hides what is inside of a collapsed one', () => {
    const swimlanes = [...createLanes(), { id: 'ios', title: 'iOS', parentId: 'app' }]
    const open = layout({ swimlanes })
    const closed = layout({ swimlanes, collapsed: new Set(['app']) })

    expect(open.lanes.map((lane) => [lane.id, lane.depth, lane.isLeaf])).toEqual([
      ['web', 0, true],
      ['app', 0, false],
      ['ios', 1, true],
    ])
    expect(closed.lanes.map((lane) => lane.id)).toEqual(['web', 'app'])
    expect(closed.getLeafIds('app')).toEqual(['ios'])
  })

  it('groups cards by several fields', () => {
    const cards = [
      createCard('a', 'todo', { priority: 'low', type: 'bug' }),
      createCard('b', 'todo', { priority: 'low' }),
      createCard('c', 'todo', { type: 'bug' }),
    ]
    const result = layout({
      cards,
      groupings: [
        { id: 'priority', getKey: (card: KanbanCard) => card.priority },
        { id: 'type', getKey: (card: KanbanCard) => card.type },
      ],
    })

    expect(result.lanes.map((lane) => [lane.title, lane.depth])).toEqual([
      ['low', 0],
      ['bug', 1],
      ['None', 1],
      ['None', 0],
      ['bug', 1],
    ])
    expect(result.byId.get(result.getLaneId(cards[1]))?.path).toEqual([
      { groupingId: 'priority', key: 'low' },
      { groupingId: 'type', key: null },
    ])
  })
})

describe('createCells', () => {
  it('keeps the arrays of cells that did not change', () => {
    const { trackByKey } = createColumnLayout(createColumns(), NONE, NONE)
    const cards = createCards()
    const first = createCells(cards, trackByKey, () => 'lane')
    const next = cards.map((card) => (card.id === 'd' ? { ...card, title: 'New' } : card))
    const second = createCells(next, trackByKey, () => 'lane', first)

    expect(second.cells.get(getCellKey('lane', 'todo'))).toBe(
      first.cells.get(getCellKey('lane', 'todo')),
    )
    expect(second.cells.get(getCellKey('lane', 'doing'))).not.toBe(
      first.cells.get(getCellKey('lane', 'doing')),
    )
  })
})

describe('queries', () => {
  const card = createCard('a', 'todo', {
    title: 'Café menu',
    labelIds: ['bug'],
    assigneeIds: ['ann'],
    dueDate: '2026-03-10',
  })

  it.each([
    ['cafe', true],
    ['MENU bug', true],
    ['lee', true],
    ['cafe missing', false],
  ])('searches for %s', (search, expected) => {
    expect(createSearchPredicate(search, context())!(card)).toBe(expected)
  })

  it('does not filter without a search', () => {
    expect(createSearchPredicate('  ', context())).toBeNull()
  })

  it.each([
    [{ assigneeIds: ['ann'] }, true],
    [{ assigneeIds: [null] }, false],
    [{ labelIds: ['other'] }, false],
    [{ dueAfter: '2026-03-10', dueBefore: '2026-03-10' }, true],
    [{ dueAfter: '2026-03-11' }, false],
    [{ overdue: true }, true],
    [{ blocked: true }, false],
    [{ assigneeIds: [], types: [] }, true],
  ])('matches %j', (filters, expected) => {
    expect(matchesFilters(card, filters, context({ today: '2026-04-01' }))).toBe(expected)
  })

  it('counts active filters', () => {
    expect(
      countActiveFilters({
        assigneeIds: [],
        overdue: false,
        labelIds: ['bug'],
        dueAfter: '2026-01-01',
        dueBefore: '2026-02-01',
        custom: { region: 'EU' },
      }),
    ).toBe(3)
  })

  it('does not call finished cards overdue', () => {
    expect(isOverdue(card, false, '2026-03-11')).toBe(true)
    expect(isOverdue(card, false, '2026-03-10')).toBe(false)
    expect(isOverdue(card, true, '2026-03-11')).toBe(false)
  })

  it('sorts by field, path and weight with empty values last', () => {
    const cards = [
      createCard('1', 'todo', { priority: 'low', data: { amount: 5 } }),
      createCard('2'),
      createCard('3', 'todo', { priority: 'high', data: { amount: 10 } }),
    ]
    const ids = (field: string, direction: 'asc' | 'desc') =>
      sortCards(cards, { field, direction }, context()).map((item) => item.id)

    expect(ids('data.amount', 'asc')).toEqual(['1', '3', '2'])
    expect(ids('data.amount', 'desc')).toEqual(['3', '1', '2'])
    expect(ids('priority', 'desc')).toEqual(['3', '1', '2'])
  })
})

describe('aggregation and limits', () => {
  const cards = [10, 20, null, 60].map((amount, index) =>
    createCard(`${index}`, 'todo', { data: { amount } }),
  )

  it.each([
    ['sum', 90],
    ['average', 30],
    ['min', 10],
    ['max', 60],
    ['count', 4],
  ] as const)('computes %s', (type, expected) => {
    expect(aggregateCards(cards, { id: 'x', label: 'X', type, field: 'data.amount' }).value).toBe(
      expected,
    )
  })

  it('handles more cards than a function accepts arguments', () => {
    const many = Array.from({ length: 200_000 }, (_, index) =>
      createCard(`${index}`, 'todo', { data: { amount: index } }),
    )

    expect(
      aggregateCards(many, { id: 'x', label: 'X', type: 'max', field: 'data.amount' }).value,
    ).toBe(199_999)
  })

  it.each([
    [0, 'below'],
    [2, 'ok'],
    [3, 'reached'],
    [4, 'above'],
  ])('rates %i cards', (count, state) => {
    expect(getLimitStatus({ min: 1, max: 3 }, count).state).toBe(state)
  })
})

describe('createRolePermissions', () => {
  const can = createRolePermissions({
    admin: '*',
    member: [
      'card:create',
      { action: 'card:update', when: ({ user, card }) => !!card?.assigneeIds?.includes(user!.id) },
    ],
  })
  const user = (role: string) => ({ id: 'ann', name: 'Ann', roles: [role] })

  it('grants what a role lists', () => {
    expect(can('card:delete', { user: user('admin') })).toBe(true)
    expect(can('card:create', { user: user('member') })).toBe(true)
    expect(can('card:delete', { user: user('member') })).toBe(false)
  })

  it('narrows grants with a condition', () => {
    expect(can('card:update', { user: user('member'), card: createCard('a') })).toBe(false)
    expect(
      can('card:update', {
        user: user('member'),
        card: createCard('a', 'todo', { assigneeIds: ['ann'] }),
      }),
    ).toBe(true)
  })

  it('denies unknown roles, including names of object members', () => {
    expect(can('card:create', { user: user('constructor') })).toBe(false)
    expect(can('card:create', { user: null })).toBe(false)
  })
})

describe('import and export', () => {
  it('restores a board from its own export', () => {
    const board = createBoard({ swimlanes: createLanes() })

    expect(parseBoard(serializeBoard(board))).toEqual(board)
  })

  it.each([
    ['{', /JSON/],
    ['{}', /columns/],
    ['{"columns":[{"id":"a"}],"cards":[]}', /title/],
    [
      '{"columns":[],"cards":[{"id":"a","title":"A","columnId":"x"},{"id":"a","title":"B","columnId":"x"}]}',
      /repeats/,
    ],
    ['{"version":99,"columns":[],"cards":[]}', /Version 99/],
    ['{"columns":[],"cards":[],"swimlanes":{}}', /swimlanes/],
    ['{"columns":[{"id":"x","title":"Tasks","keys":"todo"}],"cards":[]}', /keys/],
    [
      '{"columns":[],"cards":[{"id":"1","title":"A","columnId":"x","dependencies":[null]}]}',
      /dependencies/,
    ],
    ['{"columns":[],"cards":[{"id":"1","title":"A","columnId":"x","votes":true}]}', /votes/],
  ])('explains what is wrong with %s', (source, message) => {
    expect(() => parseBoard(source)).toThrow(message)
  })

  it('escapes CSV and defuses formulas', () => {
    const csv = cardsToCsv(
      [createCard('a', 'todo', { title: 'One, "two"', description: '=SUM(A1)' })],
      [{ field: 'title' }, { field: 'description', header: 'Text' }],
    )

    expect(csv).toBe('title,Text\r\n"One, ""two""",\'=SUM(A1)')
  })

  it('reads cards from CSV', () => {
    const cards = parseCsvCards(
      '\uFEFFName,Amount,labelIds\r\n"One, ""two""\nthree",5,a; b\r\n,7,\r\n\'=x,1,\n',
      { fields: { Name: 'title', Amount: 'data.amount' }, defaultColumnId: 'todo' },
    )

    expect(cards).toHaveLength(2)
    expect(cards[0]).toMatchObject({
      title: 'One, "two"\nthree',
      columnId: 'todo',
      data: { amount: '5' },
      labelIds: ['a', 'b'],
    })
    expect(cards[1].title).toBe('=x')
  })
})

describe('utilities and labels', () => {
  it('reads and writes paths', () => {
    expect(getFieldValue({ data: { a: { b: 1 } } }, 'data.a.b')).toBe(1)
    expect(getFieldValue({}, 'data.a.b')).toBeUndefined()
    expect(setFieldValue({ data: { a: 1 } }, 'data.b', 2)).toEqual({ data: { a: 1, b: 2 } })
  })

  it('does not write to prototypes', () => {
    setFieldValue({}, '__proto__.polluted', true)

    expect(({} as any).polluted).toBeUndefined()
  })

  it('merges nested labels', () => {
    const labels = mergeKanbanLabels({ addCard: 'Neu', fields: { title: 'Titel' } })

    expect(labels.addCard).toBe('Neu')
    expect(labels.fields.title).toBe('Titel')
    expect(labels.fields.priority).toBe(DEFAULT_KANBAN_LABELS.fields.priority)
  })

  it('names missing fields', () => {
    expect(
      getRejectionMessage(DEFAULT_KANBAN_LABELS, {
        code: 'required-fields',
        fields: ['dueDate', 'data.approver'],
      }),
    ).toBe('Fill in first: Due date, approver.')
  })
})
