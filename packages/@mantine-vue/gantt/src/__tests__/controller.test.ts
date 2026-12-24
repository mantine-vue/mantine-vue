import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGanttMemoryAdapter } from '../adapters/create-memory-adapter'
import { createGanttRestAdapter, GanttRequestError } from '../adapters/create-rest-adapter'
import { getCellText, getInputOperation, getInputValue, parseInputText } from '../columns'
import { useGantt, type UseGanttOptions } from '../composables/use-gantt'
import { formatDate } from '../core/date'
import { createGanttRolePermissions } from '../core/permissions'
import type { GanttTask } from '../types'
import { createPlan, createTask, link } from './fixtures'

const scopes: ReturnType<typeof effectScope>[] = []

function setup(options: UseGanttOptions<any> = {}) {
  const scope = effectScope()
  const gantt = scope.run(() => useGantt<any>({ defaultData: createPlan(), ...options }))!

  scopes.push(scope)

  return {
    gantt,
    start: (id: string) => formatDate(gantt.getScheduled(id)!.start).slice(5, 10),
    names: () => gantt.rows.value.map((row) => (row.type === 'task' ? row.task.name : row.label)),
  }
}

const flush = async () => {
  for (let index = 0; index < 5; index += 1) {
    await new Promise((resolve) => setTimeout(resolve))
  }
}

afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop())
  vi.useRealTimers()
  localStorage.clear()
})

describe('state', () => {
  it('moves successors, and takes everything back with undo', async () => {
    const { gantt, start } = setup()
    const before = gantt.data.value

    await gantt.updateTask('drawings', { duration: 5 })
    expect(start('foundation')).toBe('04-10')
    expect(gantt.getTask('foundation')!.start).toBe('2030-04-10T09:00')

    await gantt.undo()
    expect(start('foundation')).toBe('04-08')
    expect(gantt.data.value.tasks.find(({ id }) => id === 'drawings')!.duration).toBe(3)
    expect(gantt.canUndo.value).toBe(false)

    await gantt.redo()
    expect(start('foundation')).toBe('04-10')
    expect(gantt.data.value.dependencies).toBe(before.dependencies)
  })

  it('keeps writable refs in sync and leaves controlled values alone', async () => {
    const tasks = ref<GanttTask[]>([createTask('a')])
    const { gantt } = setup({ tasks, defaultData: undefined })

    await gantt.updateTask('a', { name: 'Changed' })
    expect(tasks.value[0].name).toBe('Changed')

    tasks.value = [createTask('b')]
    expect(gantt.data.value.tasks.map(({ id }) => id)).toEqual(['b'])

    const fixed = [createTask('a')]
    const onUpdate = vi.fn()
    const { gantt: controlled } = setup({ tasks: () => fixed, onUpdate, defaultData: undefined })

    await controlled.updateTask('a', { name: 'Changed' })
    await nextTick()
    expect(onUpdate).toHaveBeenCalledWith('tasks', [expect.objectContaining({ name: 'Changed' })])
    expect(controlled.getTask('a')!.name).toBe('Task a')
  })

  it('emits changes and records who did what', async () => {
    const { gantt } = setup({ currentUser: { id: 'u', name: 'Ann' } })
    const onChange = vi.fn()

    gantt.on('change', onChange)
    await gantt.updateTask('walls', { duration: 6 })
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'user', scenarioId: null }),
    )
    expect(gantt.activity.value.map(({ entityName }) => entityName)).toEqual(
      expect.arrayContaining(['Handover', 'Walls']),
    )
    expect(gantt.activity.value[0]).toMatchObject({
      user: { id: 'u' },
      action: 'update',
      type: 'task:update',
    })
  })
})

describe('structure', () => {
  it('adds, indents, outdents, shifts and duplicates', async () => {
    const { gantt, names } = setup()

    await gantt.addTask({ id: 'roof', name: 'Roof' }, { of: 'walls', placement: 'after' })
    expect(names()).toEqual([
      'Design',
      'Survey',
      'Drawings',
      'Build',
      'Foundation',
      'Walls',
      'Roof',
      'Garden',
      'Handover',
    ])

    await gantt.indent('roof')
    expect(gantt.state.value.tree.parents.get('roof')).toBe('walls')
    // The walls already wait for the foundation.
    expect((await gantt.indent('walls'))?.rejection?.code).toBe('dependency-cycle')
    await gantt.outdent('roof')
    expect(names().slice(4, 7)).toEqual(['Foundation', 'Walls', 'Roof'])
    await gantt.shift('roof', 'up')
    expect(names().slice(4, 7)).toEqual(['Foundation', 'Roof', 'Walls'])
    expect(await gantt.shift('design', 'up')).toBeNull()

    await gantt.duplicateTasks('build')
    expect(names().slice(8, 13)).toEqual(['Build', 'Foundation', 'Roof', 'Walls', 'Garden'])
    expect(gantt.data.value.dependencies).toHaveLength(7)
    await gantt.undo()
    expect(names()).toHaveLength(9)
  })

  it('copies, cuts and pastes', async () => {
    const { gantt, names } = setup()

    gantt.copyTasks(['build', 'walls'])
    await gantt.pasteTasks('design')
    await gantt.pasteTasks()
    expect(names()).toHaveLength(16)
    expect(names()[3]).toBe('Build')
    expect(gantt.data.value.assignments).toHaveLength(11)
    expect(new Set(gantt.data.value.tasks.map(({ id }) => id)).size).toBe(16)

    gantt.cutTasks('handover')
    await gantt.pasteTasks('survey')
    expect(names().slice(0, 3)).toEqual(['Design', 'Survey', 'Handover'])
    gantt.cutTasks('build')
    expect(await gantt.pasteTasks('walls')).toBeNull()
  })

  it('links and unlinks', async () => {
    const { gantt } = setup()

    await gantt.linkTasks(['garden', 'walls'])
    expect(gantt.data.value.dependencies).toHaveLength(7)
    await gantt.unlinkTasks(['garden', 'walls'])
    expect(gantt.data.value.dependencies).toHaveLength(6)
    await gantt.unlinkTasks(['walls'])
    expect(gantt.data.value.dependencies).toHaveLength(4)
    expect((await gantt.addDependency({ from: 'garden', to: 'survey' })).rejection?.code).toBe(
      'dependency-cycle',
    )
  })
})

describe('checks', () => {
  it('respects read-only plans, tasks, permissions and roles', async () => {
    expect((await setup({ readOnly: true }).gantt.deleteTasks('walls')).rejection?.code).toBe(
      'read-only',
    )

    const { gantt } = setup({ permissions: { 'task:delete': false } })

    await gantt.updateTask('walls', { readOnly: true })
    expect((await gantt.updateTask('walls', { duration: 1 })).rejection).toEqual({
      code: 'read-only',
      taskId: 'walls',
    })
    expect(gantt.can('task:delete')).toBe(false)
    expect((await gantt.deleteTasks('garden')).rejection?.code).toBe('permission-denied')

    const permissions = shallowRef(
      createGanttRolePermissions({
        planner: '*',
        worker: [{ action: 'task:update', when: ({ task }) => task?.id === 'walls' }],
      }),
    )
    const user = ref({ id: '1', name: 'Bob', roles: ['worker'] })
    const { gantt: byRole } = setup({ permissions, currentUser: user })

    expect(byRole.can('task:update', 'walls')).toBe(true)
    expect(byRole.can('task:update', 'garden')).toBe(false)
    expect(
      byRole.check({
        type: 'task:update',
        updates: [{ id: 'walls', changes: { progress: 5, duration: 2 } }],
      })?.code,
    ).toBe('permission-denied')
    user.value = { ...user.value, roles: ['planner'] }
    expect(byRole.can('task:delete', 'garden')).toBe(true)
  })

  it('asks rules and interceptors', async () => {
    const onReject = vi.fn()
    const { gantt } = setup({
      rules: [
        {
          id: 'budget',
          on: ['task:update'],
          validate: ({ schedule }) =>
            schedule.end! > Date.parse('2030-05-01') ? 'Too late' : null,
        },
      ],
    })

    gantt.on('reject', onReject)
    expect((await gantt.updateTask('walls', { duration: 30 })).rejection).toEqual({
      code: 'rule',
      ruleId: 'budget',
      message: 'Too late',
    })
    expect(onReject).toHaveBeenCalledOnce()

    const stop = gantt.intercept(
      async (operation) => operation.type !== 'task:delete',
      'task:delete',
    )

    expect((await gantt.deleteTasks('walls')).rejection?.code).toBe('cancelled')
    stop()

    const replace = gantt.intercept(() => ({
      type: 'task:update',
      updates: [{ id: 'walls', changes: { name: 'Replaced' } }],
    }))

    await gantt.deleteTasks('garden')
    replace()
    expect(gantt.getTask('garden')).toBeDefined()
    expect(gantt.getTask('walls')!.name).toBe('Replaced')
  })

  it('previews without changing anything', () => {
    const { gantt, start } = setup()
    const next = gantt.preview({
      type: 'task:update',
      updates: [{ id: 'drawings', changes: { duration: 5 } }],
    })!

    expect(formatDate(next.schedule.tasks.get('foundation')!.start)).toBe('2030-04-10T09:00')
    expect(start('foundation')).toBe('04-08')
  })
})

describe('view', () => {
  it('searches, filters, sorts and groups', () => {
    const { gantt, names } = setup()

    gantt.view.search = 'ann'
    expect(names()).toEqual(['Design', 'Survey', 'Drawings'])
    gantt.view.search = ''
    gantt.view.filters = [
      { id: '1', field: 'duration', operator: 'gte', value: 4 },
      { id: '2', field: 'start', operator: 'gte' },
    ]
    expect(gantt.activeFilterCount.value).toBe(1)
    expect(names()).toEqual(['Design', 'Build', 'Foundation', 'Walls'])
    gantt.view.filters = [{ id: '1', field: 'end', operator: 'equals', value: '2030-04-02' }]
    expect(names()).toEqual(['Design', 'Survey'])
    gantt.view.filters = []

    gantt.toggleSort('name')
    expect(names()).toEqual([
      'Build',
      'Foundation',
      'Garden',
      'Walls',
      'Design',
      'Drawings',
      'Survey',
      'Handover',
    ])
    gantt.toggleSort('name')
    gantt.toggleSort('name')
    expect(gantt.view.sort).toEqual([])

    gantt.view.groupBy = 'resources'
    expect(names()).toEqual([
      'Ann',
      'Survey',
      'Drawings',
      'Bob',
      'Foundation',
      'Walls',
      'Concrete',
      'Foundation',
      'No value',
      'Garden',
      'Handover',
    ])
    gantt.collapseAll()
    expect(names()).toEqual(['Ann', 'Bob', 'Concrete', 'No value'])
  })

  it('arranges columns', () => {
    const { gantt } = setup({
      columns: [
        'wbs',
        'name',
        { id: 'customer', field: 'data.customer', header: 'Customer' },
        { id: 'cost', visible: false },
      ],
    })
    const ids = () => gantt.visibleColumns.value.map(({ id }) => id)

    expect(ids()).toEqual(['wbs', 'name', 'customer'])
    gantt.toggleColumn('cost')
    gantt.toggleColumn('wbs')
    gantt.pinColumn('customer')
    gantt.moveColumn('cost', 'name')
    expect(ids()).toEqual(['customer', 'cost', 'name'])
    gantt.resetColumns()
    expect(ids()).toEqual(['wbs', 'name', 'customer'])
  })

  it('keeps the presentation between visits', async () => {
    const { gantt } = setup({ persistKey: 'plan' })

    gantt.view.dayWidth = 77
    gantt.setView({ features: { slack: true } as any })
    await nextTick()

    const { gantt: next } = setup({ persistKey: 'plan' })

    expect(next.view.dayWidth).toBe(77)
    expect(next.view.features).toMatchObject({ slack: true, dependencies: true })
  })

  it('selects ranges and forgets deleted tasks', async () => {
    const { gantt } = setup()

    gantt.select('foundation')
    gantt.select('garden', 'range')
    expect([...gantt.selectedIds.value]).toEqual(['foundation', 'walls', 'garden'])
    gantt.select('walls', 'toggle')
    await gantt.deleteTasks('garden')
    await nextTick()
    expect([...gantt.selectedIds.value]).toEqual(['foundation'])
  })
})

describe('cells', () => {
  const edit = (gantt: any, id: string, column: string, value: any) =>
    getInputOperation(
      gantt.getColumn(column)!,
      value,
      gantt.getTask(id)!,
      gantt.columnContext.value,
    )

  it('shows and edits the built-in columns', async () => {
    const { gantt } = setup({ currency: 'EUR' })
    const text = (id: string, column: string) =>
      getCellText(gantt.getColumn(column)!, gantt.getTask(id)!, gantt.columnContext.value)

    expect(
      [
        'wbs',
        'name',
        'start',
        'end',
        'duration',
        'progress',
        'predecessors',
        'resources',
        'cost',
      ].map((id) => text('drawings', id)),
    ).toEqual([
      '1.2',
      'Drawings',
      'Apr 3, 2030',
      'Apr 5, 2030',
      '3d',
      '50%',
      '1.1',
      'Ann [50%]',
      '€600',
    ])
    expect(text('build', 'cost')).toBe('€4,080')
    expect(
      getInputValue(gantt.getColumn('end')!, gantt.getTask('walls')!, gantt.columnContext.value),
    ).toBe('2030-04-18')
    expect(edit(gantt, 'walls', 'end', '2030-04-18')).toBeNull()
    expect(edit(gantt, 'walls', 'end', '2030-01-01')).toBeUndefined()
    expect(edit(gantt, 'walls', 'duration', 'x')).toBeUndefined()

    await gantt.execute(edit(gantt, 'walls', 'end', '2030-04-19')!)
    expect(text('walls', 'duration')).toBe('6d')
    await gantt.execute(edit(gantt, 'walls', 'duration', '4h')!)
    expect(text('walls', 'duration')).toBe('4h')
    await gantt.execute(edit(gantt, 'garden', 'predecessors', '2.1SS+1d, 1.1')!)
    expect(text('garden', 'predecessors')).toBe('2.1SS+1d, 1.1')
    expect(edit(gantt, 'garden', 'predecessors', '9.9')).toBeUndefined()
    await gantt.execute(edit(gantt, 'garden', 'resources', ['bob', 'ann'])!)
    expect(text('garden', 'resources')).toBe('Bob, Ann')
    await gantt.execute(edit(gantt, 'walls', 'constraint', 'snet')!)
    await gantt.execute(edit(gantt, 'walls', 'constraintDate', '2030-04-22')!)
    expect(text('walls', 'start')).toBe('Apr 22, 2030')
  })

  it('preserves the time of an end column and validates the exact boundary', () => {
    const { gantt } = setup({
      columns: [{ id: 'end', withTime: true }],
      dateFormat: { dateStyle: 'medium' },
    })
    const column = gantt.getColumn('end')!
    const task = gantt.getTask('survey')!
    const context = gantt.columnContext.value

    expect(getInputValue(column, task, context)).toBe('2030-04-02T17:00')
    expect(getCellText(column, task, context)).toContain('17:00')
    expect(edit(gantt, 'survey', 'end', '2030-04-01T08:59')).toBeUndefined()
    expect(parseInputText(column, '4/5', context, task)).toBe('2030-04-05T17:00')
  })

  it('reads pasted text', () => {
    const { gantt } = setup()
    const parse = (column: string, text: string) =>
      parseInputText(gantt.getColumn(column)!, text, gantt.columnContext.value)

    expect(parse('resources', 'Ann [50%]; bob')).toEqual(['ann', 'bob'])
    expect(parse('resources', 'Nobody')).toBeUndefined()
    expect(parse('progress', '40 %')).toBe(40)
    expect(parse('start', '2030-04-02 10:00')).toBe('2030-04-02')
    expect(parse('inactive', 'Yes')).toBe(true)
  })

  it('combines custom fields', async () => {
    const plan = createPlan()
    const { gantt } = setup({
      defaultData: {
        ...plan,
        tasks: plan.tasks.map((task) => ({
          ...task,
          data: { area: task.id === 'walls' ? 30 : task.id === 'garden' ? 12 : undefined },
        })),
      },
      columns: ['name', { id: 'area', field: 'data.area', type: 'number', aggregate: 'sum' }],
    })
    const column = gantt.getColumn('area')!

    expect(getCellText(column, gantt.getTask('build')!, gantt.columnContext.value)).toBe('42')
    await gantt.execute(edit(gantt, 'walls', 'area', 50)!)
    expect(gantt.getTask('walls')!.data).toEqual({ area: 50 })
    expect(getCellText(column, gantt.getTask('build')!, gantt.columnContext.value)).toBe('62')
  })
})

describe('scenarios and baselines', () => {
  it('tries things out without touching the plan', async () => {
    const onUpdate = vi.fn()
    const { gantt, start } = setup({ onUpdate })
    const scenario = gantt.createScenario()

    await gantt.updateTask('drawings', { duration: 8 })
    expect(start('foundation')).toBe('04-15')
    expect(onUpdate).not.toHaveBeenCalled()
    expect(gantt.columnContext.value.baseline?.tasks.foundation.start).toBe('2030-04-08T09:00')
    expect(gantt.getMetrics(scenario.id).end! - gantt.getMetrics().end!).toBe(7 * 86_400_000)

    gantt.openScenario(null)
    expect(start('foundation')).toBe('04-08')
    expect(gantt.canUndo.value).toBe(false)
    gantt.openScenario(scenario.id)
    expect(gantt.canUndo.value).toBe(true)

    await gantt.applyScenario(scenario.id)
    expect(gantt.scenarios.value).toEqual([])
    expect(start('foundation')).toBe('04-15')
    expect(onUpdate).toHaveBeenCalledWith('tasks', expect.anything())
    await gantt.undo()
    expect(start('foundation')).toBe('04-08')
  })

  it('saves baselines and compares with them', async () => {
    const { gantt } = setup()

    await gantt.saveBaseline()
    await gantt.updateTask('drawings', { duration: 4 })
    expect(
      getCellText(
        gantt.getColumn('endVariance')!,
        gantt.getTask('walls')!,
        gantt.columnContext.value,
      ),
    ).toBe('1d')
    await gantt.deleteBaseline(gantt.view.baselineId!)
    expect(gantt.columnContext.value.baseline).toBeUndefined()
  })

  it('levels resources and solves conflicts', async () => {
    const { gantt } = setup({
      defaultData: {
        tasks: [
          createTask('a'),
          createTask('b', { deadline: '2030-04-01' }),
          createTask('c', { scheduling: 'manual' }),
        ],
        dependencies: [link('a', 'c')],
        resources: [{ id: 'r', name: 'R' }],
        assignments: [
          { id: '1', taskId: 'a', resourceId: 'r' },
          { id: '2', taskId: 'b', resourceId: 'r' },
        ],
      },
    })

    expect(gantt.conflicts.value.map(({ type }) => type).sort()).toEqual([
      'dependency',
      'overallocation',
      'overallocation',
    ])
    expect((await gantt.levelResources()).count).toBe(1)
    expect(gantt.conflicts.value.map(({ type }) => type)).toEqual(['dependency', 'deadline'])

    const [conflict] = gantt.getTaskConflicts('c')

    await gantt.resolveConflict(conflict, gantt.getResolutions(conflict)[0])
    expect(formatDate(gantt.getScheduled('c')!.start)).toBe('2030-04-01T17:00')
    await gantt.clearLeveling()
    expect(gantt.getTask('b')!.levelingDelay).toBeUndefined()
  })
})

describe('backend', () => {
  it('loads, saves changes and takes back what could not be saved', async () => {
    let shouldFail = false
    const adapter = createGanttMemoryAdapter({
      data: createPlan(),
      onPersist: () => {
        if (shouldFail) {
          throw new Error('Offline')
        }
      },
    })
    const { gantt } = setup({ adapter, defaultData: undefined })

    expect(gantt.status.value).toBe('loading')
    await flush()
    expect(gantt.status.value).toBe('ready')

    await gantt.updateTask('drawings', { duration: 5 })
    expect(adapter.getData().tasks).toEqual(gantt.data.value.tasks)

    shouldFail = true
    const onError = vi.fn()
    gantt.on('error', onError)

    const failing = gantt.updateTask('drawings', { duration: 9, name: 'A' })
    const later = gantt.updateTask('drawings', { name: 'B' })

    expect(gantt.pendingCount.value).toBe(2)
    expect((await failing).ok).toBe(false)
    expect(gantt.getTask('drawings')).toMatchObject({ duration: 5, name: 'B' })
    await later
    expect(gantt.getTask('drawings')!.name).toBe(
      adapter.getData().tasks.find(({ id }) => id === 'drawings')!.name,
    )
    expect(onError).toHaveBeenCalledTimes(2)
    expect(gantt.getTask('drawings')!.duration).toBe(5)
    await flush()
    expect(gantt.pendingCount.value).toBe(0)
  })

  it('skips a failed optimistic value when undoing the next edit', async () => {
    const adapter = createGanttMemoryAdapter({
      data: createPlan(),
      onPersist: vi.fn().mockRejectedValueOnce(new Error('Offline')),
    })
    const { gantt } = setup({ adapter, autoLoad: false })

    await Promise.all([
      gantt.updateTask('walls', { name: 'Rejected' }),
      gantt.updateTask('walls', { name: 'Saved' }),
    ])
    expect(gantt.getTask('walls')!.name).toBe('Saved')
    await gantt.undo()
    expect(gantt.getTask('walls')!.name).toBe('Walls')
  })

  it('waits for the backend when asked to', async () => {
    const adapter = createGanttMemoryAdapter({ data: createPlan() })
    const { gantt } = setup({ adapter, optimistic: false, defaultData: undefined })

    await flush()

    const saving = gantt.updateTask('walls', { name: 'New' })

    expect(gantt.getTask('walls')!.name).toBe('Walls')
    await saving
    expect(gantt.getTask('walls')!.name).toBe('New')
  })

  it('loads children when a task is expanded', async () => {
    const adapter = createGanttMemoryAdapter({ data: createPlan(), lazy: true })
    const { gantt, names } = setup({ adapter, defaultData: undefined })

    await flush()
    expect(names()).toEqual(['Design', 'Build', 'Handover'])
    expect(gantt.getScheduled('build')).toMatchObject({ scheduled: true, isSummary: true })
    gantt.toggleTask('build')
    expect(gantt.loadingIds.value.has('build')).toBe(true)
    await flush()
    expect(names()).toEqual(['Design', 'Build', 'Foundation', 'Walls', 'Garden', 'Handover'])
    expect(gantt.data.value.assignments).toHaveLength(3)
    expect(gantt.canUndo.value).toBe(false)
  })

  it('discards late children after the plan has been reloaded', async () => {
    const tasks = [{ id: 'root', name: 'Root', hasChildren: true }]
    let finish!: (value: { tasks: GanttTask[] }) => void
    const loadChildren = () =>
      new Promise<{ tasks: GanttTask[] }>((resolve) => {
        finish = resolve
      })
    const { gantt } = setup({
      adapter: { load: async () => ({ tasks }), loadChildren },
      defaultData: { tasks },
      autoLoad: false,
    })

    gantt.toggleTask('root')
    await gantt.load()
    finish({ tasks: [createTask('stale')] })
    await flush()

    expect(gantt.loadingIds.value.size).toBe(0)
    expect(gantt.getTask('stale')).toBeUndefined()
  })

  it('applies changes of others after its own ones are saved', async () => {
    const adapter = createGanttMemoryAdapter({ data: createPlan(), latency: 5 })
    const { gantt } = setup({ adapter, defaultData: undefined })

    await vi.waitFor(() => expect(gantt.status.value).toBe('ready'))

    const saving = gantt.updateTask('walls', { name: 'Mine' })

    adapter.emit({
      type: 'changes',
      changes: {
        tasks: {
          created: [],
          updated: [{ id: 'garden', changes: { duration: 3 } }],
          deleted: ['handover'],
          moved: [],
        },
      },
    })
    adapter.emit({
      type: 'presence',
      presence: [{ user: { id: 'x', name: 'X' }, taskId: 'walls' }],
    })
    expect(gantt.getTask('garden')!.duration).toBe(1)
    expect(gantt.presence.value).toHaveLength(1)
    await saving
    await flush()
    expect(gantt.getTask('garden')!.duration).toBe(3)
    expect(gantt.getTask('handover')).toBeUndefined()
    expect(gantt.getTask('walls')!.name).toBe('Mine')
  })

  it('reloads after pending saves and keeps local queries out of the request', async () => {
    const adapter = createGanttMemoryAdapter({ data: createPlan() })
    const load = vi.spyOn(adapter, 'load')
    const { gantt } = setup({ adapter, autoLoad: false })

    gantt.view.search = 'walls'
    await Promise.all([gantt.updateTask('walls', { name: 'New' }), gantt.load()])

    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({ search: '', filters: [], sort: [] }),
    )
    expect(gantt.getTask('walls')!.name).toBe('New')
  })

  it('leaves queries to the server', async () => {
    const load = vi.fn(async () => createPlan())
    const { gantt, names } = setup({ adapter: { load }, serverSide: true, defaultData: undefined })

    await flush()
    vi.useFakeTimers()
    gantt.view.search = 'walls'
    await nextTick()
    await vi.advanceTimersByTimeAsync(300)
    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'walls' }))
    expect(names()).toHaveLength(8)
  })

  it('talks to a REST API', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response('{"tasks":[]}'))
    const adapter = createGanttRestAdapter({
      baseUrl: '/plan',
      fetch: fetch as any,
      headers: { 'X-Test': '1' },
      presence: true,
    })

    await adapter.load({
      search: ' a ',
      filters: [],
      sort: [{ field: 'name', direction: 'asc' }],
      signal: new AbortController().signal,
    })
    expect(fetch.mock.calls[0][0]).toBe(
      '/plan?search=a&sort=%5B%7B%22field%22%3A%22name%22%2C%22direction%22%3A%22asc%22%7D%5D',
    )
    await adapter.loadChildren!('a/b', { signal: new AbortController().signal })
    expect(fetch.mock.calls[1][0]).toBe('/plan/tasks/a%2Fb/children')
    await adapter.persist!({}, { operation: 'task:update', source: 'user' })
    expect(JSON.parse(fetch.mock.calls[2][1]!.body as string)).toEqual({
      operation: 'task:update',
      source: 'user',
      changes: {},
    })

    fetch.mockResolvedValueOnce(new Response('{"message":"No"}', { status: 409 }))
    await expect(
      adapter.persist!({}, { operation: 'task:update', source: 'user' }),
    ).rejects.toBeInstanceOf(GanttRequestError)
  })
})
