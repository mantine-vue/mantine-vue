import type {
  KanbanBoardData,
  KanbanChangeSet,
  KanbanEntityChangeSet,
  KanbanPosition,
} from '../types'

function applyEntities<T extends { id: string }>(
  items: readonly T[],
  { created, updated, deleted }: KanbanEntityChangeSet<T>,
): T[] {
  const removed = new Set(deleted)
  const changes = new Map(updated.map((record) => [record.id, record]))
  const placed: { entity: T; position: KanbanPosition }[] = [...created]
  const createdIds = new Set(created.map(({ entity }) => entity.id))

  const next = items.flatMap((item) => {
    if (removed.has(item.id) || createdIds.has(item.id)) {
      return []
    }

    const record = changes.get(item.id)

    if (!record) {
      return [item]
    }

    const entity = { ...item, ...record.changes }

    if (record.position) {
      placed.push({ entity, position: record.position })
      return []
    }

    return [entity]
  })

  const successors = new Map(placed.map(({ entity, position }) => [entity.id, position.beforeId]))

  // Records may refer to each other, so the ones further up have to be there first.
  placed
    .sort((a, b) => a.position.index - b.position.index)
    .forEach(({ entity, position }) => {
      const after = next.findIndex((item) => item.id === position.afterId)
      let before = next.findIndex((item) => item.id === position.beforeId)
      let { beforeId } = position

      // What follows may have to be placed as well. Look for the first one behind it that is there.
      const visited = new Set<string>()

      while (after === -1 && before === -1 && beforeId !== null) {
        if (visited.has(beforeId)) {
          throw new Error('Circular positions in change set')
        }

        visited.add(beforeId)
        beforeId = successors.get(beforeId) ?? null
        before = next.findIndex((item) => item.id === beforeId)
      }

      const index = after !== -1 ? after + 1 : before !== -1 ? before : next.length

      next.splice(index, 0, entity)
    })

  return next
}

/**
 * Applies the changes of `adapter.persist` to a stored board. It has no dependencies on a browser,
 * so a server that keeps boards as documents can use it as it is.
 */
export function applyChangeSet<TData>(
  board: KanbanBoardData<TData>,
  changes: KanbanChangeSet<TData>,
): KanbanBoardData<TData> {
  return {
    cards: applyEntities(board.cards, changes.cards),
    columns: applyEntities(board.columns, changes.columns),
    swimlanes: applyEntities(board.swimlanes, changes.swimlanes),
  }
}
