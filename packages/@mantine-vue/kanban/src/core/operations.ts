import type {
  KanbanBoardData,
  KanbanCard,
  KanbanColumn,
  KanbanLocation,
  KanbanOperation,
} from '../types'
import { isSameValue } from './utils'

/** Ids of the entities an operation touched. */
export interface KanbanTouched {
  cards: Set<string>
  columns: Set<string>
  swimlanes: Set<string>
}

export interface KanbanReduction<TData> {
  board: KanbanBoardData<TData>
  touched: KanbanTouched
}

/** Maps every value of `card.columnId` to the column that shows it. */
export function getColumnKeyMap(columns: readonly KanbanColumn[]): Map<string, KanbanColumn> {
  const map = new Map<string, KanbanColumn>()

  columns.forEach((column) => column.keys?.forEach((key) => map.set(key, column)))
  // Ids win over additional keys of other columns.
  columns.forEach((column) => map.set(column.id, column))

  return map
}

/** Merges changes into an entity. `data` is merged key by key, everything else is replaced. */
export function mergeEntity<T extends { id: string; data?: any }>(
  entity: T,
  changes: Partial<T>,
): T {
  const next = { ...entity, ...changes, id: entity.id }

  if (changes.data !== undefined && entity.data !== undefined) {
    next.data = { ...entity.data, ...changes.data }
  }

  return next
}

export function hasChanges<T extends { id: string; data?: any }>(entity: T, changes: Partial<T>) {
  return Object.entries(changes).some(([key, value]) =>
    key === 'data' && entity.data
      ? Object.entries(value ?? {}).some(([name, item]) => !isSameValue(entity.data[name], item))
      : key !== 'id' && !isSameValue((entity as any)[key], value),
  )
}

/** Ids of an entity and everything nested below it. */
export function getSubtreeIds(
  items: readonly { id: string; parentId?: string | null }[],
  id: string,
): Set<string> {
  const ids = new Set([id])
  let size = 0

  // Children may come before their parent, so this repeats until nothing is added.
  while (size !== ids.size) {
    size = ids.size
    items.forEach((item) => {
      if (item.parentId && ids.has(item.parentId)) {
        ids.add(item.id)
      }
    })
  }

  return ids
}

/** Index at which cards are inserted to end up at a location. */
export function getInsertionIndex<TData>(
  cards: readonly KanbanCard<TData>[],
  to: KanbanLocation,
  isInCell: (card: KanbanCard<TData>) => boolean,
): number {
  if (to.beforeId) {
    const index = cards.findIndex((card) => card.id === to.beforeId)

    if (index >= 0) {
      return index
    }
  }

  let position = 0
  let last = -1

  for (let index = 0; index < cards.length; index += 1) {
    if (isInCell(cards[index])) {
      if (to.beforeId === undefined && to.index !== undefined && position >= to.index) {
        return index
      }

      position += 1
      last = index
    }
  }

  return last >= 0 ? last + 1 : cards.length
}

function insertAt<T>(items: readonly T[], index: number, inserted: readonly T[]): T[] {
  return [...items.slice(0, index), ...inserted, ...items.slice(index)]
}

function insertBefore<T extends { id: string }>(
  items: readonly T[],
  beforeId: string | null | undefined,
  inserted: readonly T[],
): T[] {
  const index = beforeId ? items.findIndex((item) => item.id === beforeId) : -1

  return insertAt(items, index < 0 ? items.length : index, inserted)
}

function updateEntity<T extends { id: string }>(
  items: readonly T[],
  id: string,
  changes: Partial<T>,
  touched: Set<string>,
): T[] {
  return items.map((item) => {
    if (item.id !== id || !hasChanges(item, changes)) {
      return item
    }

    touched.add(id)

    return mergeEntity(item, changes)
  })
}

function moveEntity<T extends { id: string; parentId?: string | null }>(
  items: readonly T[],
  { id, beforeId, parentId }: { id: string; beforeId: string | null; parentId?: string | null },
  touched: Set<string>,
): T[] {
  const item = items.find((candidate) => candidate.id === id)

  // Moving something into its own subtree would detach it from the board.
  if (!item || beforeId === id || (parentId && getSubtreeIds(items, id).has(parentId))) {
    return [...items]
  }

  touched.add(id)

  const next =
    parentId === undefined || (item.parentId ?? null) === parentId ? item : { ...item, parentId }

  return insertBefore(
    items.filter((candidate) => candidate.id !== id),
    beforeId,
    [next],
  )
}

/**
 * Applies an operation to a board without mutating it.
 *
 * Untouched entities keep their identity, which is what rendering, history and persistence rely on.
 */
export function reduceBoard<TData>(
  board: KanbanBoardData<TData>,
  operation: KanbanOperation<TData>,
): KanbanReduction<TData> {
  const touched: KanbanTouched = { cards: new Set(), columns: new Set(), swimlanes: new Set() }
  const next: KanbanBoardData<TData> = { ...board }
  const columnsByKey = getColumnKeyMap(board.columns)
  const getColumnId = (key: string) => columnsByKey.get(key)?.id ?? key

  const isInCell = (to: KanbanLocation) => (card: KanbanCard<TData>) =>
    getColumnId(card.columnId) === to.columnId &&
    (to.swimlaneId === undefined || (card.swimlaneId ?? null) === to.swimlaneId)

  function removeCards(ids: ReadonlySet<string>) {
    next.cards = next.cards
      .filter((card) => {
        if (!ids.has(card.id)) {
          return true
        }

        touched.cards.add(card.id)

        return false
      })
      .map((card) => {
        const hasDependency = card.dependencies?.some(({ cardId }) => ids.has(cardId))
        const isOrphan = !!card.parentId && ids.has(card.parentId)

        if (!hasDependency && !isOrphan) {
          return card
        }

        touched.cards.add(card.id)

        return {
          ...card,
          ...(hasDependency && {
            dependencies: card.dependencies!.filter(({ cardId }) => !ids.has(cardId)),
          }),
          ...(isOrphan && { parentId: null }),
        }
      })
  }

  function changeCards(
    test: (card: KanbanCard<TData>) => boolean,
    changes: Partial<KanbanCard<TData>>,
  ) {
    next.cards = next.cards.map((card) => {
      if (!test(card)) {
        return card
      }

      touched.cards.add(card.id)

      return { ...card, ...changes }
    })
  }

  switch (operation.type) {
    case 'card:add': {
      const index = getInsertionIndex(board.cards, operation.to, isInCell(operation.to))

      operation.cards.forEach((card) => touched.cards.add(card.id))
      next.cards = insertAt(board.cards, index, operation.cards)
      break
    }

    case 'card:update': {
      const updates = new Map(operation.updates.map((update) => [update.id, update.changes]))

      next.cards = board.cards.map((card) => {
        const changes = updates.get(card.id)

        if (!changes || !hasChanges(card, changes)) {
          return card
        }

        touched.cards.add(card.id)

        return mergeEntity(card, changes)
      })
      break
    }

    case 'card:move': {
      const { to, changes } = operation
      const ids = new Set(operation.cardIds)
      const byId = new Map<string, KanbanCard<TData>>()
      const rest: KanbanCard<TData>[] = []

      board.cards.forEach((card) => {
        if (ids.has(card.id)) {
          byId.set(card.id, card)
        } else {
          rest.push(card)
        }
      })

      // Cards arrive in the order given by the operation, not in the one of the board.
      const moved = operation.cardIds.flatMap((id) => {
        const card = byId.get(id)

        if (!card) {
          return []
        }

        const target: Partial<KanbanCard<TData>> = { ...changes?.[id] }

        if (getColumnId(card.columnId) !== to.columnId) {
          target.columnId = to.columnId
        }

        if (to.swimlaneId !== undefined && (card.swimlaneId ?? null) !== to.swimlaneId) {
          target.swimlaneId = to.swimlaneId
        }

        touched.cards.add(id)

        return [hasChanges(card, target) ? mergeEntity(card, target) : card]
      })

      // Dropping cards in front of one of themselves means in front of the next one that stays.
      let { beforeId } = to

      if (beforeId && ids.has(beforeId)) {
        const start = board.cards.findIndex((card) => card.id === beforeId)
        const inCell = isInCell(to)

        beforeId =
          board.cards.slice(start).find((card) => !ids.has(card.id) && inCell(card))?.id ?? null
      }

      const location = { ...to, beforeId }

      next.cards = insertAt(rest, getInsertionIndex(rest, location, isInCell(to)), moved)
      break
    }

    case 'card:delete':
      removeCards(new Set(operation.cardIds))
      break

    case 'column:add':
      touched.columns.add(operation.column.id)
      next.columns = insertBefore(board.columns, operation.beforeId, [operation.column])
      break

    case 'column:update':
      next.columns = updateEntity(board.columns, operation.id, operation.changes, touched.columns)
      break

    case 'column:move':
      next.columns = moveEntity(board.columns, operation, touched.columns)
      break

    case 'column:delete': {
      const ids = getSubtreeIds(board.columns, operation.id)
      const isAffected = (card: KanbanCard<TData>) => ids.has(getColumnId(card.columnId))

      ids.forEach((id) => touched.columns.add(id))
      next.columns = board.columns.filter((column) => !ids.has(column.id))

      if (operation.moveCardsTo) {
        changeCards(isAffected, { columnId: operation.moveCardsTo } as Partial<KanbanCard<TData>>)
      } else {
        removeCards(new Set(board.cards.filter(isAffected).map((card) => card.id)))
      }

      break
    }

    case 'swimlane:add':
      touched.swimlanes.add(operation.swimlane.id)
      next.swimlanes = insertBefore(board.swimlanes, operation.beforeId, [operation.swimlane])
      break

    case 'swimlane:update':
      next.swimlanes = updateEntity(
        board.swimlanes,
        operation.id,
        operation.changes,
        touched.swimlanes,
      )
      break

    case 'swimlane:move':
      next.swimlanes = moveEntity(board.swimlanes, operation, touched.swimlanes)
      break

    case 'swimlane:delete': {
      const ids = getSubtreeIds(board.swimlanes, operation.id)

      ids.forEach((id) => touched.swimlanes.add(id))
      next.swimlanes = board.swimlanes.filter((swimlane) => !ids.has(swimlane.id))
      changeCards((card) => !!card.swimlaneId && ids.has(card.swimlaneId), {
        swimlaneId: operation.moveCardsTo ?? null,
      } as Partial<KanbanCard<TData>>)
      break
    }

    case 'board:import': {
      const collect = (key: keyof KanbanTouched) => {
        board[key].forEach((item) => touched[key].add(item.id))
        operation.board[key].forEach((item) => touched[key].add(item.id))
      }

      collect('cards')
      collect('columns')
      collect('swimlanes')
      next.cards = operation.board.cards
      next.columns = operation.board.columns
      next.swimlanes = operation.board.swimlanes
      break
    }
  }

  return { board: next, touched }
}
