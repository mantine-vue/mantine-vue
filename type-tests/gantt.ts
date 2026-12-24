import {
  calculateSchedule,
  completeDataset,
  createGanttMemoryAdapter,
  createGanttRestAdapter,
  Gantt,
  useGantt,
} from '@mantine-vue/gantt'
import type {
  GanttAction,
  GanttAdapter,
  GanttColumn,
  GanttExposed,
  GanttOperation,
  GanttProps,
  GanttRule,
  GanttTask,
} from '@mantine-vue/gantt'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const assertType = <T extends true>(value: T) => value

interface Order {
  customer: string
  amount: number
}

export const tasks: GanttTask<Order>[] = [
  { id: '1', name: 'Assembly', duration: 3, data: { customer: 'Acme', amount: 1200 } },
]

export const wrongData: GanttTask<Order> = {
  id: '1',
  name: 'Assembly',
  // @ts-expect-error the amount is a number
  data: { customer: 'Acme', amount: '1200' },
}

// @ts-expect-error dates are strings, since a plan has no time zone
export const wrongDate: GanttTask = { id: '1', name: 'Assembly', start: new Date() }

// The type of the data is inferred from the tasks.
const gantt = useGantt({ defaultData: { tasks } })
const task = gantt.getTask('1')

assertType<Equal<typeof task, GanttTask<Order> | undefined>>(true)

export const amount: number | undefined = task?.data?.amount

void gantt.updateTask('1', { data: { customer: 'Acme', amount: 5 } })
// @ts-expect-error there is no such field
void gantt.updateTask('1', { titel: 'Typo' })
void gantt.addTask({ name: 'Paint' }, { of: '1', placement: 'after' })

export const operation: GanttOperation<Order> = {
  type: 'task:update',
  updates: [{ id: '1', changes: { progress: 50 } }],
}

export const adapter: GanttAdapter<Order> = createGanttMemoryAdapter<Order>({ data: { tasks } })
export const restAdapter: GanttAdapter<Order> = createGanttRestAdapter<Order>({ baseUrl: '/api' })

// Only `load` is required.
export const minimalAdapter: GanttAdapter = { load: async () => ({ tasks: [] }) }

export const rule: GanttRule<Order> = {
  id: 'budget',
  on: ['task:update'],
  validate: ({ after }) =>
    after.tasks.every(({ data }) => (data?.amount ?? 0) < 5000) || 'Ask your manager first',
}

export const column: GanttColumn<Order> = {
  id: 'amount',
  type: 'currency',
  getValue: (item, { getScheduled }) => (item.data?.amount ?? 0) * getScheduled(item.id).progress,
}

export const action: GanttAction<Order> = {
  id: 'share',
  label: 'Share',
  run: ({ tasks: selected }) => {
    selected.forEach((item) => item.data?.customer.toUpperCase())
  },
}

export const props: GanttProps<Order> = {
  tasks,
  adapter,
  rules: [rule],
  columns: ['name', column],
  layout: 'auto',
}

export const wrongProps: GanttProps = {
  // @ts-expect-error not one of the options
  layout: 'sometimes',
}

export const end: number | null = calculateSchedule(completeDataset({ tasks })).end

export const exposed = (instance: GanttExposed<Order>) => instance.controller.getTask('1')?.data

export const parts = [Gantt, Gantt.Toolbar, Gantt.Chart, Gantt.Search, Gantt.PlanMenu]
