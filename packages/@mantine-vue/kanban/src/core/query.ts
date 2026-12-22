import { isReactive } from 'vue'
import type {
  KanbanCard,
  KanbanFilters,
  KanbanLabel,
  KanbanPriority,
  KanbanSort,
  KanbanUser,
} from '../types'
import { getFieldValue, isEmptyValue, toDay, toDayString } from './utils'

export const DEFAULT_PRIORITIES: KanbanPriority[] = [
  { id: 'urgent', label: 'Urgent', color: 'red', weight: 4 },
  { id: 'high', label: 'High', color: 'orange', weight: 3 },
  { id: 'medium', label: 'Medium', color: 'blue', weight: 2 },
  { id: 'low', label: 'Low', color: 'gray', weight: 1 },
]

/** Lookups that queries need beyond the card itself. */
export interface KanbanQueryContext<TData = any> {
  users: ReadonlyMap<string, KanbanUser>
  labels: ReadonlyMap<string, KanbanLabel>
  priorities: ReadonlyMap<string, KanbanPriority>
  isDone: (card: KanbanCard<TData>) => boolean
  isBlocked: (card: KanbanCard<TData>) => boolean

  /** Adds texts the search looks at. */
  getSearchText?: (card: KanbanCard<TData>) => string | string[]
  sorters?: Record<string, (a: KanbanCard<TData>, b: KanbanCard<TData>) => number>

  /** Current day as `YYYY-MM-DD`. */
  today?: string
}

/** Lowercase text without diacritics, so that "cafe" finds "Café". */
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

function getSearchText<TData>(card: KanbanCard<TData>, context: KanbanQueryContext<TData>): string {
  const custom = context.getSearchText?.(card) ?? []

  return normalize(
    [
      card.id,
      card.title,
      card.description,
      ...(card.labelIds ?? []).map((id) => context.labels.get(id)?.name),
      ...(card.assigneeIds ?? []).map((id) => context.users.get(id)?.name),
      ...(Array.isArray(custom) ? custom : [custom]),
    ]
      .filter(Boolean)
      .join('\n'),
  )
}

/**
 * Creates a predicate for a search. Every word has to occur, in any order.
 *
 * The text of a card is cached for as long as `cache` lives, since typing searches the same cards
 * over and over. Cards that Vue tracks may change in place and are not cached.
 */
export function createSearchPredicate<TData>(
  search: string,
  context: KanbanQueryContext<TData>,
  cache = new WeakMap<object, string>(),
): ((card: KanbanCard<TData>) => boolean) | null {
  const words = normalize(search).split(/\s+/).filter(Boolean)

  if (words.length === 0) {
    return null
  }

  return (card) => {
    let text = isReactive(card) ? undefined : cache.get(card)

    if (text === undefined) {
      text = getSearchText(card, context)
      cache.set(card, text)
    }

    return words.every((word) => text.includes(word))
  }
}

/** Whether the due date of an unfinished card has passed. */
export function isOverdue(
  card: Pick<KanbanCard<any>, 'dueDate'>,
  done = false,
  today = toDayString(new Date()),
): boolean {
  const day = toDay(card.dueDate)

  return !done && day !== null && day < today
}

export function matchesFilters<TData>(
  card: KanbanCard<TData>,
  filters: KanbanFilters,
  context: KanbanQueryContext<TData>,
): boolean {
  const { assigneeIds, labelIds, priorities, types, dueAfter, dueBefore } = filters

  if (assigneeIds?.length) {
    const assigned = card.assigneeIds ?? []

    if (!assigneeIds.some((id) => (id === null ? assigned.length === 0 : assigned.includes(id)))) {
      return false
    }
  }

  if (labelIds?.length && !labelIds.some((id) => card.labelIds?.includes(id))) {
    return false
  }

  if (priorities?.length && !priorities.includes(card.priority ?? '')) {
    return false
  }

  if (types?.length && !types.includes(card.type ?? '')) {
    return false
  }

  if (dueAfter || dueBefore) {
    const day = toDay(card.dueDate)

    if (!day || (dueAfter && day < dueAfter) || (dueBefore && day > dueBefore)) {
      return false
    }
  }

  if (filters.overdue && !isOverdue(card, context.isDone(card), context.today)) {
    return false
  }

  return !filters.blocked || context.isBlocked(card)
}

/** Number of filters in use, for badges. Custom filters count one by one. */
export function countActiveFilters(filters: KanbanFilters): number {
  const { custom, dueAfter, dueBefore, ...rest } = filters

  return (
    [...Object.values(rest), ...Object.values(custom ?? {})].filter(
      (value) => value !== false && !isEmptyValue(value),
    ).length + Number(!!dueAfter || !!dueBefore)
  )
}

function compareValues(a: unknown, b: unknown, collator: Intl.Collator): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b
  }

  return collator.compare(String(a), String(b))
}

/** Sorts cards without changing the array. Cards without a value come last either way. */
export function sortCards<TData>(
  cards: readonly KanbanCard<TData>[],
  sort: KanbanSort | null,
  context: Pick<KanbanQueryContext<TData>, 'priorities' | 'sorters'>,
): readonly KanbanCard<TData>[] {
  if (!sort) {
    return cards
  }

  const direction = sort.direction === 'desc' ? -1 : 1
  const custom = context.sorters?.[sort.field]

  if (custom) {
    return [...cards].sort((a, b) => custom(a, b) * direction)
  }

  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  const getValue = (card: KanbanCard<TData>) =>
    sort.field === 'priority'
      ? context.priorities.get(card.priority ?? '')?.weight
      : getFieldValue(card, sort.field)

  return cards
    .map((card) => ({ card, value: getValue(card) }))
    .sort((a, b) => {
      const emptyA = isEmptyValue(a.value)
      const emptyB = isEmptyValue(b.value)

      return emptyA || emptyB
        ? Number(emptyA) - Number(emptyB)
        : compareValues(a.value, b.value, collator) * direction
    })
    .map(({ card }) => card)
}
