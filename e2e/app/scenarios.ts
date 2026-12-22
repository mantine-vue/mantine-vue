import { defineComponent, h, ref, type Component } from 'vue'
import {
  createKanbanMemoryAdapter,
  Kanban,
  type KanbanCard,
  type KanbanColumn,
  type KanbanProps,
} from '@mantine-vue/kanban'
import { CARDS, COLUMNS, createCards, LABELS, LANES, USERS } from './data'

const BASE: KanbanProps = {
  defaultColumns: COLUMNS,
  users: USERS,
  labelOptions: LABELS,
  currentUser: USERS[0],
}

const board = (props: KanbanProps) =>
  defineComponent({ setup: () => () => h(Kanban as Component, { ...BASE, ...props }) })

const withoutLanes = CARDS.map(({ swimlaneId: _swimlaneId, ...card }) => card)

const LARGE_COLUMNS: KanbanColumn[] = Array.from({ length: 10 }, (_, index) => ({
  id: `column-${index}`,
  title: `Column ${index}`,
}))

export const SCENARIOS: Record<string, Component> = {
  basic: board({ defaultCards: withoutLanes }),

  manage: board({
    defaultCards: withoutLanes,
    sections: { addColumn: true, addSwimlane: true },
    templates: [{ id: 'bug', label: 'Bug report', card: { type: 'bug', labelIds: ['bug'] } }],
  }),

  lanes: board({
    defaultCards: CARDS,
    defaultSwimlanes: LANES,
    sections: { addSwimlane: true },
  }),

  workflow: board({
    defaultCards: withoutLanes,
    transitions: [
      { from: 'todo', to: 'doing' },
      { from: 'doing', to: ['todo', 'review'] },
      { from: 'review', to: ['doing', 'done'] },
    ],
  }),

  readonly: board({ defaultCards: withoutLanes, readOnly: true }),

  nested: board({
    defaultCards: withoutLanes,
    defaultColumns: [
      { id: 'todo', title: 'To do' },
      { id: 'development', title: 'Development' },
      { id: 'doing', title: 'In progress', parentId: 'development' },
      { id: 'review', title: 'Review', parentId: 'development' },
      { id: 'done', title: 'Done', done: true },
    ],
  }),

  transfer: defineComponent({
    setup() {
      const left = ref<KanbanCard[]>(withoutLanes)
      const right = ref<KanbanCard[]>([])

      return () =>
        h('div', { style: 'display: grid; gap: 16px; height: 100%; grid-template-rows: 1fr 1fr' }, [
          h(Kanban as Component, {
            ...BASE,
            cards: left.value,
            'onUpdate:cards': (cards: KanbanCard[]) => {
              left.value = cards
            },
            dragGroup: 'work',
            'aria-label': 'Team board',
            sections: { toolbar: false },
          }),
          h(Kanban as Component, {
            ...BASE,
            defaultColumns: [
              { id: 'inbox', title: 'Inbox' },
              { id: 'archive', title: 'Archive' },
            ],
            cards: right.value,
            'onUpdate:cards': (cards: KanbanCard[]) => {
              right.value = cards
            },
            dragGroup: 'work',
            'aria-label': 'Personal board',
            sections: { toolbar: false },
          }),
        ])
    },
  }),

  remote: defineComponent({
    setup() {
      const params = new URLSearchParams(window.location.search)
      const adapter = createKanbanMemoryAdapter({
        cards: createCards(120, ['todo', 'doing']),
        columns: COLUMNS,
        users: USERS,
        labelOptions: LABELS,
        latency: 80,
        pageSize: 20,
        onPersist: () => {
          if (params.has('fail')) {
            throw new Error('Offline')
          }
        },
      })

      ;(window as any).adapter = adapter

      return () =>
        h(Kanban as Component, { ...BASE, defaultColumns: undefined, adapter, serverSide: true })
    },
  }),

  /** `toggleBoard()` mounts and unmounts a board. */
  toggle: defineComponent({
    setup() {
      const visible = ref(true)

      ;(window as any).toggleBoard = () => {
        visible.value = !visible.value
      }

      return () =>
        visible.value
          ? h(Kanban as Component, { ...BASE, defaultCards: createCards(500, ['todo', 'doing']) })
          : h('p', 'No board')
    },
  }),

  large: board({
    defaultColumns: LARGE_COLUMNS,
    defaultCards: createCards(
      Number(new URLSearchParams(window.location.search).get('count') ?? 10_000),
      LARGE_COLUMNS.map((column) => column.id),
    ),
  }),
}
