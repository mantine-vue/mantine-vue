import type {
  KanbanCard,
  KanbanColumn,
  KanbanLabel,
  KanbanSwimlane,
  KanbanUser,
} from '@mantine-vue/kanban'

export const USERS: KanbanUser[] = [
  { id: 'ann', name: 'Ann Lee', roles: ['manager'] },
  { id: 'bob', name: 'Bob Stone', roles: ['member'] },
  { id: 'cy', name: 'Cy Young', roles: ['member'] },
]

export const LABELS: KanbanLabel[] = [
  { id: 'design', name: 'Design', color: 'grape' },
  { id: 'backend', name: 'Backend', color: 'teal' },
  { id: 'bug', name: 'Bug', color: 'red' },
]

export const COLUMNS: KanbanColumn[] = [
  { id: 'todo', title: 'To do', color: 'gray' },
  { id: 'doing', title: 'In progress', color: 'blue', limit: { max: 3 } },
  { id: 'review', title: 'Review', color: 'yellow' },
  { id: 'done', title: 'Done', color: 'green', done: true },
]

export const LANES: KanbanSwimlane[] = [
  { id: 'web', title: 'Web', color: 'blue' },
  { id: 'app', title: 'App', color: 'grape' },
]

export const CARDS: KanbanCard[] = [
  {
    id: 'a',
    columnId: 'todo',
    swimlaneId: 'web',
    title: 'Redesign the pricing page',
    description: 'Compare the plans side by side and answer the most frequent questions.',
    priority: 'high',
    labelIds: ['design'],
    assigneeIds: ['ann', 'bob'],
    dueDate: '2030-04-12',
    checklist: [
      { id: '1', text: 'Collect feedback', done: true },
      { id: '2', text: 'Sketch', done: false },
    ],
    comments: [
      { id: 'c1', authorId: 'bob', body: 'Looks good', createdAt: '2026-01-05T10:00:00Z' },
    ],
  },
  {
    id: 'b',
    columnId: 'todo',
    swimlaneId: 'app',
    title: 'Offline mode',
    priority: 'medium',
    labelIds: ['backend'],
    progress: 20,
  },
  {
    id: 'c',
    columnId: 'todo',
    swimlaneId: 'web',
    title: 'Fix login redirect',
    type: 'bug',
    priority: 'urgent',
    labelIds: ['bug', 'backend'],
    assigneeIds: ['cy'],
    dueDate: '2024-01-10',
  },
  {
    id: 'd',
    columnId: 'doing',
    swimlaneId: 'web',
    title: 'Migrate the database',
    color: 'orange',
    assigneeIds: ['bob'],
    dependencies: [{ cardId: 'c', type: 'blocked-by' }],
  },
  { id: 'e', columnId: 'doing', swimlaneId: 'app', title: 'Push notifications', votes: ['bob'] },
  { id: 'f', columnId: 'review', swimlaneId: 'app', title: 'Onboarding tour' },
  { id: 'g', columnId: 'done', swimlaneId: 'web', title: 'Set up CI', locked: true },
]

export function createCards(count: number, columnIds: string[]): KanbanCard[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `card-${index}`,
    columnId: columnIds[index % columnIds.length],
    title: `Card ${index}${index % 7 === 0 ? ' with a title that needs a second line to fit' : ''}`,
    description: index % 3 === 0 ? 'A description of the work that has to be done.' : undefined,
    priority: ['urgent', 'high', 'medium', 'low'][index % 4],
    labelIds: index % 2 === 0 ? [LABELS[index % LABELS.length].id] : undefined,
    assigneeIds: [USERS[index % USERS.length].id],
  }))
}
