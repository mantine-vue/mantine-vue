import {
  Kanban,
  createKanbanMemoryAdapter,
  createKanbanRestAdapter,
  useKanban,
} from '@mantine-vue/kanban'
import type {
  KanbanAction,
  KanbanAdapter,
  KanbanAggregation,
  KanbanCard,
  KanbanExposed,
  KanbanProps,
  KanbanRule,
  KanbanTransition,
} from '@mantine-vue/kanban'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const assertType = <T extends true>(value: T) => value

interface Deal {
  amount: number
  company: string
}

export const cards: KanbanCard<Deal>[] = [
  { id: '1', columnId: 'lead', title: 'Website', data: { amount: 1200, company: 'Acme' } },
]

export const wrongData: KanbanCard<Deal> = {
  id: '1',
  columnId: 'lead',
  title: 'Website',
  // @ts-expect-error the amount is a number
  data: { amount: '1200', company: 'Acme' },
}

// @ts-expect-error a card needs a column
export const withoutColumn: KanbanCard = { id: '1', title: 'Website' }

// The type of the data is inferred from the cards.
const board = useKanban({ defaultCards: cards, defaultColumns: [{ id: 'lead', title: 'Lead' }] })
const card = board.getCard('1')

assertType<Equal<typeof card, KanbanCard<Deal> | undefined>>(true)

export const amount: number | undefined = card?.data?.amount

void board.updateCard('1', { data: { amount: 5, company: 'Acme' } })
// @ts-expect-error there is no such field
void board.updateCard('1', { titel: 'Typo' })
void board.moveCards(['1'], { columnId: 'lead', beforeId: null })

export const adapter: KanbanAdapter<Deal> = createKanbanMemoryAdapter<Deal>({ cards })
export const restAdapter: KanbanAdapter<Deal> = createKanbanRestAdapter<Deal>({ baseUrl: '/api' })

// Only `load` is required.
export const minimalAdapter: KanbanAdapter = { load: async () => ({ cards: [] }) }

export const rule: KanbanRule<Deal> = {
  id: 'budget',
  on: ['card:move'],
  validate: ({ operation, getCard }) =>
    operation.type === 'card:move' &&
    operation.cardIds.some((id) => (getCard(id)?.data?.amount ?? 0) > 1000)
      ? 'Ask your manager first'
      : true,
}

export const transition: KanbanTransition<Deal> = { from: 'lead', to: ['won', 'lost'] }

export const aggregation: KanbanAggregation<Deal> = {
  id: 'total',
  label: 'Total',
  type: 'sum',
  field: (item) => item.data?.amount,
}

export const action: KanbanAction<Deal> = {
  id: 'share',
  label: 'Share',
  run: ({ cards: selected }) => {
    selected.forEach((item) => item.data?.company.toUpperCase())
  },
}

export const props: KanbanProps<Deal> = {
  cards,
  adapter,
  rules: [rule],
  transitions: [transition],
  aggregations: [aggregation],
  virtualize: 'auto',
}

export const wrongProps: KanbanProps = {
  // @ts-expect-error not one of the options
  virtualize: 'sometimes',
}

export const exposed = (instance: KanbanExposed<Deal>) => instance.controller.getCard('1')?.data

export const parts = [Kanban, Kanban.Toolbar, Kanban.Board, Kanban.Search, Kanban.ActivityFeed]
