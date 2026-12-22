import type {
  KanbanActivity,
  KanbanBoardData,
  KanbanCard,
  KanbanChangeSet,
  KanbanChangeSource,
  KanbanColumn,
  KanbanEntityChange,
  KanbanEntityChangeSet,
  KanbanFieldChange,
  KanbanPatch,
  KanbanPosition,
} from '../types'
import { getColumnKeyMap, type KanbanTouched } from './operations'
import { createKanbanId, isSameValue } from './utils'

type Entity = { id: string; data?: any }

/** Fields that differ between two versions of an entity. `data` is compared key by key. */
export function diffEntity(before: Entity, after: Entity): KanbanFieldChange[] {
  const compare = (a: any, b: any, prefix: string): KanbanFieldChange[] =>
    [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) => {
      if (isSameValue(a[key], b[key])) {
        return []
      }

      if (!prefix && key === 'data' && a.data && b.data) {
        return compare(a.data, b.data, 'data.')
      }

      return [{ field: `${prefix}${key}`, from: a[key], to: b[key] }]
    })

  return compare(before, after, '')
}

function createEntityChanges<T extends Entity>(
  before: readonly T[],
  after: readonly T[],
  touched: ReadonlySet<string>,
): KanbanEntityChange<T>[] {
  if (touched.size === 0) {
    return []
  }

  const collect = (items: readonly T[]) => {
    const found = new Map<string, { entity: T; previous: string | null }>()

    items.forEach((entity, index) => {
      if (touched.has(entity.id)) {
        found.set(entity.id, { entity, previous: items[index - 1]?.id ?? null })
      }
    })

    return found
  }

  const previous = collect(before)
  const next = collect(after)
  const movedIds = new Set<string>()

  // Entities that are left come first, in their new order, so that changes read top to bottom.
  return [...new Set([...next.keys(), ...previous.keys()])].flatMap((id) => {
    const from = previous.get(id)
    const to = next.get(id)
    // Something that follows a moved entity moved along with it, even if its predecessor is the same.
    const moved =
      !!from && !!to && (from.previous !== to.previous || movedIds.has(to.previous ?? ''))

    if (moved) {
      movedIds.add(id)
    }

    if (from && to && !moved && isSameValue(from.entity, to.entity)) {
      return []
    }

    return [
      {
        id,
        before: from?.entity ?? null,
        after: to?.entity ?? null,
        moved,
        previousBefore: from?.previous ?? null,
        previousAfter: to?.previous ?? null,
      },
    ]
  })
}

export function createPatch<TData>(
  before: KanbanBoardData<TData>,
  after: KanbanBoardData<TData>,
  touched: KanbanTouched,
): KanbanPatch<TData> {
  return {
    cards: createEntityChanges(before.cards, after.cards, touched.cards),
    columns: createEntityChanges(before.columns, after.columns, touched.columns),
    swimlanes: createEntityChanges(before.swimlanes, after.swimlanes, touched.swimlanes),
  }
}

export const isEmptyPatch = (patch: KanbanPatch<any>) =>
  patch.cards.length === 0 && patch.columns.length === 0 && patch.swimlanes.length === 0

export function invertPatch<TData>(patch: KanbanPatch<TData>): KanbanPatch<TData> {
  const invert = <T>(change: KanbanEntityChange<T>): KanbanEntityChange<T> => ({
    id: change.id,
    before: change.after,
    after: change.before,
    moved: change.moved,
    previousBefore: change.previousAfter,
    previousAfter: change.previousBefore,
  })

  return {
    cards: patch.cards.map(invert),
    columns: patch.columns.map(invert),
    swimlanes: patch.swimlanes.map(invert),
  }
}

/** Applies only the fields that differ, so changes made to other fields meanwhile survive. */
export function applyFields<T extends Entity>(current: T, before: T, after: T): T {
  const next: any = { ...current }

  diffEntity(before, after).forEach(({ field, to }) => {
    const isData = field.startsWith('data.')
    const key = isData ? field.slice(5) : field

    if (isData && next.data === current.data) {
      next.data = { ...current.data }
    }

    const target = isData ? next.data : next

    if (to === undefined) {
      delete target[key]
    } else {
      target[key] = to
    }
  })

  return next
}

function applyEntityChanges<T extends Entity>(
  items: readonly T[],
  changes: readonly KanbanEntityChange<T>[],
): T[] {
  if (changes.length === 0) {
    return items as T[]
  }

  const byId = new Map(changes.map((change) => [change.id, change]))
  const pending = new Map<string, { entity: T; previous: string | null }>()
  const present = new Set(items.map((item) => item.id))
  const next: T[] = []

  items.forEach((item) => {
    const change = byId.get(item.id)

    if (!change) {
      next.push(item)
    } else if (change.after) {
      const entity = change.before ? applyFields(item, change.before, change.after) : change.after

      if (change.moved) {
        pending.set(item.id, { entity, previous: change.previousAfter })
      } else {
        next.push(entity)
      }
    }
  })

  changes.forEach((change) => {
    // Something that was updated here but deleted elsewhere stays deleted.
    if (change.after && !change.before && !present.has(change.id)) {
      pending.set(change.id, { entity: change.after, previous: change.previousAfter })
    }
  })

  function insert(id: string) {
    const item = pending.get(id)

    if (!item) {
      return
    }

    pending.delete(id)

    if (item.previous === null) {
      next.unshift(item.entity)
      return
    }

    // The predecessor may be waiting to be inserted as well.
    insert(item.previous)

    const index = next.findIndex((entity) => entity.id === item.previous)

    next.splice(index < 0 ? next.length : index + 1, 0, item.entity)
  }

  ;[...pending.keys()].forEach(insert)

  return next
}

export function applyPatch<TData>(
  board: KanbanBoardData<TData>,
  patch: KanbanPatch<TData>,
): KanbanBoardData<TData> {
  return {
    cards: applyEntityChanges(board.cards, patch.cards),
    columns: applyEntityChanges(board.columns, patch.columns),
    swimlanes: applyEntityChanges(board.swimlanes, patch.swimlanes),
  }
}

function toEntityChangeSet<T extends Entity>(
  changes: readonly KanbanEntityChange<T>[],
  getPosition: (id: string) => KanbanPosition,
): KanbanEntityChangeSet<T> {
  const result: KanbanEntityChangeSet<T> = { created: [], updated: [], deleted: [] }

  changes.forEach((change) => {
    if (!change.after) {
      result.deleted.push(change.id)
    } else if (!change.before) {
      result.created.push({ entity: change.after, position: getPosition(change.id) })
    } else {
      const fields: any = {}

      diffEntity(change.before, change.after).forEach(({ field, to }) => {
        if (field.startsWith('data.')) {
          fields.data = change.after!.data
        } else {
          // `undefined` would disappear in JSON, and with it the information that it was removed.
          fields[field] = to === undefined ? null : to
        }
      })

      result.updated.push({
        id: change.id,
        changes: fields,
        entity: change.after,
        ...((change.moved || 'columnId' in fields || 'swimlaneId' in fields) && {
          position: getPosition(change.id),
        }),
      })
    }
  })

  return result
}

function createPositionLookup<T extends { id: string }>(
  items: readonly T[],
  getGroup: (item: T) => unknown,
) {
  let positions: Map<string, KanbanPosition> | null = null

  return (id: string): KanbanPosition => {
    if (!positions) {
      positions = new Map()

      const groups = new Map<unknown, string[]>()

      items.forEach((item) => {
        const group = getGroup(item)
        const ids = groups.get(group)

        if (ids) {
          ids.push(item.id)
        } else {
          groups.set(group, [item.id])
        }
      })

      groups.forEach((ids) =>
        ids.forEach((item, index) =>
          positions!.set(item, {
            afterId: ids[index - 1] ?? null,
            beforeId: ids[index + 1] ?? null,
            index,
          }),
        ),
      )
    }

    return positions.get(id) ?? { afterId: null, beforeId: null, index: 0 }
  }
}

/** Translates a patch into what a backend has to store. */
export function toChangeSet<TData>(
  patch: KanbanPatch<TData>,
  board: KanbanBoardData<TData>,
): KanbanChangeSet<TData> {
  const columnsByKey = getColumnKeyMap(board.columns)
  const getParent = (item: { parentId?: string | null }) => item.parentId ?? null

  return {
    cards: toEntityChangeSet(
      patch.cards,
      createPositionLookup(
        board.cards,
        (card: KanbanCard<TData>) => columnsByKey.get(card.columnId)?.id ?? card.columnId,
      ),
    ),
    columns: toEntityChangeSet(
      patch.columns,
      createPositionLookup(board.columns, getParent as (column: KanbanColumn) => string | null),
    ),
    swimlanes: toEntityChangeSet(patch.swimlanes, createPositionLookup(board.swimlanes, getParent)),
  }
}

/** Audit records of a patch, one per entity. */
export function toActivities(
  patch: KanbanPatch<any>,
  source: KanbanChangeSource,
  userId: string | null,
  timestamp = new Date().toISOString(),
): KanbanActivity[] {
  const collect = (entity: KanbanActivity['entity'], changes: KanbanEntityChange<any>[]) =>
    changes.map((change): KanbanActivity => {
      const fields = change.before && change.after ? diffEntity(change.before, change.after) : []
      const changedPlace =
        change.moved || fields.some(({ field }) => field === 'columnId' || field === 'swimlaneId')

      return {
        id: createKanbanId(),
        timestamp,
        userId,
        source,
        action: !change.before
          ? 'created'
          : !change.after
            ? 'deleted'
            : changedPlace
              ? 'moved'
              : 'updated',
        entity,
        entityId: change.id,
        title: (change.after ?? change.before).title,
        changes: fields,
      }
    })

  return [
    ...collect('card', patch.cards),
    ...collect('column', patch.columns),
    ...collect('swimlane', patch.swimlanes),
  ]
}
