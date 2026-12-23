import type { KanbanCard, KanbanColumn, KanbanSwimlane, KanbanUser } from '../types'

export const createColumns = (): KanbanColumn[] => [
  { id: 'todo', title: 'To do' },
  { id: 'doing', title: 'In progress' },
  { id: 'done', title: 'Done', done: true },
]

export const createLanes = (): KanbanSwimlane[] => [
  { id: 'web', title: 'Web' },
  { id: 'app', title: 'App' },
]

export const createCard = (
  id: string,
  columnId = 'todo',
  rest: Partial<KanbanCard> = {},
): KanbanCard => ({ id, columnId, title: `Card ${id}`, ...rest })

export const createCards = (): KanbanCard[] => [
  createCard('a'),
  createCard('b'),
  createCard('c'),
  createCard('d', 'doing'),
  createCard('e', 'done'),
]

export const USERS: KanbanUser[] = [
  { id: 'ann', name: 'Ann Lee', roles: ['manager'] },
  { id: 'bob', name: 'Bob Stone', roles: ['viewer'] },
]

export const idsIn = (cards: readonly KanbanCard<any>[], columnId: string) =>
  cards.filter((card) => card.columnId === columnId).map((card) => card.id)

export function createDeferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })

  return { promise, resolve, reject }
}
