import { describe, expect, it } from 'vitest'
import { HOUR } from '../core/date'
import { formatDependency, parseDependencies } from '../core/dependencies'
import { resolveEffort } from '../core/effort'
import {
  applyOperation,
  copyTasks,
  createState,
  validateOperation,
  type GanttOperationOptions,
} from '../core/operations'
import {
  applyChangeSet,
  applyPatch,
  createPatch,
  invertPatch,
  isEmptyPatch,
  toActivities,
  toChangeSet,
} from '../core/patch'
import { buildTree, flattenTasks, getTopmostIds } from '../core/tree'
import type { GanttDataset, GanttOperation, GanttTask } from '../types'
import { createDataset, createPlan, createTask, link } from './fixtures'

const apply = (
  data: GanttDataset,
  operation: GanttOperation,
  options: GanttOperationOptions = {},
) => {
  const state = applyOperation(createState(data, options), operation, options)

  return {
    ...state,
    task: (id: string) => state.data.tasks.find((task) => task.id === id)!,
    ids: state.data.tasks.map(({ id }) => id),
  }
}

const update = (id: string, changes: Partial<GanttTask>): GanttOperation => ({
  type: 'task:update',
  updates: [{ id, changes }],
})

describe('changing dates', () => {
  it('moves successors and only writes what changed', () => {
    const plan = createPlan()
    const { task, data } = apply(plan, update('foundation', { duration: 6 }))

    expect(task('foundation')).toMatchObject({ duration: 6, end: '2030-04-15T17:00' })
    expect(task('walls')).toMatchObject({ start: '2030-04-16T09:00', duration: 5 })
    expect(task('handover').start).toBe('2030-04-22T17:00')
    expect(task('build')).toMatchObject({ end: '2030-04-22T17:00' })
    expect(task('survey')).toBe(plan.tasks[1])
    expect(data.dependencies).toBe(plan.dependencies)
  })

  it('keeps the duration when the start changes, and the start when the end changes', () => {
    const data = createDataset({ tasks: [createTask('a', { duration: 3 })] })

    expect(apply(data, update('a', { start: '2030-04-05' })).task('a')).toMatchObject({
      start: '2030-04-05T09:00',
      end: '2030-04-09T17:00',
      duration: 3,
    })
    expect(apply(data, update('a', { start: '2030-04-05' })).task('a').constraint).toBeUndefined()
    expect(apply(data, update('a', { end: '2030-04-05' })).task('a')).toMatchObject({
      start: '2030-04-01T09:00',
      duration: 5,
    })
    expect(
      apply(data, update('a', { start: '2030-04-02', end: '2030-04-02T13:00' })).task('a'),
    ).toMatchObject({ duration: 0.5, end: '2030-04-02T13:00' })
  })

  it('constrains moved tasks with predecessors', () => {
    const plan = createPlan()

    expect(apply(plan, update('garden', { start: '2030-04-12' })).task('garden')).toMatchObject({
      start: '2030-04-12T09:00',
      constraint: { type: 'snet', date: '2030-04-12T09:00' },
    })

    const loose = apply(plan, update('garden', { start: '2030-04-12' }), {
      constrainMovedTasks: false,
    })

    expect(loose.task('garden').start).toBe('2030-04-08T09:00')
    expect(
      apply(
        createDataset({
          tasks: [createTask('a', { constraint: { type: 'mso', date: '2030-04-01' } })],
        }),
        update('a', { start: '2030-04-03' }),
      ).task('a').constraint,
    ).toEqual({ type: 'mso', date: '2030-04-03T09:00' })
  })

  it('moves a summary task with its children', () => {
    const { task } = apply(createPlan(), update('design', { start: '2030-04-03' }))

    expect(task('survey').start).toBe('2030-04-03T09:00')
    expect(task('drawings')).toMatchObject({ start: '2030-04-05T09:00' })
    expect(task('drawings').constraint).toBeUndefined()
    expect(task('design')).toMatchObject({ start: '2030-04-03T09:00', end: '2030-04-09T17:00' })
  })

  it('unschedules a task and turns tasks into milestones and back', () => {
    const data = createDataset({ tasks: [createTask('a', { duration: 3 })] })
    const milestone = apply(data, update('a', { type: 'milestone' }))

    expect(apply(data, update('a', { start: null })).schedule.tasks.get('a')!.scheduled).toBe(false)
    expect(milestone.schedule.tasks.get('a')).toMatchObject({ isMilestone: true, duration: 0 })
    expect(apply(milestone.data, update('a', { type: 'task' })).task('a').duration).toBe(1)
  })

  it('converts the duration to another unit and ignores calculated values', () => {
    const data = createDataset({ tasks: [createTask('a', { duration: 3 })] })

    expect(apply(data, update('a', { durationUnit: 'hour' })).task('a')).toMatchObject({
      duration: 24,
      durationUnit: 'hour',
    })
    expect(
      apply(createPlan(), update('design', { progress: 3, duration: 90, name: 'New' })).task(
        'design',
      ),
    ).not.toMatchObject({ duration: 90 })
  })
})

describe('types', () => {
  it('removes and restores the duration when a custom type is a milestone', () => {
    const options = { taskTypes: [{ id: 'gate', label: 'Gate', base: 'milestone' as const }] }
    const data = createDataset({ tasks: [createTask('a', { start: '2030-04-01', duration: 3 })] })
    const update = (current: GanttDataset, type: string) =>
      applyOperation(
        createState(current, options),
        { type: 'task:update', updates: [{ id: 'a', changes: { type } }] },
        options,
      ).data

    const gate = update(data, 'gate')

    expect(gate.tasks[0]).toMatchObject({ type: 'gate', duration: 0 })
    expect(update(gate, 'task').tasks[0]).toMatchObject({ type: 'task', duration: 1 })
  })
})

describe('structure', () => {
  it('creates, moves and deletes tasks', () => {
    const plan = createPlan()
    const created = apply(plan, {
      type: 'task:create',
      tasks: [createTask('x')],
      position: { parentId: 'build', beforeId: 'walls' },
    })

    expect(created.tree.children.get('build')!.map(({ id }) => id)).toEqual([
      'foundation',
      'x',
      'walls',
      'garden',
    ])
    expect(created.tree.wbs.get('x')).toBe('2.2')

    const moved = apply(plan, {
      type: 'task:move',
      ids: ['walls', 'build'],
      position: { beforeId: 'design' },
    })

    expect(moved.tree.wbs.get('walls')).toBe('1.2')

    const deleted = apply(plan, { type: 'task:delete', ids: ['design'] })

    expect(deleted.ids).toEqual(['build', 'foundation', 'walls', 'garden', 'handover'])
    expect(deleted.data.dependencies).toHaveLength(3)
    expect(deleted.data.assignments).toHaveLength(3)
  })

  it('splits and joins', () => {
    const data = createDataset({ tasks: [createTask('a', { duration: 5 })] })
    const split = apply(data, { type: 'task:split', id: 'a', at: '2030-04-03', gap: 16 })

    expect(split.task('a')).toMatchObject({
      duration: 5,
      end: '2030-04-09T17:00',
      segments: [
        { start: '2030-04-01T09:00', end: '2030-04-02T17:00' },
        { start: '2030-04-05T09:00', end: '2030-04-09T17:00' },
      ],
    })

    const twice = apply(split.data, { type: 'task:split', id: 'a', at: '2030-04-08', gap: 8 })

    expect(twice.task('a').segments).toHaveLength(3)

    const moved = apply(twice.data, update('a', { start: '2030-04-02' }))

    expect(moved.task('a').segments![1].start).toBe('2030-04-08T09:00')
    expect(apply(moved.data, { type: 'task:join', id: 'a' }).task('a')).toMatchObject({
      end: '2030-04-08T17:00',
      segments: undefined,
    })
    expect(apply(data, { type: 'task:split', id: 'a', at: '2031-01-01', gap: 8 }).data).toBe(data)
  })

  it('merges tasks with their dependencies and people', () => {
    const { task, data, ids } = apply(createPlan(), {
      type: 'task:merge',
      ids: ['foundation', 'walls'],
    })

    expect(ids).not.toContain('walls')
    expect(task('foundation')).toMatchObject({ duration: 9, start: '2030-04-08T09:00' })
    expect(data.dependencies.map(({ from, to }) => `${from}>${to}`)).toContain(
      'foundation>handover',
    )
    expect(data.assignments.filter(({ taskId }) => taskId === 'foundation')).toHaveLength(2)
  })

  it('copies tasks with what belongs to them', () => {
    const plan = createPlan()
    let next = 0
    const copy = copyTasks(plan, buildTree(plan.tasks), ['build', 'walls'], () => `n${(next += 1)}`)

    expect(copy.tasks.map(({ id, parentId }) => [id, parentId])).toEqual([
      ['n1', null],
      ['n2', 'n1'],
      ['n3', 'n1'],
      ['n4', 'n1'],
    ])
    expect(copy.dependencies).toHaveLength(1)
    expect(copy.assignments).toHaveLength(3)
  })

  it('flattens nested tasks, orders selections and survives broken parents', () => {
    const tasks = flattenTasks([{ id: 'a', children: [{ id: 'b' }] }])

    expect(tasks).toEqual([
      { id: 'a', parentId: null },
      { id: 'b', parentId: 'a' },
    ])

    const tree = buildTree([
      createTask('a', { parentId: 'b' }),
      createTask('b', { parentId: 'a' }),
      createTask('c', { parentId: 'gone' }),
    ])

    expect(tree.ordered).toHaveLength(3)
    expect(new Set(tree.wbs.values()).size).toBe(3)
    expect(getTopmostIds(buildTree(createPlan().tasks), ['walls', 'build', 'survey'])).toEqual([
      'survey',
      'build',
    ])
  })

  it('writes dates that lead to the same schedule again', () => {
    const plan = createPlan()
    const data = createDataset({
      ...plan,
      tasks: plan.tasks.map((task) =>
        task.id === 'garden' ? { ...task, constraint: { type: 'alap' } } : task,
      ),
      dependencies: plan.dependencies.filter(({ to }) => to !== 'garden'),
    })
    const longer = apply(data, update('walls', { duration: 12 }))
    const shorter = apply(longer.data, update('walls', { duration: 2 }))

    expect(createState(longer.data).schedule).toEqual(longer.schedule)
    expect(shorter.task('garden').start).toBe('2030-04-15T09:00')
    expect(createState(shorter.data).schedule).toEqual(shorter.schedule)
  })

  it('applies batches in order', () => {
    const { task } = apply(createPlan(), {
      type: 'batch',
      operations: [
        update('survey', { duration: 3 }),
        { type: 'dependency:delete', ids: ['survey-drawings'] },
        { type: 'resource:delete', ids: ['bob'] },
      ],
    })

    expect(task('survey').duration).toBe(3)
  })
})

describe('validation', () => {
  const state = createState(createPlan())
  const validate = (operation: GanttOperation) => validateOperation(state, operation)?.code ?? null
  const connect = (...args: Parameters<typeof link>) =>
    validate({ type: 'dependency:create', dependencies: [link(...args)] })

  it('checks dependencies', () => {
    expect(connect('walls', 'survey')).toBe('dependency-cycle')
    expect(connect('survey', 'drawings')).toBe('dependency-exists')
    expect(connect('survey', 'survey')).toBe('dependency-self')
    expect(connect('survey', 'gone')).toBe('not-found')
    expect(connect('survey', 'build', 'FF')).toBe('dependency-summary')
    expect(connect('survey', 'garden')).toBeNull()
    expect(
      validate({
        type: 'dependency:update',
        updates: [{ id: 'walls-handover', changes: { to: 'survey' } }],
      }),
    ).toBe('dependency-cycle')
    expect(
      validate({
        type: 'dependency:update',
        updates: [{ id: 'walls-handover', changes: { lag: 3 } }],
      }),
    ).toBeNull()
  })

  it('checks moves in the hierarchy', () => {
    expect(validate({ type: 'task:move', ids: ['build'], position: { parentId: 'walls' } })).toBe(
      'invalid-parent',
    )
    expect(
      validate({ type: 'task:move', ids: ['design'], position: { parentId: 'build' } }),
    ).toBeNull()
    expect(
      validate({ type: 'task:move', ids: ['survey'], position: { parentId: 'drawings' } }),
    ).toBe('dependency-cycle')
    expect(validate({ type: 'task:update', updates: [{ id: 'gone', changes: {} }] })).toBe(
      'not-found',
    )
    expect(
      validate({
        type: 'batch',
        operations: [
          { type: 'dependency:create', dependencies: [link('survey', 'garden')] },
          { type: 'dependency:create', dependencies: [link('garden', 'survey')] },
        ],
      }),
    ).toBe('dependency-cycle')
  })
})

describe('effort', () => {
  const before = { duration: 40, effort: 40, units: 100 }

  it.each([
    ['fixed-duration', { units: 200 }, { duration: 40, effort: 80, units: 200 }],
    ['fixed-duration', { effort: 20 }, { duration: 40, effort: 20, units: 50 }],
    ['fixed-units', { effort: 80 }, { duration: 80, effort: 80, units: 100 }],
    ['fixed-units', { duration: 20 }, { duration: 20, effort: 20, units: 100 }],
    ['fixed-effort', { units: 200 }, { duration: 20, effort: 40, units: 200 }],
    ['fixed-effort', { duration: 80 }, { duration: 80, effort: 40, units: 50 }],
  ] as const)('%s with %o', (mode, changes, expected) => {
    expect(resolveEffort(mode, before, changes)).toEqual(expected)
  })

  it('shortens a task when somebody helps', () => {
    const data = createDataset({
      tasks: [createTask('a', { duration: 4, effortMode: 'fixed-effort' })],
      resources: [
        { id: 'x', name: 'X' },
        { id: 'y', name: 'Y' },
      ],
      assignments: [{ id: '1', taskId: 'a', resourceId: 'x' }],
    })
    const { task, schedule } = apply(data, {
      type: 'assignment:set',
      taskId: 'a',
      assignments: [
        { id: '1', taskId: 'a', resourceId: 'x' },
        { id: '2', taskId: 'a', resourceId: 'y' },
      ],
    })

    expect(task('a')).toMatchObject({ duration: 2, effort: 32, end: '2030-04-02T17:00' })
    expect(schedule.tasks.get('a')!.effort).toBe(32 * HOUR)
  })
})

describe('patches', () => {
  const plan = createPlan()
  const operations: GanttOperation[] = [
    update('survey', { duration: 4, note: 'x' }),
    { type: 'task:move', ids: ['garden'], position: { beforeId: 'design' } },
    { type: 'task:delete', ids: ['design'] },
    { type: 'task:create', tasks: [createTask('x')], position: { beforeId: 'build' } },
    { type: 'task:merge', ids: ['foundation', 'walls'] },
    { type: 'dependency:update', updates: [{ id: 'walls-handover', changes: { lag: 3 } }] },
    { type: 'project:save', projects: [{ id: 'p', name: 'P' }] },
  ]

  it.each(operations.map((operation) => [operation.type, operation] as const))(
    '%s can be undone, redone and sent',
    (_type, operation) => {
      const { data } = apply(plan, operation)
      const patch = createPatch(plan, data)

      expect(isEmptyPatch(patch)).toBe(false)
      expect(applyPatch(data, invertPatch(patch))).toEqual(plan)
      expect(applyPatch(plan, patch)).toEqual(data)

      const sent = JSON.parse(JSON.stringify(toChangeSet(patch)))
      const received = applyChangeSet(plan, sent)

      expect(received.tasks.map(({ id }) => id)).toEqual(data.tasks.map(({ id }) => id))
      expect(createState(received).schedule).toEqual(createState(data).schedule)
    },
  )

  it('keeps changes that somebody else made meanwhile', () => {
    const { data } = apply(plan, update('survey', { name: 'Mine' }))
    const undo = invertPatch(createPatch(plan, data))
    const current = {
      ...data,
      tasks: [
        ...data.tasks.map((task) => (task.id === 'survey' ? { ...task, note: 'Theirs' } : task)),
        createTask('new'),
      ],
    }
    const { tasks } = applyPatch(current, undo)

    expect(tasks.find(({ id }) => id === 'survey')).toMatchObject({
      name: 'Survey',
      note: 'Theirs',
    })
    expect(tasks.at(-1)!.id).toBe('new')
  })

  it('keeps unknown tasks in place when an order is restored', () => {
    const moved = apply(plan, {
      type: 'task:move',
      ids: ['handover'],
      position: { beforeId: 'design' },
    }).data
    const undo = invertPatch(createPatch(plan, moved))
    const tasks = moved.tasks.flatMap((task) =>
      task.id === 'walls' ? [task, createTask('new')] : [task],
    )
    const ids = applyPatch({ ...moved, tasks }, undo).tasks.map(({ id }) => id)

    expect(ids.slice(-4)).toEqual(['walls', 'new', 'garden', 'handover'])
  })

  it('sends as few moves as possible', () => {
    const { data } = apply(plan, {
      type: 'task:move',
      ids: ['handover'],
      position: { beforeId: 'design' },
    })

    expect(toChangeSet(createPatch(plan, data)).tasks!.moved).toEqual([
      { id: 'handover', afterId: null },
    ])
  })

  it('describes changes for an audit log', () => {
    const { data } = apply(plan, update('garden', { name: 'Lawn' }))
    const [record] = toActivities(createPatch(plan, data), data, {
      user: null,
      source: 'user',
      type: 'task:update',
    })

    expect(record).toMatchObject({
      action: 'update',
      entityId: 'garden',
      entityName: 'Lawn',
      before: { name: 'Garden' },
    })
  })
})

describe('notation of dependencies', () => {
  it('reads and writes', () => {
    expect(parseDependencies('1; 1.2SS+2d, 4ff-1.5w;7FS+28ed')).toEqual([
      { key: '1', type: 'FS', lag: 0, lagUnit: 'day', lagElapsed: false },
      { key: '1.2', type: 'SS', lag: 2, lagUnit: 'day', lagElapsed: false },
      { key: '4', type: 'FF', lag: -1.5, lagUnit: 'week', lagElapsed: false },
      { key: '7', type: 'FS', lag: 28, lagUnit: 'day', lagElapsed: true },
    ])
    expect(parseDependencies('1FX+')).toBeNull()
    expect(parseDependencies('')).toEqual([])
    expect(formatDependency({ type: 'FS', lag: 28, lagElapsed: true }, '7')).toBe('7FS+28ed')
    expect(formatDependency({}, '7')).toBe('7')
    expect(formatDependency({ type: 'SS' }, '7')).toBe('7SS')
  })
})
