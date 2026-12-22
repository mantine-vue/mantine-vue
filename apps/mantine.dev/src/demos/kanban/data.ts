import type { KanbanCard, KanbanColumn, KanbanLabel, KanbanUser } from '@mantine-vue/kanban'

export const users: KanbanUser[] = [
  { id: 'ann', name: 'Ann Lee', color: 'blue', roles: ['manager'] },
  { id: 'bob', name: 'Bob Stone', color: 'teal', roles: ['member'] },
  { id: 'cleo', name: 'Cleo Park', color: 'grape', roles: ['viewer'] },
]

export const labels: KanbanLabel[] = [
  { id: 'design', name: 'Design', color: 'grape' },
  { id: 'backend', name: 'Backend', color: 'teal' },
  { id: 'docs', name: 'Docs', color: 'blue' },
  { id: 'bug', name: 'Bug', color: 'red' },
]

export const columns: KanbanColumn[] = [
  { id: 'todo', title: 'To do', color: 'gray' },
  { id: 'doing', title: 'In progress', color: 'blue' },
  { id: 'review', title: 'Review', color: 'yellow' },
  { id: 'done', title: 'Done', color: 'green', done: true },
]

export const cards: KanbanCard[] = [
  {
    id: 'pricing',
    columnId: 'todo',
    title: 'Redesign the pricing page',
    description: 'Compare the plans side by side.',
    priority: 'high',
    labelIds: ['design'],
    assigneeIds: ['ann', 'cleo'],
    dueDate: '2030-04-12',
    checklist: [
      { id: '1', text: 'Collect feedback', done: true },
      { id: '2', text: 'Sketch two variants', done: false },
    ],
  },
  {
    id: 'offline',
    columnId: 'todo',
    title: 'Offline mode',
    priority: 'medium',
    labelIds: ['backend'],
    assigneeIds: ['bob'],
  },
  { id: 'guide', columnId: 'todo', title: 'Write the migration guide', labelIds: ['docs'] },
  {
    id: 'login',
    columnId: 'doing',
    title: 'Fix the login redirect',
    type: 'bug',
    priority: 'urgent',
    labelIds: ['bug'],
    assigneeIds: ['bob'],
    progress: 40,
  },
  {
    id: 'search',
    columnId: 'review',
    title: 'Faster search',
    priority: 'low',
    labelIds: ['backend'],
    assigneeIds: ['ann'],
    dependencies: [{ cardId: 'login', type: 'blocked-by' }],
  },
  { id: 'ci', columnId: 'done', title: 'Set up continuous integration', assigneeIds: ['bob'] },
]
