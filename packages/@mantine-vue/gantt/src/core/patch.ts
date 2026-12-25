import type {
  GanttActivity,
  GanttChangeSet,
  GanttChangeSource,
  GanttCollection,
  GanttCollectionChanges,
  GanttCollectionPatch,
  GanttDataset,
  GanttEntityPatch,
  GanttOperationType,
  GanttPatch,
  GanttUser,
} from '../types'
import { createGanttId, isEqual, isSameArray, toIdMap } from './utils'

type Entity = { id: string }

export const COLLECTIONS = [
  'projects',
  'calendars',
  'tasks',
  'dependencies',
  'resources',
  'assignments',
  'baselines',
] as const satisfies readonly GanttCollection[]

function diffEntity<T extends Entity>(before: T, after: T): GanttEntityPatch<T> | null {
  const from: Partial<T> = {}
  const to: Partial<T> = {}
  let isChanged = false

  for (const key of new Set([...Object.keys(before), ...Object.keys(after)]) as Set<keyof T>) {
    if (!isEqual(before[key], after[key])) {
      from[key] = before[key]
      to[key] = after[key]
      isChanged = true
    }
  }

  return isChanged ? { id: before.id, before: from, after: to } : null
}

function diffCollection<T extends Entity>(
  before: readonly T[],
  after: readonly T[],
): GanttCollectionPatch<T> | null {
  const previous = toIdMap(before)
  const next = toIdMap(after)
  const entities: GanttEntityPatch<T>[] = []

  before.forEach((entity) => {
    if (!next.has(entity.id)) {
      entities.push({ id: entity.id, before: entity, after: null })
    }
  })
  after.forEach((entity) => {
    const old = previous.get(entity.id)

    if (!old) {
      entities.push({ id: entity.id, before: null, after: entity })
    } else if (old !== entity) {
      const patch = diffEntity(old, entity)

      if (patch) {
        entities.push(patch)
      }
    }
  })

  const ids = { before: before.map(({ id }) => id), after: after.map(({ id }) => id) }
  // Without an order, new entities are appended. That has to be right in both directions.
  const kept = ids.before.filter((id) => next.has(id))
  const created = ids.after.filter((id) => !previous.has(id))
  const deleted = ids.before.filter((id) => !next.has(id))
  const isAppended =
    isSameArray([...kept, ...created], ids.after) && isSameArray([...kept, ...deleted], ids.before)
  const order = isAppended ? null : ids

  return entities.length > 0 || order ? { entities, order } : null
}

/** Difference between two versions of a plan, field by field. */
export function createPatch(before: GanttDataset<any>, after: GanttDataset<any>): GanttPatch {
  const patch: GanttPatch = {}

  COLLECTIONS.forEach((name) => {
    if (before[name] !== after[name]) {
      const difference = diffCollection<any>(before[name], after[name])

      if (difference) {
        patch[name] = difference
      }
    }
  })

  return patch
}

export const isEmptyPatch = (patch: GanttPatch) => Object.keys(patch).length === 0

export function invertPatch(patch: GanttPatch): GanttPatch {
  return Object.fromEntries(
    Object.entries(patch).map(([name, { entities, order }]) => [
      name,
      {
        entities: entities.map(({ id, before, after }) => ({ id, before: after, after: before })),
        order: order && { before: order.after, after: order.before },
      },
    ]),
  )
}

/** Sorts entities by a list of ids. Others stay behind the one they followed before. */
function applyOrder<T extends Entity>(items: readonly T[], ids: readonly string[]): T[] {
  const byId = toIdMap(items)
  const known = new Set(ids)
  const followers = new Map<string | null, T[]>()
  let previous: string | null = null

  items.forEach((item) => {
    if (known.has(item.id)) {
      previous = item.id
    } else {
      followers.set(previous, [...(followers.get(previous) ?? []), item])
    }
  })

  return [
    ...(followers.get(null) ?? []),
    ...ids.flatMap((id) => [
      ...(byId.has(id) ? [byId.get(id)!] : []),
      ...(followers.get(id) ?? []),
    ]),
  ]
}

function mergeFields<T extends Entity>(entity: T, changes: Partial<T>): T {
  const next = { ...entity, ...changes }

  for (const key of Object.keys(changes) as (keyof T)[]) {
    if (changes[key] === undefined) {
      delete next[key]
    }
  }

  return next
}

function applyCollection<T extends Entity>(
  items: readonly T[],
  { entities, order }: GanttCollectionPatch<T>,
): T[] {
  const changes = new Map(entities.map((entity) => [entity.id, entity]))
  const existing = new Set(items.map(({ id }) => id))
  const next = items.flatMap((item) => {
    const change = changes.get(item.id)

    return !change ? item : change.after === null ? [] : mergeFields(item, change.after)
  })

  entities.forEach(({ id, before, after }) => {
    // Fields of an entity that somebody else deleted meanwhile are not enough to restore it.
    if (before === null && after && !existing.has(id)) {
      next.push(after as T)
    }
  })

  return order ? applyOrder(next, order.after) : next
}

/** Applies a patch. Values that it does not contain keep the changes made since. */
export function applyPatch<TData>(
  data: GanttDataset<TData>,
  patch: GanttPatch,
): GanttDataset<TData> {
  const next: any = { ...data }

  COLLECTIONS.forEach((name) => {
    const change = patch[name]

    if (change) {
      next[name] = applyCollection<any>(data[name], change)
    }
  })

  return next
}

/** Positions of a longest increasing subsequence. */
function getIncreasing(values: readonly number[]): Set<number> {
  const tails: number[] = []
  const previous: number[] = []

  values.forEach((value, index) => {
    let low = 0
    let high = tails.length

    while (low < high) {
      const middle = (low + high) >> 1

      if (values[tails[middle]] < value) {
        low = middle + 1
      } else {
        high = middle
      }
    }

    previous[index] = low > 0 ? tails[low - 1] : -1
    tails[low] = index
  })

  const result = new Set<number>()
  let current = tails.at(-1) ?? -1

  while (current >= 0) {
    result.add(current)
    current = previous[current]
  }

  return result
}

/** Smallest list of entities whose position has to be saved. */
function getMoved({ before, after }: { before: string[]; after: string[] }) {
  const positions = new Map(before.map((id, index) => [id, index]))
  const kept = after.filter((id) => positions.has(id))
  const inPlace = getIncreasing(kept.map((id) => positions.get(id)!))
  const stable = new Set(kept.filter((_, index) => inPlace.has(index)))

  return after.flatMap((id, index) =>
    stable.has(id) ? [] : { id, afterId: index > 0 ? after[index - 1] : null },
  )
}

/** Converts a patch to what a backend saves. Removed values are `null`, since JSON has no other. */
export function toChangeSet(patch: GanttPatch): GanttChangeSet {
  return Object.fromEntries(
    Object.entries(patch).map(([name, { entities, order }]) => {
      const changes: GanttCollectionChanges = {
        created: [],
        updated: [],
        deleted: [],
        moved: order ? getMoved(order) : [],
      }

      entities.forEach(({ id, before, after }) => {
        if (before === null) {
          changes.created.push(after)
        } else if (after === null) {
          changes.deleted.push(id)
        } else {
          changes.updated.push({
            id,
            changes: Object.fromEntries(
              Object.entries(after).map(([key, value]) => [key, value ?? null]),
            ),
          })
        }
      })

      return [name, changes]
    }),
  )
}

/** Applies a change set of a backend or of somebody else. */
export function applyChangeSet<TData>(
  data: GanttDataset<TData>,
  changes: GanttChangeSet,
): GanttDataset<TData> {
  const next: any = { ...data }

  COLLECTIONS.forEach((name) => {
    const change = changes[name]

    if (!change) {
      return
    }

    const { created = [], updated = [], deleted = [], moved = [] } = change
    const removed = new Set(deleted)
    const updates = new Map(updated.map((item) => [item.id, item.changes]))
    const additions = toIdMap(created as Entity[])
    let items = (data[name] as Entity[]).flatMap((item) => {
      if (removed.has(item.id)) {
        return []
      }

      const value = additions.get(item.id) ?? item

      additions.delete(item.id)

      return updates.has(item.id) ? { ...value, ...updates.get(item.id) } : value
    })

    items.push(...additions.values())

    if (moved.length > 0) {
      const byId = toIdMap(items)
      const ids = new Set(moved.map(({ id }) => id))

      items = items.filter(({ id }) => !ids.has(id))
      moved.forEach(({ id, afterId }) => {
        const item = byId.get(id)

        if (item) {
          const index = items.findIndex((other) => other.id === afterId)

          items.splice(index === -1 && afterId !== null ? items.length : index + 1, 0, item)
        }
      })
    }

    next[name] = items
  })

  return next
}

/** One record per changed entity, for an audit log. */
export function toActivities(
  patch: GanttPatch,
  data: GanttDataset<any>,
  context: { user: GanttUser | null; source: GanttChangeSource; type: GanttOperationType },
): GanttActivity[] {
  const at = new Date().toISOString()

  return Object.entries(patch).flatMap(([name, { entities }]) => {
    const collection = name as GanttCollection
    const byId = toIdMap(data[collection] as Entity[])

    return entities.map(({ id, before, after }) => ({
      ...context,
      id: createGanttId(),
      at,
      collection,
      entityId: id,
      entityName: ((byId.get(id) as any)?.name ?? before?.name ?? after?.name ?? id) as string,
      action: before === null ? 'create' : after === null ? 'delete' : 'update',
      before,
      after,
    }))
  })
}
