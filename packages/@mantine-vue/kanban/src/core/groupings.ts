import type {
  KanbanGrouping,
  KanbanGroupingField,
  KanbanLabel,
  KanbanPriority,
  KanbanUser,
} from '../types'

export interface KanbanGroupingSources {
  users: readonly KanbanUser[]
  labels: readonly KanbanLabel[]
  priorities: readonly KanbanPriority[]
}

/** Replaces the first entry, which is the one that decides about the group. */
const replaceFirst = (ids: string[] | undefined, key: string | null) =>
  key === null ? [] : [key, ...(ids ?? []).slice(1).filter((id) => id !== key)]

/** Groups follow the order in which users, labels or priorities are listed. */
function compareBy(ids: readonly string[]) {
  const order = new Map(ids.map((id, index) => [id, index]))
  const getOrder = (key: string | null) =>
    key === null ? Number.POSITIVE_INFINITY : (order.get(key) ?? ids.length)

  return (a: string | null, b: string | null) => {
    const left = getOrder(a)
    const right = getOrder(b)

    return left === right ? 0 : left - right
  }
}

export function createBuiltInGroupings(
  sources: KanbanGroupingSources,
  getUnassignedTitle: (field: KanbanGroupingField) => string,
): Record<KanbanGroupingField, KanbanGrouping<any>> {
  const { users, labels, priorities } = sources
  const ids = (items: readonly { id: string }[]) => items.map((item) => item.id)

  return {
    assignee: {
      id: 'assignee',
      getKey: (card) => card.assigneeIds?.[0],
      getTitle: (key) =>
        key === null
          ? getUnassignedTitle('assignee')
          : (users.find((user) => user.id === key)?.name ?? key),
      setKey: (card, key) => ({ assigneeIds: replaceFirst(card.assigneeIds, key) }),
      compare: compareBy(ids(users)),
    },
    label: {
      id: 'label',
      getKey: (card) => card.labelIds?.[0],
      getTitle: (key) =>
        key === null
          ? getUnassignedTitle('label')
          : (labels.find((label) => label.id === key)?.name ?? key),
      getColor: (key) => labels.find((label) => label.id === key)?.color,
      setKey: (card, key) => ({ labelIds: replaceFirst(card.labelIds, key) }),
      compare: compareBy(ids(labels)),
    },
    priority: {
      id: 'priority',
      getKey: (card) => card.priority,
      getTitle: (key) =>
        key === null
          ? getUnassignedTitle('priority')
          : (priorities.find((priority) => priority.id === key)?.label ?? key),
      getColor: (key) => priorities.find((priority) => priority.id === key)?.color,
      setKey: (_card, key) => ({ priority: key }),
      keys: ids(priorities),
      compare: compareBy(ids(priorities)),
    },
    type: {
      id: 'type',
      getKey: (card) => card.type,
      getTitle: (key) => key ?? getUnassignedTitle('type'),
      setKey: (_card, key) => ({ type: key ?? undefined }),
    },
  }
}
