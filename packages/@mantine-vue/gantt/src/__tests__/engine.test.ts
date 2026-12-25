import { describe, expect, it } from 'vitest'
import { CalendarRegistry } from '../core/calendar'
import { formatDate, HOUR } from '../core/date'
import { calculateSchedule, createsCycle } from '../core/engine'
import { buildTree } from '../core/tree'
import type { GanttConstraintType, GanttDependencyType, GanttTask } from '../types'
import { createDataset, createPlan, createTask, link, run } from './fixtures'

const task = createTask

describe('dates of a task', () => {
  it('moves the start to working time and skips free days', () => {
    const { dates, get } = run({
      tasks: [
        task('a', { start: '2030-04-06', duration: 6 }),
        task('b', { start: '2030-04-01', end: '2030-04-05', duration: undefined }),
        task('c', { start: undefined, end: '2030-04-05', duration: 2 }),
        task('d', { duration: 90, durationUnit: 'minute' }),
      ],
    })

    expect(dates('a')).toBe('04-08 09:00 > 04-15 17:00')
    expect(dates('b')).toBe('04-01 09:00 > 04-05 17:00')
    expect(get('b').duration).toBe(40 * HOUR)
    expect(dates('c')).toBe('04-04 09:00 > 04-05 17:00')
    expect(dates('d')).toBe('04-01 09:00 > 04-01 10:30')
  })

  it('leaves tasks without dates unscheduled until something places them', () => {
    const { get, dates } = run({
      tasks: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B', duration: 2 },
        task('c'),
        { id: 'd', name: 'D', duration: 2 },
      ],
      dependencies: [link('c', 'd')],
    })

    expect(get('a').scheduled).toBe(false)
    expect(get('b').scheduled).toBe(false)
    expect(dates('d')).toBe('04-02 09:00 > 04-03 17:00')
    expect(
      run(
        { tasks: [{ id: 'b', name: 'B', duration: 2 }] },
        { project: { start: '2030-04-02' } },
      ).dates('b'),
    ).toBe('04-02 09:00 > 04-03 17:00')
  })

  it('schedules split tasks around their gaps', () => {
    const split = task('a', {
      duration: undefined,
      segments: [
        { start: '2030-04-01T09:00', end: '2030-04-02T17:00' },
        { start: '2030-04-04T09:00', end: '2030-04-04T17:00' },
      ],
    })
    const first = run({ tasks: [split] })

    expect(first.dates('a')).toBe('04-01 09:00 > 04-04 17:00')
    expect(first.get('a').duration).toBe(24 * HOUR)

    const moved = run({
      tasks: [task('p', { duration: 4 }), split],
      dependencies: [link('p', 'a')],
    })

    expect(moved.dates('a')).toBe('04-05 09:00 > 04-10 17:00')
    expect(moved.get('a').segments).toHaveLength(2)

    const longer = run({ tasks: [{ ...split, duration: 5 }] })

    expect(longer.dates('a')).toBe('04-01 09:00 > 04-08 17:00')
    expect(run({ tasks: [{ ...split, duration: 1 }] }).get('a').segments).toBeNull()
  })

  it('takes the dates of a split task from its parts', () => {
    const { get, dates } = run({
      tasks: [
        task('a', {
          duration: undefined,
          segments: [
            { start: '2030-04-08', end: '2030-04-09' },
            { start: '2030-04-01', end: '2030-04-02' },
          ],
        }),
      ],
    })

    expect(dates('a')).toBe('04-01 09:00 > 04-09 17:00')
    expect(get('a').segments).toHaveLength(2)
  })

  it('gives custom types based on a milestone no duration', () => {
    const { get } = run(
      { tasks: [task('a', { type: 'gate', start: '2030-04-01' })] },
      { taskTypes: [{ id: 'gate', label: 'Gate', base: 'milestone' }] },
    )

    expect(get('a')).toMatchObject({ isMilestone: true, duration: 0 })
  })

  it('keeps the dates of tasks whose children or predecessors are not loaded', () => {
    const { get, dates } = run({
      tasks: [
        task('phase', {
          start: '2030-04-03',
          end: '2030-04-05',
          duration: null,
          hasChildren: true,
        }),
        task('a', { start: '2030-04-01', duration: 1 }),
        task('b', { start: '2030-04-10', duration: 1 }),
      ],
      dependencies: [link('a', 'b'), link('missing', 'b'), link('a', 'phase')],
    })

    expect(get('phase').isSummary).toBe(true)
    expect(dates('phase')).toBe('04-03 09:00 > 04-05 17:00')
    expect(dates('b')).toBe('04-10 09:00 > 04-10 17:00')
  })

  it('expands recurring tasks and moves occurrences out of holidays', () => {
    const { get, dates } = run(
      {
        tasks: [
          task('a', {
            duration: 1,
            durationUnit: 'hour',
            recurrence: { frequency: 'weekly', weekdays: [1], count: 3 },
          }),
        ],
        calendars: [{ id: 'c', name: 'C', exceptions: [{ start: '2030-04-08' }] }],
      },
      { project: { calendarId: 'c' } },
    )

    expect(get('a').segments).toHaveLength(3)
    expect(get('a').isRecurring).toBe(true)
    expect(dates('a')).toBe('04-01 09:00 > 04-15 10:00')
    expect(get('a').segments![1].start).toBe(Date.UTC(2030, 3, 9, 9))
  })
})

describe('dependencies', () => {
  it.each<[GanttDependencyType, number, string]>([
    ['FS', 0, '04-03 09:00 > 04-05 17:00'],
    ['FS', 1, '04-04 09:00 > 04-08 17:00'],
    ['FS', -1, '04-02 09:00 > 04-04 17:00'],
    ['SS', 0, '04-01 09:00 > 04-03 17:00'],
    ['SS', 1, '04-02 09:00 > 04-04 17:00'],
    ['FF', 0, '03-29 09:00 > 04-02 17:00'],
    ['FF', 2, '04-02 09:00 > 04-04 17:00'],
    ['SF', 5, '04-03 09:00 > 04-05 17:00'],
  ])('%s with a lag of %i days', (type, lag, expected) => {
    const { dates, conflictIds } = run({
      tasks: [task('a', { duration: 2 }), task('b', { duration: 3 })],
      dependencies: [link('a', 'b', type, lag)],
    })

    expect(dates('b')).toBe(expected)
    expect(conflictIds).toEqual([])
  })

  it('lets elapsed lag pass on free days', () => {
    const { dates } = run({
      tasks: [task('a', { duration: 5 }), task('b')],
      dependencies: [link('a', 'b', 'FS', 3, { lagElapsed: true })],
    })

    expect(dates('b')).toBe('04-09 09:00 > 04-09 17:00')
  })

  it('starts after the last of all predecessors', () => {
    const { dates } = run({
      tasks: [task('a'), task('b', { duration: 4 }), task('c')],
      dependencies: [link('a', 'c'), link('b', 'c')],
    })

    expect(dates('c')).toBe('04-05 09:00 > 04-05 17:00')
  })

  it('works between summary tasks', () => {
    const { dates, get } = run({
      tasks: [
        { id: 'A', name: 'A' },
        task('a1', { parentId: 'A' }),
        task('a2', { parentId: 'A', duration: 3 }),
        { id: 'B', name: 'B' },
        task('b1', { parentId: 'B' }),
        { id: 'B2', name: 'B2', parentId: 'B' },
        task('b2', { parentId: 'B2', duration: 2 }),
      ],
      dependencies: [link('A', 'B')],
    })

    expect(dates('A')).toBe('04-01 09:00 > 04-03 17:00')
    expect(dates('b1')).toBe('04-04 09:00 > 04-04 17:00')
    expect(dates('B')).toBe('04-04 09:00 > 04-05 17:00')
    expect(get('a1').totalSlack).toBe(16 * HOUR)
    expect(get('a2').critical).toBe(true)
    expect(get('B').critical).toBe(true)
  })

  it('ignores inactive tasks and dependencies', () => {
    const { dates } = run({
      tasks: [task('a', { inactive: true, duration: 9 }), task('b'), task('c'), task('d')],
      dependencies: [link('a', 'b'), link('b', 'c', 'FS', 0, { inactive: true }), link('b', 'd')],
    })

    expect(dates('b')).toBe('04-01 09:00 > 04-01 17:00')
    expect(dates('c')).toBe('04-01 09:00 > 04-01 17:00')
    expect(dates('d')).toBe('04-02 09:00 > 04-02 17:00')
  })

  it('reports circles and still schedules everything', () => {
    const { conflicts, tasks } = run({
      tasks: [
        task('a'),
        task('b'),
        task('c'),
        task('d'),
        { id: 'S', name: 'S' },
        task('s', { parentId: 'S' }),
      ],
      dependencies: [
        link('a', 'b'),
        link('b', 'c'),
        link('c', 'a'),
        link('c', 'd'),
        link('s', 'S'),
      ],
    })
    const cycles = conflicts.filter(({ type }) => type === 'cycle')

    expect(cycles).toHaveLength(2)
    expect(
      cycles.find(({ dependencyIds }) => dependencyIds!.length === 3)!.dependencyIds!.sort(),
    ).toEqual(['a-b', 'b-c', 'c-a'])
    expect([...tasks.values()].every(({ scheduled }) => scheduled)).toBe(true)
  })

  it('knows in advance what would become a circle', () => {
    const data = createDataset({
      tasks: [
        task('a'),
        task('b'),
        { id: 'S', name: 'S' },
        task('s', { parentId: 'S' }),
        task('t', { parentId: 'S' }),
      ],
      dependencies: [link('a', 'b'), link('b', 'S')],
    })
    const tree = buildTree(data.tasks)

    expect(createsCycle(data, tree, 'b', 'a')).toBe(true)
    expect(createsCycle(data, tree, 's', 'a')).toBe(true)
    expect(createsCycle(data, tree, 'S', 's')).toBe(true)
    expect(createsCycle(data, tree, 's', 'S')).toBe(true)
    expect(createsCycle(data, tree, 'S', 'a')).toBe(true)
    expect(createsCycle(data, tree, 's', 't')).toBe(false)
    expect(createsCycle(data, tree, 'a', 's')).toBe(false)
    expect(createsCycle(data, tree, 's', 'a', 'a-b')).toBe(false)
  })
})

describe('constraints', () => {
  it.each<[GanttConstraintType, string, string, string[]]>([
    ['snet', '2030-04-08', '04-08 09:00 > 04-09 17:00', []],
    ['snet', '2030-04-01', '04-03 09:00 > 04-04 17:00', []],
    ['fnet', '2030-04-10', '04-09 09:00 > 04-10 17:00', []],
    ['snlt', '2030-04-08', '04-03 09:00 > 04-04 17:00', []],
    ['snlt', '2030-04-02', '04-02 09:00 > 04-03 17:00', ['dependency:a-b']],
    ['fnlt', '2030-04-03', '04-02 09:00 > 04-03 17:00', ['dependency:a-b']],
    ['mso', '2030-04-15T09:00', '04-15 09:00 > 04-16 17:00', []],
    ['mfo', '2030-04-02', '04-01 09:00 > 04-02 17:00', ['dependency:a-b']],
  ])('%s %s', (type, date, expected, conflicts) => {
    const { dates, conflictIds } = run({
      tasks: [task('a', { duration: 2 }), task('b', { duration: 2, constraint: { type, date } })],
      dependencies: [link('a', 'b')],
    })

    expect(dates('b')).toBe(expected)
    expect(conflictIds).toEqual(conflicts)
  })

  it('places tasks as late as possible without moving the others', () => {
    const { dates } = run({
      tasks: [
        task('a'),
        task('late', { constraint: { type: 'alap' } }),
        task('end', { duration: 2 }),
        task('long', { duration: 10 }),
        task('alone', { constraint: { type: 'alap' }, duration: 2 }),
      ],
      dependencies: [link('a', 'late'), link('late', 'end'), link('long', 'end')],
    })

    expect(dates('late')).toBe('04-12 09:00 > 04-12 17:00')
    expect(dates('end')).toBe('04-15 09:00 > 04-16 17:00')
    expect(dates('alone')).toBe('04-15 09:00 > 04-16 17:00')
  })

  it('applies the constraint of a summary task to its children', () => {
    const { dates } = run({
      tasks: [
        { id: 'S', name: 'S', constraint: { type: 'snet', date: '2030-04-08' } },
        task('a', { parentId: 'S' }),
      ],
    })

    expect(dates('a')).toBe('04-08 09:00 > 04-08 17:00')
  })

  it('reports missed deadlines and limits of the project', () => {
    const { conflictIds, get } = run(
      {
        tasks: [
          task('a', { duration: 5, deadline: '2030-04-03' }),
          task('b', { scheduling: 'manual', start: '2030-03-01' }),
        ],
      },
      { project: { start: '2030-04-01', end: '2030-04-04' } },
    )

    expect(conflictIds.sort()).toEqual(['deadline:a', 'project-end:a', 'project-start:b'])
    expect(get('a').totalSlack).toBe(-16 * HOUR)
  })
})

describe('manual tasks and progress', () => {
  it('keeps manual tasks, moves their successors and reports what does not fit', () => {
    const { dates, conflictIds } = run({
      tasks: [
        task('a', { duration: 3 }),
        task('b', {
          scheduling: 'manual',
          start: '2030-04-06T10:00',
          end: '2030-04-07T12:00',
          duration: undefined,
        }),
        task('c'),
        task('d', { scheduling: 'manual', start: '2030-04-02' }),
      ],
      dependencies: [link('a', 'b'), link('b', 'c'), link('a', 'd')],
    })

    expect(dates('b')).toBe('04-06 10:00 > 04-07 12:00')
    expect(dates('c')).toBe('04-08 09:00 > 04-08 17:00')
    expect(conflictIds).toEqual(['dependency:a-d'])
  })

  it('pins tasks that were started', () => {
    const { dates } = run({
      tasks: [
        task('a', { duration: 3 }),
        task('b', { actualStart: '2030-04-02T09:00', duration: 2 }),
      ],
      dependencies: [link('a', 'b')],
    })

    expect(dates('b')).toBe('04-02 09:00 > 04-03 17:00')
  })

  it('weights the progress of summary tasks by duration', () => {
    const { get } = run({
      tasks: [
        { id: 'S', name: 'S', progress: 7 },
        task('a', { parentId: 'S', duration: 3, progress: 100 }),
        task('b', { parentId: 'S', duration: 1 }),
      ],
    })

    expect(get('S').progress).toBe(75)
  })

  it('keeps manual summary tasks apart from their children', () => {
    const { dates } = run({
      tasks: [
        { id: 'S', name: 'S', scheduling: 'manual', start: '2030-04-01', end: '2030-04-03' },
        task('a', { parentId: 'S', duration: 8 }),
      ],
    })

    expect(dates('S')).toBe('04-01 00:00 > 04-04 00:00')
  })
})

describe('critical path', () => {
  it('finds the longest path and the slack of everything else', () => {
    const { get, criticalDependencies, dates } = run(createPlan())

    expect(dates('handover')).toBe('04-18 17:00 > 04-18 17:00')
    expect(
      ['drawings', 'foundation', 'walls', 'handover', 'build'].every((id) => get(id).critical),
    ).toBe(true)
    expect(get('survey').critical).toBe(false)
    expect(get('garden').totalSlack).toBe(8 * 8 * HOUR)
    expect(get('garden').freeSlack).toBe(8 * 8 * HOUR)
    expect([...criticalDependencies].sort()).toEqual([
      'drawings-foundation',
      'foundation-walls',
      'walls-handover',
    ])
  })

  it('separates free from total slack', () => {
    const { get } = run({
      tasks: [task('a'), task('b'), task('c', { duration: 5 }), task('d')],
      dependencies: [link('a', 'b'), link('b', 'd'), link('c', 'd')],
    })

    expect(get('a').totalSlack).toBe(24 * HOUR)
    expect(get('a').freeSlack).toBe(0)
    expect(get('b').freeSlack).toBe(24 * HOUR)
  })

  it('uses the limit of the project', () => {
    const plan = createPlan()

    expect(run(plan, { project: { criticalSlack: 8 } }).get('garden').critical).toBe(true)
  })
})

describe('backward scheduling', () => {
  const project = { direction: 'backward' as const, end: '2030-04-19' }

  it('ends with the project', () => {
    const { dates, get } = run(
      {
        tasks: [
          task('a', { duration: 2 }),
          task('b', { duration: 3 }),
          task('c', { duration: 1 }),
          { id: 'd', name: 'D', duration: 1 },
        ],
        dependencies: [link('a', 'b'), link('c', 'b', 'FS', 1)],
      },
      { project },
    )

    expect(dates('b')).toBe('04-17 09:00 > 04-19 17:00')
    expect(dates('a')).toBe('04-15 09:00 > 04-16 17:00')
    expect(dates('c')).toBe('04-15 09:00 > 04-15 17:00')
    expect(dates('d')).toBe('04-19 09:00 > 04-19 17:00')
    expect(get('a').critical).toBe(true)
    expect(get('d').totalSlack).toBe(32 * HOUR)
  })

  it('applies to summary tasks, constraints and single projects', () => {
    const { dates } = run({
      tasks: [
        { id: 'S', name: 'S', projectId: 'p' },
        task('a', { parentId: 'S', constraint: { type: 'fnlt', date: '2030-04-10' } }),
        task('b', { parentId: 'S', constraint: { type: 'asap' } }),
        task('c'),
        task('d', { projectId: 'p' }),
      ],
      dependencies: [link('S', 'd')],
      projects: [{ id: 'p', name: 'P', ...project, start: '2030-04-02' }],
    })

    expect(dates('d')).toBe('04-19 09:00 > 04-19 17:00')
    expect(dates('a')).toBe('04-10 09:00 > 04-10 17:00')
    expect(dates('b')).toBe('04-02 09:00 > 04-02 17:00')
    expect(dates('c')).toBe('04-01 09:00 > 04-01 17:00')
  })
})

describe('calendars, resources and costs', () => {
  it('uses calendars of tasks and resources', () => {
    const calendars = [
      { id: 'night', name: 'Night', week: { 1: ['20:00-00:00'], 2: ['20:00-00:00'] } },
      { id: 'friday', name: 'Friday only', week: { 5: ['09:00-17:00'] } },
    ]
    const { dates } = run({
      tasks: [
        task('a', { calendarId: 'night' }),
        task('b'),
        task('c', { ignoreResourceCalendars: true }),
      ],
      calendars,
      resources: [{ id: 'r', name: 'R', calendarId: 'friday' }],
      assignments: [
        { id: '1', taskId: 'b', resourceId: 'r' },
        { id: '2', taskId: 'c', resourceId: 'r' },
      ],
    })

    expect(dates('a')).toBe('04-01 20:00 > 04-03 00:00')
    expect(dates('b')).toBe('04-05 09:00 > 04-05 17:00')
    expect(dates('c')).toBe('04-01 09:00 > 04-01 17:00')
  })

  it('adds up effort and cost', () => {
    const { get } = run(createPlan())

    expect(get('drawings').effort).toBe(12 * HOUR)
    expect(get('foundation').cost).toBe(4 * 8 * 40 + 1200)
    expect(get('design').cost).toBe(16 * 50 + 12 * 50)
    expect(get('design').actualCost).toBe(16 * 50 + 6 * 50)
    expect(get('build').effort).toBe(9 * 8 * HOUR)
  })

  it('schedules across projects', () => {
    const { dates } = run({
      tasks: [task('a', { projectId: 'p' }), task('b', { projectId: 'q' })],
      projects: [
        { id: 'p', name: 'P', start: '2030-04-10' },
        { id: 'q', name: 'Q' },
      ],
      dependencies: [link('a', 'b')],
    })

    expect(dates('b')).toBe('04-11 09:00 > 04-11 17:00')
  })
})

it('keeps the objects of unchanged tasks', () => {
  const plan = createPlan()
  const previous = calculateSchedule(plan)
  const next = calculateSchedule(
    {
      ...plan,
      tasks: plan.tasks.map((item) => (item.id === 'garden' ? { ...item, duration: 2 } : item)),
    },
    { previous },
  )

  expect(next.tasks.get('walls')).toBe(previous.tasks.get('walls'))
  expect(next.tasks.get('garden')).not.toBe(previous.tasks.get('garden'))
})

describe('random plans', () => {
  const createRandom = (seed: number) => {
    let state = seed

    return () => {
      state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296

      return state / 4_294_967_296
    }
  }

  const registry = new CalendarRegistry()
  const calendar = registry.get(null)

  const createRandomPlan = (seed: number) => {
    const random = createRandom(seed)
    const pick = (count: number) => Math.floor(random() * count)
    const tasks: GanttTask[] = Array.from({ length: 24 }, (_, index) =>
      task(`${index}`, {
        start: '2030-04-01T09:00',
        duration: pick(12),
        durationUnit: 'hour',
      }),
    )
    const dependencies = tasks.flatMap((_, to) =>
      Array.from({ length: to === 0 ? 0 : pick(3) }, () => pick(to))
        .filter((from, index, list) => list.indexOf(from) === index)
        .map((from) => ({
          ...link(`${from}`, `${to}`, (['FS', 'SS', 'FF', 'SF'] as const)[pick(4)], pick(9) - 3),
          lagUnit: 'hour' as const,
        })),
    )

    return { tasks, dependencies }
  }

  it.each(Array.from({ length: 40 }, (_, seed) => seed + 1))('plan %i', (seed) => {
    const plan = createRandomPlan(seed)
    const base = run(plan)

    // Nothing starts before it may, and nothing waits longer than it has to.
    expect(base.conflictIds).toEqual([])

    plan.dependencies.forEach(({ from, to, type, lag }) => {
      const a = base.get(from)
      const b = base.get(to)
      const required = calendar.add(type![0] === 'F' ? a.end : a.start, lag! * HOUR)

      expect(calendar.between(required, type![1] === 'S' ? b.start : b.end)).toBeGreaterThanOrEqual(
        0,
      )
    })

    // Slack is what a task can be delayed by, no more and no less.
    plan.tasks.forEach(({ id }) => {
      const { totalSlack, start, critical } = base.get(id)
      const delay = (time: number) =>
        run({
          ...plan,
          tasks: plan.tasks.map((item) =>
            item.id === id
              ? plan.dependencies.some(({ to }) => to === id)
                ? { ...item, levelingDelay: time / HOUR }
                : { ...item, start: formatDate(calendar.add(start, time)) }
              : item,
          ),
        }).end!

      expect(totalSlack).toBeGreaterThanOrEqual(0)
      expect(critical).toBe(totalSlack === 0)
      expect(calendar.between(base.end!, delay(totalSlack))).toBe(0)
      expect(calendar.between(base.end!, delay(totalSlack + HOUR))).toBe(HOUR)
      expect(calendar.next(start)).toBeGreaterThanOrEqual(start)
    })
  })
})
