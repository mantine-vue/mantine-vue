import { applyChangeSet } from '../core/change-set'
import { getColumnKeyMap } from '../core/operations'
import {
  createSearchPredicate,
  DEFAULT_PRIORITIES,
  matchesFilters,
  sortCards,
  type KanbanQueryContext,
} from '../core/query'
import { createKanbanId } from '../core/utils'
import type {
  KanbanAdapter,
  KanbanBoardData,
  KanbanCard,
  KanbanChangeSet,
  KanbanColumn,
  KanbanData,
  KanbanLabel,
  KanbanLoadParams,
  KanbanPriority,
  KanbanRemoteEvent,
  KanbanSwimlane,
  KanbanUser,
} from '../types'

export interface KanbanMemoryAdapterOptions<TData = KanbanData> {
  cards?: KanbanCard<TData>[]
  columns?: KanbanColumn[]
  swimlanes?: KanbanSwimlane[]

  /** Names the search looks at. */
  users?: KanbanUser[]

  /** Names the search looks at. */
  labelOptions?: KanbanLabel[]

  /** Weights the sort by priority uses. */
  priorities?: KanbanPriority[]

  /** Time in ms every request takes. @default 0 */
  latency?: number

  /** Cards delivered per column and request. Everything at once by default. */
  pageSize?: number

  /** Rejects a change by throwing, to try out what happens when saving fails. */
  onPersist?: (changes: KanbanChangeSet<TData>) => void | Promise<void>
}

export interface KanbanMemoryAdapter<TData = KanbanData> extends Required<KanbanAdapter<TData>> {
  /** Board as it is stored. */
  getBoard: () => KanbanBoardData<TData>

  /** Makes a change as if somebody else did. Every connected board receives it. */
  emit: (event: KanbanRemoteEvent<TData>) => void
}

function applyEvent<TData>(
  board: KanbanBoardData<TData>,
  event: KanbanRemoteEvent<TData>,
): KanbanBoardData<TData> {
  if (event.type === 'reload') {
    return board
  }

  const [entity, action] = event.type.split(':') as ['card' | 'column' | 'swimlane', string]
  const key = `${entity}s` as const
  const list: { id: string }[] = board[key]

  if (action === 'delete') {
    const { id } = event as { id: string }

    return { ...board, [key]: list.filter((item) => item.id !== id) }
  }

  const { [entity as 'card']: value, beforeId } = event as unknown as {
    card: { id: string }
    beforeId?: string | null
  }
  const current = list.findIndex((item) => item.id === value.id)

  if (current !== -1 && beforeId === undefined) {
    return { ...board, [key]: list.map((item) => (item.id === value.id ? value : item)) }
  }

  const rest = list.filter((item) => item.id !== value.id)
  const index = beforeId ? rest.findIndex((item) => item.id === beforeId) : -1

  rest.splice(index === -1 ? rest.length : index, 0, value)

  return { ...board, [key]: rest }
}

/**
 * Backend that lives in the memory of the page. Useful for prototypes, tests and offline boards,
 * and as a reference for what a real one has to do.
 */
export function createKanbanMemoryAdapter<TData = KanbanData>(
  options: KanbanMemoryAdapterOptions<TData> = {},
): KanbanMemoryAdapter<TData> {
  const { latency = 0, pageSize, onPersist } = options
  const listeners = new Set<(event: KanbanRemoteEvent<TData>) => void>()
  let board: KanbanBoardData<TData> = {
    cards: [...(options.cards ?? [])],
    columns: [...(options.columns ?? [])],
    swimlanes: [...(options.swimlanes ?? [])],
  }

  const wait = (signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const abort = () => {
        clearTimeout(timer)
        reject(new DOMException('The request was aborted', 'AbortError'))
      }

      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', abort)
        resolve()
      }, latency)

      if (signal?.aborted) {
        abort()
      } else {
        signal?.addEventListener('abort', abort, { once: true })
      }
    })

  /** Same matching as in the browser, so that `serverSide` makes no difference. */
  function query({ search, filters, sort }: KanbanLoadParams) {
    const cards = new Map(board.cards.map((card) => [card.id, card]))
    const columns = getColumnKeyMap(board.columns)
    const isDone = (card: KanbanCard<TData>) => !!columns.get(card.columnId)?.done
    const context: KanbanQueryContext<TData> = {
      users: new Map(options.users?.map((user) => [user.id, user])),
      labels: new Map(options.labelOptions?.map((label) => [label.id, label])),
      priorities: new Map(
        (options.priorities ?? DEFAULT_PRIORITIES).map((priority) => [priority.id, priority]),
      ),
      isDone,
      isBlocked: (card) =>
        !isDone(card) &&
        !!card.dependencies?.some(({ type, cardId }) => {
          const blocker = type === 'blocked-by' ? cards.get(cardId) : undefined

          return !!blocker && !isDone(blocker)
        }),
    }
    const isMatch = createSearchPredicate(search, context)
    const matching = board.cards.filter(
      (card) => (isMatch?.(card) ?? true) && matchesFilters(card, filters, context),
    )

    return { columns, cards: sort ? [...sortCards(matching, sort, context)] : matching }
  }

  function groupByColumn(params: KanbanLoadParams) {
    const { cards, columns } = query(params)
    const groups = new Map<string, KanbanCard<TData>[]>()

    cards.forEach((card) => {
      const id = columns.get(card.columnId)?.id ?? card.columnId
      const group = groups.get(id)

      if (group) {
        group.push(card)
      } else {
        groups.set(id, [card])
      }
    })

    return groups
  }

  return {
    getBoard: () => board,

    emit(event) {
      board = applyEvent(board, event)
      listeners.forEach((listener) => listener(event))
    },

    async load(params) {
      await wait(params.signal)

      if (pageSize === undefined) {
        return { ...board, cards: query(params).cards }
      }

      const groups = [...groupByColumn(params)]

      return {
        ...board,
        cards: groups.flatMap(([, cards]) => cards.slice(0, pageSize)),
        totals: Object.fromEntries(groups.map(([id, cards]) => [id, cards.length])),
      }
    },

    async loadMore(params) {
      await wait(params.signal)

      const cards = groupByColumn(params).get(params.columnId) ?? []

      return {
        cards: cards.slice(params.offset, params.offset + (pageSize ?? cards.length)),
        total: cards.length,
      }
    },

    async persist(changes, { signal }) {
      await wait(signal)
      await onPersist?.(changes)
      board = applyChangeSet(board, changes)
    },

    subscribe(listener) {
      listeners.add(listener)

      return () => {
        listeners.delete(listener)
      }
    },

    async uploadAttachment(file) {
      await wait()

      return {
        id: createKanbanId(),
        name: file.name,
        size: file.size,
        type: file.type,
        url: typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined,
        createdAt: new Date().toISOString(),
      }
    },
  }
}
