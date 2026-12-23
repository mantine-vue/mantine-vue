import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref, shallowRef } from 'vue'
import { flushPromises as flush } from '@vue/test-utils'
import { useKanban, type KanbanController, type UseKanbanOptions } from '../composables/use-kanban'
import { UNASSIGNED_LANE_ID } from '../core/layout'
import { createRolePermissions } from '../core/permissions'
import { createDependencyRule, createRequiredFieldsRule } from '../core/rules'
import type { KanbanAdapter, KanbanCard, KanbanChangeSet, KanbanRemoteEvent } from '../types'
import {
  createCard,
  createCards,
  createColumns,
  createDeferred,
  createLanes,
  idsIn,
  USERS,
} from './fixtures'

const scopes: ReturnType<typeof effectScope>[] = []

function createController(options: UseKanbanOptions<any> = {}): KanbanController<any> {
  const scope = effectScope()

  scopes.push(scope)

  return scope.run(() =>
    useKanban({
      ...(options.adapter ? {} : { defaultCards: createCards(), defaultColumns: createColumns() }),
      ...options,
    }),
  )!
}

const createAdapter = (rest: Partial<KanbanAdapter> = {}): KanbanAdapter => ({
  load: async () => ({ cards: createCards(), columns: createColumns() }),
  persist: vi.fn(async () => {}),
  ...rest,
})

afterEach(() => {
  vi.useRealTimers()
  scopes.splice(0).forEach((scope) => scope.stop())
  localStorage.clear()
})

describe('state', () => {
  it('changes uncontrolled cards right away', () => {
    const board = createController()

    void board.moveCards('a', { columnId: 'done' })

    expect(idsIn(board.cards.value, 'done')).toEqual(['e', 'a'])
  })

  it('writes to a ref that is passed in, and follows it', async () => {
    const cards = shallowRef(createCards())
    const board = createController({ cards })

    await board.updateCard('a', { title: 'New' })
    expect(cards.value[0].title).toBe('New')

    cards.value = [createCard('z')]
    expect(board.cards.value).toHaveLength(1)
  })

  it('notices cards pushed into a deep ref', () => {
    const cards = ref(createCards())
    const board = createController({ cards: cards as any })

    expect(board.getColumnCards('todo')).toHaveLength(3)
    cards.value.push(createCard('z'))
    expect(board.getColumnCards('todo')).toHaveLength(4)
  })

  it('goes back to a controlled value that was not updated', async () => {
    const cards = createCards()
    const onCardsChange = vi.fn()
    const board = createController({ cards: () => cards, onCardsChange })

    void board.deleteCards('a')
    expect(onCardsChange).toHaveBeenCalledOnce()
    await flush()
    expect(board.cards.value).toHaveLength(5)
  })
})

describe('cards', () => {
  it('rejects operations that would duplicate entity ids', async () => {
    const board = createController({ defaultSwimlanes: createLanes() })

    expect((await board.addCard(createCard('a'))).rejection?.code).toBe('invalid')
    expect((await board.moveCards(['a', 'a'], { columnId: 'done' })).rejection?.code).toBe(
      'invalid',
    )
    expect((await board.addColumn(createColumns()[0])).rejection?.code).toBe('invalid')
    expect((await board.addSwimlane(createLanes()[0])).rejection?.code).toBe('invalid')
    expect(board.canUndo.value).toBe(false)
  })

  it('checks dependency cycles against the whole update', async () => {
    const board = createController()
    const result = await board.updateCards([
      { id: 'a', changes: { dependencies: [{ cardId: 'b', type: 'blocked-by' }] } },
      { id: 'b', changes: { dependencies: [{ cardId: 'a', type: 'blocked-by' }] } },
    ])

    expect(result.rejection?.code).toBe('dependency-cycle')
  })

  it('adds, duplicates and deletes cards', async () => {
    const board = createController({ generateId: () => 'new' })

    await board.addCard({ columnId: 'todo', title: '  New  ' })
    expect(board.getCard('new')?.title).toBe('New')

    await board.deleteCards('new')
    await board.duplicateCards('a')
    expect(idsIn(board.cards.value, 'todo')).toEqual(['a', 'new', 'b', 'c'])
  })

  it('duplicates cards of several columns in one step', async () => {
    const board = createController()

    await board.duplicateCards(['a', 'd'])
    expect(board.getColumnCards('todo')).toHaveLength(4)
    expect(board.getColumnCards('doing')).toHaveLength(2)

    await board.undo()
    expect(board.cards.value).toHaveLength(5)
  })

  it('shifts a card within its column', async () => {
    const board = createController()
    const order = () => idsIn(board.cards.value, 'todo').join('')

    await board.shiftCard('b', 'up')
    expect(order()).toBe('bac')
    await board.shiftCard('b', 'down')
    expect(order()).toBe('abc')
    await board.shiftCard('a', 'bottom')
    expect(order()).toBe('bca')
    await board.shiftCard('a', 'down')
    expect(order()).toBe('bca')
    await board.shiftCard('a', 'top')
    expect(order()).toBe('abc')
  })

  it('keeps comments, votes and attachments', async () => {
    const board = createController({ currentUser: USERS[0] })

    await board.addComment('a', ' Hi ')
    await board.toggleVote('a')
    await board.addAttachments('a', [new File(['x'], 'x.txt', { type: 'text/plain' })])

    expect(board.getCard('a')).toMatchObject({
      comments: [{ body: 'Hi', authorId: 'ann' }],
      votes: ['ann'],
      attachments: [{ name: 'x.txt', size: 1 }],
    })

    await board.toggleVote('a')
    expect(board.getCard('a')?.votes).toEqual([])
    expect((await board.addComment('a', '  ')).ok).toBe(false)
  })

  it('tracks dependencies and rejects circles', async () => {
    const board = createController()

    await board.addDependency('a', 'b')
    expect(board.isBlocked('a')).toBe(true)
    expect(board.getDependents('b').map((card) => card.id)).toEqual(['a'])

    await board.addDependency('b', 'c')
    expect((await board.addDependency('c', 'a')).rejection?.code).toBe('dependency-cycle')

    await board.moveCards('b', { columnId: 'done' })
    expect(board.isBlocked('a')).toBe(false)
  })
})

describe('swimlanes and groups', () => {
  it('moves a card into and out of a swimlane', async () => {
    const board = createController({ defaultSwimlanes: createLanes() })

    await board.moveCards('a', { columnId: 'doing', swimlaneId: 'web' })
    expect(board.getCard('a')).toMatchObject({ columnId: 'doing', swimlaneId: 'web' })
    expect(board.getCellCards('web', 'doing')).toHaveLength(1)

    await board.moveCards('a', { columnId: 'doing', swimlaneId: UNASSIGNED_LANE_ID })
    expect(board.getCard('a')?.swimlaneId).toBeNull()
  })

  it('changes the field behind a group', async () => {
    const board = createController({
      users: USERS,
      defaultCards: [
        createCard('a', 'todo', { assigneeIds: ['ann'], priority: 'high' }),
        createCard('b', 'todo', { assigneeIds: ['bob'], priority: 'low' }),
      ],
      initialView: { groupBy: ['assignee'] },
    })
    const lane = board.visibleLanes.value.find((item) => item.title === 'Bob Stone')!

    await board.moveCards('a', { columnId: 'doing', swimlaneId: lane.id })
    expect(board.getCard('a')).toMatchObject({ columnId: 'doing', assigneeIds: ['bob'] })

    await board.undo()
    expect(board.getCard('a')).toMatchObject({ columnId: 'todo', assigneeIds: ['ann'] })
  })

  it('needs the permission for the field behind a group', () => {
    const board = createController({
      users: USERS,
      defaultCards: [
        createCard('a', 'todo', { assigneeIds: ['ann'] }),
        createCard('b', 'todo', { assigneeIds: ['bob'] }),
      ],
      initialView: { groupBy: ['assignee'] },
      permissions: { 'card:assign': false },
    })
    const [ann, bob] = board.visibleLanes.value

    expect(board.checkMove(['a'], { columnId: 'todo', swimlaneId: bob.id })?.code).toBe(
      'permission-denied',
    )
    expect(board.checkMove(['a'], { columnId: 'done', swimlaneId: ann.id })).toBeNull()
  })

  it('does not move cards into groups that cannot be set', () => {
    const board = createController({
      groupings: [{ id: 'size', getKey: (card) => (card.id === 'a' ? 'big' : 'small') }],
      initialView: { groupBy: ['size'] },
    })
    const small = board.visibleLanes.value.find((lane) => lane.title === 'small')!

    expect(board.checkMove(['a'], { columnId: 'todo', swimlaneId: small.id })?.code).toBe(
      'drop-disabled',
    )
  })

  it('hides empty swimlanes on request', () => {
    const board = createController({
      defaultSwimlanes: createLanes(),
      defaultCards: [createCard('a', 'todo', { swimlaneId: 'web' })],
      hideEmptySwimlanes: true,
    })

    expect(board.visibleLanes.value.map((lane) => lane.id)).toEqual(['web'])
  })
})

describe('rules', () => {
  const withColumns = (changes: Record<string, object>, options: UseKanbanOptions<any> = {}) =>
    createController({
      defaultColumns: createColumns().map((column) => ({ ...column, ...changes[column.id] })),
      ...options,
    })

  it('respects the restrictions of columns', () => {
    const code = (changes: Record<string, object>) =>
      withColumns(changes).checkMove(['a'], { columnId: 'done' })?.code

    expect(code({ todo: { allowedTransitions: ['doing'] } })).toBe('transition-not-allowed')
    expect(code({ todo: { allowDrag: false } })).toBe('drag-disabled')
    expect(code({ done: { allowDrop: false } })).toBe('drop-disabled')
    expect(code({})).toBeUndefined()
  })

  it('still sorts cards within a restricted column', () => {
    const board = withColumns({ todo: { allowedTransitions: [], allowDrag: false } })

    expect(board.checkMove(['a'], { columnId: 'todo' })).toBeNull()
  })

  it('enforces strict limits and tolerates the others', async () => {
    const board = withColumns({
      doing: { limit: { max: 1, mode: 'strict' } },
      done: { limit: { max: 1 } },
    })

    expect((await board.moveCards('a', { columnId: 'doing' })).rejection?.code).toBe('max-limit')
    expect((await board.addCard({ columnId: 'doing', title: 'X' })).rejection?.code).toBe(
      'max-limit',
    )
    expect((await board.moveCards('a', { columnId: 'done' })).ok).toBe(true)
    expect(board.getColumnLimit('done')).toMatchObject({ state: 'above', count: 2 })
  })

  it('lets cards leave a column that is over a strict limit', () => {
    const board = withColumns({ todo: { limit: { max: 1, mode: 'strict' } } })

    expect(board.checkMove(['a'], { columnId: 'done' })).toBeNull()
  })

  it('enforces the minimum, cell limits and measures', () => {
    const minimum = withColumns({ doing: { limit: { min: 1, mode: 'strict' } } })
    expect(minimum.checkMove(['d'], { columnId: 'done' })?.code).toBe('min-limit')

    const cell = withColumns(
      { doing: { limit: { max: 1, mode: 'strict', scope: 'cell' } } },
      {
        defaultSwimlanes: createLanes(),
        defaultCards: [createCard('a'), createCard('d', 'doing', { swimlaneId: 'web' })],
      },
    )
    expect(cell.checkMove(['a'], { columnId: 'doing', swimlaneId: 'web' })?.code).toBe('max-limit')
    expect(cell.checkMove(['a'], { columnId: 'doing', swimlaneId: 'app' })).toBeNull()
    expect(cell.getColumnLimit('doing', 'web').state).toBe('reached')

    const points = withColumns(
      {
        doing: {
          limit: {
            max: 5,
            mode: 'strict',
            measure: (cards: KanbanCard[]) =>
              cards.reduce((sum, card) => sum + (card.data?.points ?? 0), 0),
          },
        },
      },
      { defaultCards: [createCard('a', 'todo', { data: { points: 8 } })] },
    )
    expect(points.checkMove(['a'], { columnId: 'doing' })?.code).toBe('max-limit')
  })

  it('allows only the transitions of the workflow', () => {
    const board = createController({
      currentUser: USERS[1],
      transitions: [
        { from: 'todo', to: 'doing', requiredFields: ['dueDate'] },
        { from: '*', to: 'done', roles: ['manager'], message: 'Ask a manager' },
        { from: 'doing', to: 'todo', guard: () => 'Not today' },
      ],
    })

    expect(board.checkMove(['a'], { columnId: 'doing' })).toMatchObject({
      code: 'required-fields',
      fields: ['dueDate'],
    })
    expect(board.checkMove(['a'], { columnId: 'done' })).toMatchObject({
      code: 'permission-denied',
      message: 'Ask a manager',
    })
    expect(board.checkMove(['d'], { columnId: 'todo' })?.message).toBe('Not today')
    expect(board.checkMove(['e'], { columnId: 'todo' })?.code).toBe('transition-not-allowed')
  })

  it('applies the workflow to status changes in a form too', async () => {
    const board = createController({ transitions: [{ from: 'todo', to: 'doing' }] })

    expect((await board.updateCard('a', { columnId: 'done' })).rejection?.code).toBe(
      'transition-not-allowed',
    )
    expect((await board.updateCard('a', { columnId: 'doing' })).ok).toBe(true)
  })

  it('runs automations in the same undo step', async () => {
    const board = createController({
      rules: [
        {
          id: 'finish',
          on: 'card:move',
          effect: ({ card }) => (card.columnId === 'done' ? { progress: 100 } : null),
        },
      ],
    })

    await board.moveCards('a', { columnId: 'done' })
    expect(board.getCard('a')?.progress).toBe(100)
    await board.undo()
    expect(board.getCard('a')).toEqual(createCard('a'))
  })

  it('has ready-made rules', async () => {
    const board = createController({
      defaultCards: [
        createCard('a', 'todo', { dependencies: [{ cardId: 'b', type: 'blocked-by' }] }),
        createCard('b', 'todo', { dueDate: '2026-01-01' }),
      ],
      rules: [
        createDependencyRule(),
        createRequiredFieldsRule({ columnIds: ['doing'], fields: ['dueDate'] }),
      ],
    })

    expect(board.checkMove(['a'], { columnId: 'done' })?.code).toBe('blocked')
    expect(board.checkMove(['a', 'b'], { columnId: 'done' })).toBeNull()
    expect(board.checkMove(['a'], { columnId: 'doing' })?.fields).toEqual(['dueDate'])
    expect(board.checkMove(['b'], { columnId: 'doing' })).toBeNull()
  })

  it('protects locked cards, but lets them be unlocked', async () => {
    const board = createController({ defaultCards: [createCard('a', 'todo', { locked: true })] })

    expect((await board.deleteCards('a')).rejection?.code).toBe('locked')
    expect((await board.updateCard('a', { title: 'X' })).rejection?.code).toBe('locked')
    expect((await board.updateCard('a', { locked: false })).ok).toBe(true)
  })
})

describe('permissions', () => {
  it('rejects everything when read-only', async () => {
    const board = createController({ readOnly: true })

    expect((await board.moveCards('a', { columnId: 'done' })).rejection?.code).toBe('read-only')
    expect(board.can('card:update')).toBe(false)
    expect(board.can('board:export')).toBe(true)
  })

  it('checks roles per field and destination', async () => {
    const board = createController({
      currentUser: USERS[1],
      permissions: createRolePermissions({
        viewer: [
          'card:comment',
          { action: 'card:move', when: ({ column }) => column?.id === 'doing' },
        ],
      }),
    })

    expect((await board.addComment('a', 'Hi')).ok).toBe(true)
    expect((await board.updateCard('a', { title: 'X' })).rejection?.code).toBe('permission-denied')
    expect(board.checkMove(['a'], { columnId: 'doing' })).toBeNull()
    expect(board.checkMove(['a'], { columnId: 'done' })?.code).toBe('permission-denied')
    expect((await board.updateCard('a', { columnId: 'doing' })).ok).toBe(true)
    expect((await board.updateCard('a', { columnId: 'done' })).rejection?.code).toBe(
      'permission-denied',
    )
  })
})

describe('interceptors and events', () => {
  it('cancels, replaces and delays operations', async () => {
    const answer = createDeferred<boolean>()
    const onBeforeChange = vi.fn((operation: any) => {
      if (operation.type === 'card:delete') return 'Not allowed here'
      if (operation.type === 'card:move') return answer.promise
      if (operation.type === 'card:update') {
        return { ...operation, updates: [{ id: 'a', changes: { title: 'Replaced' } }] }
      }
      return true
    })
    const board = createController({ onBeforeChange })

    expect((await board.deleteCards('a')).rejection).toMatchObject({
      code: 'cancelled',
      message: 'Not allowed here',
    })

    await board.updateCard('a', { title: 'X' })
    expect(board.getCard('a')?.title).toBe('Replaced')

    const result = board.moveCards('a', { columnId: 'done' })
    expect(board.getCard('a')?.columnId).toBe('todo')
    answer.resolve(true)
    await result
    expect(board.getCard('a')?.columnId).toBe('done')
  })

  it('treats a failing interceptor as a cancellation', async () => {
    const board = createController({ onBeforeChange: () => Promise.reject(new Error('Offline')) })
    const onError = vi.fn()

    board.on('error', onError)
    expect((await board.deleteCards('a')).rejection?.code).toBe('cancelled')
    expect(onError).toHaveBeenCalledOnce()
  })

  it('intercepts only the requested types until removed', async () => {
    const board = createController()
    const stop = board.intercept(() => false, 'card:delete')

    expect((await board.updateCard('a', { title: 'X' })).ok).toBe(true)
    expect((await board.deleteCards('a')).ok).toBe(false)
    stop()
    expect((await board.deleteCards('a')).ok).toBe(true)
  })

  it('emits changes, rejections and activity', async () => {
    const board = createController({ currentUser: USERS[0] })
    const onChange = vi.fn()
    const onReject = vi.fn()

    board.on('change', onChange)
    board.on('reject', onReject)

    await board.moveCards('a', { columnId: 'done' })
    await board.moveCards('missing', { columnId: 'done' })

    expect(onChange).toHaveBeenCalledOnce()
    expect(onChange.mock.calls[0][0]).toMatchObject({
      source: 'user',
      operation: { type: 'card:move' },
    })
    expect(onReject.mock.calls[0][0].rejection.code).toBe('not-found')
    expect(board.activity.value[0]).toMatchObject({ action: 'moved', entityId: 'a', userId: 'ann' })
  })

  it('does nothing when nothing changes', async () => {
    const board = createController()
    const onChange = vi.fn()

    board.on('change', onChange)
    expect((await board.updateCard('a', { title: 'Card a' })).ok).toBe(true)
    expect(onChange).not.toHaveBeenCalled()
    expect(board.canUndo.value).toBe(false)
  })
})

describe('history', () => {
  it('undoes and redoes, and forgets redo steps after a change', async () => {
    const board = createController()

    await board.moveCards('a', { columnId: 'done' })
    await board.deleteCards('b')
    await board.undo()
    await board.undo()
    expect(board.cards.value).toEqual(createCards())
    await board.redo()
    expect(board.getCard('a')?.columnId).toBe('done')
    await board.updateCard('c', { title: 'X' })
    expect(board.canRedo.value).toBe(false)
  })

  it('treats a batch as one step', async () => {
    const board = createController()

    board.batch(() => {
      void board.updateCard('a', { title: 'X' })
      void board.moveCards('a', { columnId: 'done' })
      void board.addColumn({ title: 'New' })
    })
    expect(board.undoStack.value).toHaveLength(1)
    await board.undo()
    expect(board.cards.value).toEqual(createCards())
    expect(board.columns.value).toEqual(createColumns())
  })

  it('keeps a limited number of steps', async () => {
    const board = createController({ historyLimit: 2 })

    for (const title of ['1', '2', '3']) {
      await board.updateCard('a', { title })
    }

    expect(board.undoStack.value).toHaveLength(2)
  })
})

describe('selection', () => {
  it('replaces, toggles and extends', () => {
    const board = createController()
    const selected = () => [...board.selectedIds.value].join('')

    board.selectCard('a')
    board.selectCard('c', 'range')
    expect(selected()).toBe('abc')
    board.selectCard('b', 'toggle')
    expect(selected()).toBe('ac')
    board.selectAll('doing')
    expect(selected()).toBe('d')
    board.clearSelection()
    expect(selected()).toBe('')
  })

  it('forgets deleted cards', async () => {
    const board = createController({ initialSelection: ['a', 'b'] })

    await board.deleteCards('a')
    await flush()
    expect([...board.selectedIds.value]).toEqual(['b'])
  })
})

describe('view state', () => {
  it('searches, filters and sorts', () => {
    const board = createController({
      defaultCards: [
        createCard('a', 'todo', { title: 'Zebra', priority: 'low' }),
        createCard('b', 'todo', { title: 'Apple', priority: 'high' }),
      ],
    })
    const visible = () => board.visibleCards.value.map((card) => card.id).join('')

    board.sort.value = { field: 'title', direction: 'asc' }
    expect(visible()).toBe('ba')
    board.search.value = 'zeb'
    expect(visible()).toBe('a')
    board.clearFilters()
    board.filters.value = { priorities: ['high'] }
    expect(visible()).toBe('b')
  })

  it('keeps the view between visits', async () => {
    const first = createController({ persistKey: 'board' })

    first.toggleColumn('done')
    first.setColumnWidth('todo', 320.4)
    await flush()

    const second = createController({ persistKey: 'board' })

    expect(second.collapsedColumns.value).toEqual(['done'])
    expect(second.columnWidths.value).toEqual({ todo: 320 })
  })

  it('ignores a damaged view', () => {
    localStorage.setItem('board', '{')
    expect(createController({ persistKey: 'board' }).collapsedColumns.value).toEqual([])
  })

  it('supports asynchronous storage', async () => {
    const save = vi.fn()
    const board = createController({
      persistKey: 'board',
      viewStorage: { load: async () => ({ groupBy: ['type'] }), save },
    })

    await flush()
    expect(board.groupBy.value).toEqual(['type'])
    board.toggleColumn('done')
    await flush()
    expect(save).toHaveBeenCalledOnce()
  })
})

describe('backend', () => {
  it('loads the board and reports failures', async () => {
    const board = createController({ adapter: createAdapter() })

    expect(board.status.value).toBe('loading')
    await flush()
    expect(board.status.value).toBe('ready')
    expect(board.cards.value).toHaveLength(5)

    const broken = createController({
      adapter: createAdapter({ load: () => Promise.reject(new Error('Offline')) }),
    })

    await flush()
    expect(broken.status.value).toBe('error')
    expect((broken.error.value as Error).message).toBe('Offline')
  })

  it('shows a change at once and takes it back when saving fails', async () => {
    const save = createDeferred()
    const board = createController({ adapter: createAdapter({ persist: () => save.promise }) })

    await flush()

    const result = board.moveCards('a', { columnId: 'done' })

    expect(board.getCard('a')?.columnId).toBe('done')
    expect(board.pendingIds.value.has('a')).toBe(true)
    save.reject(new Error('Offline'))
    expect(await result).toMatchObject({ ok: false, rejection: { code: 'adapter' } })
    expect(board.cards.value).toEqual(createCards())
    expect(board.pendingIds.value.size).toBe(0)
    expect(board.canUndo.value).toBe(false)
  })

  it.each([true, false])(
    'preserves a queued edit when the first save succeeds: %s',
    async (succeeds) => {
      let first = true
      const board = createController({
        adapter: createAdapter({
          persist: async () => {
            if (!first) return
            first = false
            if (!succeeds) throw new Error('Offline')
            return { cards: [{ id: 'a', title: 'Canonical', version: 2 }] }
          },
        }),
      })

      await flush()
      void board.updateCard('a', { title: 'First' })
      await board.updateCard('a', { title: 'Second' })

      expect(board.getCard('a')?.title).toBe('Second')
      await board.undo()
      expect(board.getCard('a')?.title).toBe(succeeds ? 'Canonical' : 'Card a')
    },
  )

  it('waits for the backend when not optimistic', async () => {
    const save = createDeferred()
    const board = createController({
      adapter: createAdapter({ persist: () => save.promise }),
      optimistic: false,
    })

    await flush()

    const result = board.moveCards('a', { columnId: 'done' })

    expect(board.getCard('a')?.columnId).toBe('todo')
    save.resolve()
    await result
    expect(board.getCard('a')?.columnId).toBe('done')
    expect(board.canUndo.value).toBe(true)
  })

  it('applies server ids and canonical values after a pessimistic save', async () => {
    const board = createController({
      optimistic: false,
      adapter: createAdapter({
        persist: async (changes) => ({
          cards: changes.cards.created.map(({ entity }) => ({
            id: 'saved',
            clientId: entity.id,
            version: 1,
            title: 'Canonical',
          })),
        }),
      }),
    })

    await flush()
    await board.addCard({ id: 'temp', columnId: 'todo', title: 'Draft' })
    expect(board.getCard('temp')).toBeUndefined()
    expect(board.getCard('saved')).toMatchObject({ version: 1, title: 'Canonical' })
    await board.undo()
    expect(board.getCard('saved')).toBeUndefined()
  })

  it('keeps local filters out of adapter queries', async () => {
    const load = vi.fn(async () => ({ cards: createCards() }))
    const board = createController({
      adapter: createAdapter({ load }),
      initialView: { search: 'Card b' },
    })

    await flush()
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({ search: '', filters: {}, sort: null }),
    )
    expect(board.visibleCards.value).toHaveLength(1)
    board.clearFilters()
    expect(board.visibleCards.value).toHaveLength(5)
  })

  it('ignores an outstanding load when the adapter is removed', async () => {
    const response = createDeferred<{ cards: KanbanCard[] }>()
    const adapter = shallowRef<KanbanAdapter | undefined>(
      createAdapter({ load: () => response.promise }),
    )
    const board = createController({ adapter })

    await flush()
    adapter.value = undefined
    await flush()
    response.resolve({ cards: createCards() })
    await flush()
    expect(board.status.value).toBe('ready')
    expect(board.cards.value).toEqual([])
  })

  it('saves one change after another, and undo as well', async () => {
    const saved: KanbanChangeSet[] = []
    const board = createController({
      adapter: createAdapter({
        persist: async (changes) => {
          await Promise.resolve()
          saved.push(changes)
        },
      }),
    })

    await flush()
    void board.updateCard('a', { title: 'X' })
    void board.deleteCards('b')
    await board.undo()

    expect(saved.map((changes) => changes.cards)).toMatchObject([
      { updated: [{ id: 'a', changes: { title: 'X' } }] },
      { deleted: ['b'] },
      { created: [{ entity: { id: 'b' }, position: { afterId: 'a', beforeId: 'c', index: 1 } }] },
    ])
  })

  it('replaces temporary ids everywhere, including changes that are waiting', async () => {
    const persist = vi.fn(async (changes: KanbanChangeSet) => ({
      cards: changes.cards.created.map(({ entity }) => ({
        id: 'server-1',
        clientId: entity.id,
        version: 1,
      })),
    }))
    const board = createController({
      adapter: createAdapter({ persist }),
      generateId: () => 'temporary',
    })

    await flush()
    void board.addCard({ columnId: 'todo', title: 'New' })
    board.selectCard('temporary')
    void board.addDependency('a', 'temporary')
    await board.updateCard('temporary', { title: 'Renamed' })

    expect(persist.mock.calls[2][0].cards.updated[0]).toMatchObject({
      id: 'server-1',
      entity: { id: 'server-1', title: 'Renamed' },
    })
    expect(board.getCard('server-1')).toMatchObject({ title: 'Renamed', version: 1 })
    expect(board.getCard('a')?.dependencies).toEqual([{ cardId: 'server-1', type: 'blocked-by' }])
    expect([...board.selectedIds.value]).toEqual(['server-1'])
    expect(board.pendingIds.value.size).toBe(0)

    await board.undo()
    await board.undo()
    await board.undo()
    expect(board.cards.value).toHaveLength(5)
    expect(persist.mock.lastCall?.[0].cards.deleted).toEqual(['server-1'])
  })

  it('does not save changes to a card that could not be created', async () => {
    const persist = vi.fn(async (changes: KanbanChangeSet) => {
      if (changes.cards.created.length > 0) throw new Error('Invalid')
    })
    const board = createController({ adapter: createAdapter({ persist }), generateId: () => 'x' })

    await flush()
    void board.addCard({ columnId: 'todo', title: 'New' })
    await board.updateCard('x', { title: 'Renamed' })

    expect(persist).toHaveBeenCalledOnce()
    expect(board.getCard('x')).toBeUndefined()
  })

  it('returns to the step when undo cannot be saved', async () => {
    let fail = false
    const board = createController({
      adapter: createAdapter({
        persist: async () => {
          if (fail) throw new Error('Offline')
        },
      }),
    })

    await flush()
    await board.moveCards('a', { columnId: 'done' })
    fail = true
    expect(await board.undo()).toBe(false)
    expect(board.getCard('a')?.columnId).toBe('done')
    expect(board.canUndo.value).toBe(true)
    expect(board.canRedo.value).toBe(false)
  })

  it('applies changes of others without saving them', async () => {
    let emit!: (event: KanbanRemoteEvent) => void
    const stop = vi.fn()
    const adapter = createAdapter({
      subscribe: (listener) => {
        emit = listener
        return stop
      },
    })
    const board = createController({ adapter })

    await flush()
    emit({ type: 'card:upsert', card: createCard('a', 'done', { version: 3 }), beforeId: 'e' })
    emit({ type: 'card:upsert', card: createCard('a', 'todo', { version: 2 }) })
    emit({ type: 'card:delete', id: 'b' })
    emit({ type: 'column:upsert', column: { id: 'new', title: 'New' }, beforeId: 'done' })

    expect(idsIn(board.cards.value, 'done')).toEqual(['a', 'e'])
    expect(board.getCard('b')).toBeUndefined()
    expect(board.columns.value.map((column) => column.id)).toEqual(['todo', 'doing', 'new', 'done'])
    expect(adapter.persist).not.toHaveBeenCalled()
    expect(board.canUndo.value).toBe(false)

    scopes.at(-1)!.stop()
    expect(stop).toHaveBeenCalledOnce()
  })

  it('holds back changes of others to a card that is being saved', async () => {
    const save = createDeferred()
    const board = createController({ adapter: createAdapter({ persist: () => save.promise }) })

    await flush()

    const result = board.updateCard('a', { title: 'Mine' })

    board.applyRemote({ type: 'card:upsert', card: createCard('a', 'todo', { title: 'Theirs' }) })
    expect(board.getCard('a')?.title).toBe('Mine')
    save.resolve()
    await result
    expect(board.getCard('a')?.title).toBe('Theirs')
  })

  it('counts cards that are not loaded yet for limits', async () => {
    const board = createController({
      adapter: {
        load: async () => ({
          columns: [
            { id: 'todo', title: 'To do' },
            { id: 'group', title: 'Group', limit: { max: 9, mode: 'strict' as const } },
            { id: 'doing', title: 'Doing', parentId: 'group' },
            { id: 'done', title: 'Done', limit: { max: 5, mode: 'strict' as const } },
          ],
          cards: [createCard('a', 'todo'), createCard('b', 'done'), createCard('c', 'doing')],
          totals: { todo: 1, done: 5, doing: 9 },
        }),
      },
    })

    await board.load()

    expect(board.getColumnLimit('done')).toMatchObject({ count: 5, state: 'reached' })
    expect(board.getColumnLimit('group')).toMatchObject({ count: 9, state: 'reached' })
    expect(board.checkMove(['a'], { columnId: 'done' })?.code).toBe('max-limit')
    expect(board.checkMove(['a'], { columnId: 'doing' })?.code).toBe('max-limit')
    expect(board.checkMove(['b'], { columnId: 'todo' })).toBeNull()
  })

  it('loads more cards of a column', async () => {
    const all = Array.from({ length: 5 }, (_, index) => createCard(`${index}`))
    const loadMore = vi.fn(async ({ offset }: { offset: number }) => ({
      cards: all.slice(offset, offset + 2),
    }))
    const board = createController({
      adapter: createAdapter({
        load: async () => ({
          cards: all.slice(0, 2),
          columns: createColumns(),
          totals: { todo: 5 },
        }),
        loadMore,
      }),
    })

    await flush()
    expect(board.getRemainingCount('todo')).toBe(3)
    expect(board.getColumnLimit('todo').count).toBe(5)
    void board.loadMore('todo')
    await board.loadMore('todo')
    await flush()
    expect(loadMore).toHaveBeenCalledOnce()
    await board.loadMore('todo')
    expect(board.cards.value).toHaveLength(5)
    expect(board.getRemainingCount('todo')).toBe(0)
  })

  it('leaves queries to the server', async () => {
    const load = vi.fn(async () => ({ cards: createCards(), columns: createColumns() }))
    const board = createController({ adapter: createAdapter({ load }), serverSide: true })

    await flush()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    board.search.value = 'nothing matches this'
    expect(board.visibleCards.value).toHaveLength(5)
    await vi.advanceTimersByTimeAsync(249)
    expect(load).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(load).toHaveBeenCalledTimes(2)
    expect(load.mock.lastCall as any).toMatchObject([{ search: 'nothing matches this' }])
  })
})

describe('import and export', () => {
  it('imports a board as one undoable step', async () => {
    const board = createController()
    const exported = board.exportBoard()

    await board.importBoard({ cards: [createCard('z')], columns: createColumns(), swimlanes: [] })
    expect(board.cards.value).toHaveLength(1)
    await board.undo()
    expect(board.exportBoard()).toBe(exported)
    expect(() => board.importBoard('nope')).toThrow(/JSON/)
  })
})
