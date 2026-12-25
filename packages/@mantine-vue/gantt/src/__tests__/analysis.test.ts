import { describe, expect, it } from 'vitest'
import { getFittingDayWidth, TimeAxis } from '../core/axis'
import { createBaseline, getEarnedValue, getSCurve, getVariance } from '../core/baseline'
import { CalendarRegistry } from '../core/calendar'
import { DAY, formatDate, HOUR, parseDate } from '../core/date'
import { levelResources } from '../core/leveling'
import { applyOperation, createState } from '../core/operations'
import { findOverallocations, getResourceLoad, getResourceUsage } from '../core/resources'
import { getLinkPath, getLinkPoints } from '../core/routing'
import type { GanttDataset, GanttTask } from '../types'
import { createDataset, createPlan, createTask, run } from './fixtures'

const at = (value: string) => parseDate(value)!
const registry = new CalendarRegistry()
const calendar = registry.get(null)

const createTeam = (tasks: GanttTask[], units: Record<string, number> = {}): GanttDataset =>
  createDataset({
    tasks,
    resources: [{ id: 'ann', name: 'Ann' }],
    assignments: tasks.map(({ id }) => ({
      id: `as-${id}`,
      taskId: id,
      resourceId: 'ann',
      units: units[id],
    })),
  })

const findConflicts = (data: GanttDataset) => {
  const { schedule } = createState(data)

  return findOverallocations(data, getResourceUsage(data, schedule), () => calendar)
}

describe('resources', () => {
  it('adds up the load and finds who is overallocated', () => {
    const data = createTeam(
      [createTask('a', { duration: 2 }), createTask('b', { start: '2030-04-02' })],
      { b: 50 },
    )
    const usage = getResourceUsage(data, createState(data).schedule).get('ann')!

    expect(usage.map(({ units }) => units)).toEqual([100, 150])
    expect(findConflicts(data).map(({ taskId }) => taskId)).toEqual(['a', 'b'])

    const [week] = getResourceLoad(usage, data.resources[0], calendar, [
      { start: at('2030-04-01'), end: at('2030-04-08') },
    ])

    expect(week).toMatchObject({ effort: 20, capacity: 40, peak: 150, overallocated: true })
  })

  it('does not count tasks that only touch, or weekends', () => {
    expect(
      findConflicts(createTeam([createTask('a'), createTask('b', { start: '2030-04-02' })])),
    ).toEqual([])
  })

  it('uses a different capacity for a range of days', () => {
    const data = createTeam([createTask('a', { duration: 3 })])

    data.resources[0].availability = [{ start: '2030-04-02', end: '2030-04-02', capacity: 50 }]

    const usage = getResourceUsage(data, createState(data).schedule).get('ann')!
    const [load] = getResourceLoad(usage, data.resources[0], calendar, [
      { start: at('2030-04-01'), end: at('2030-04-04') },
    ])

    expect(load.capacity).toBe(20)
    expect(findConflicts(data)).toHaveLength(1)
  })

  it('derives the load from a given effort', () => {
    const data = createTeam([createTask('a', { duration: 2, effort: 8 })])

    expect(getResourceUsage(data, createState(data).schedule).get('ann')![0].units).toBe(50)
  })
})

describe('leveling', () => {
  const level = (data: GanttDataset, options = {}) => {
    const state = createState(data)
    const next = applyOperation(state, {
      type: 'schedule:level',
      delays: levelResources(data, options),
    })

    return {
      ...next,
      start: (id: string) => next.data.tasks.find((task) => task.id === id)!.start!.slice(5, 10),
    }
  }

  it('delays tasks until everybody is free', () => {
    const data = createTeam([
      createTask('a', { duration: 2 }),
      createTask('b', { duration: 3 }),
      createTask('urgent', { duration: 1, priority: 900 }),
    ])
    const { start, data: leveled } = level(data)

    expect(start('urgent')).toBe('04-01')
    expect(start('a')).not.toBe(start('b'))
    expect(findConflicts(leveled)).toEqual([])
    // Leveling again changes nothing, and it does not add to the delay.
    expect(createState(leveled).schedule).toEqual(level(leveled).schedule)
  })

  it('fills gaps, and leaves tasks in progress alone', () => {
    const data = createTeam([
      createTask('running', { duration: 1, progress: 10 }),
      createTask('later', { start: '2030-04-04', duration: 5, scheduling: 'manual' }),
      createTask('small', { duration: 2 }),
      createTask('large', { duration: 4 }),
    ])
    const { start, data: leveled } = level(data)

    expect(start('small')).toBe('04-02')
    expect(start('large')).toBe('04-11')
    expect(findConflicts(leveled)).toEqual([])
  })

  it('stays within the slack', () => {
    const data = createTeam([createTask('a', { duration: 4 }), createTask('b', { duration: 4 })])

    expect(levelResources(data, { withinSlack: true })).toEqual({})
  })

  it('resolves random plans', () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const tasks = Array.from({ length: 30 }, (_, index) =>
        createTask(`${index}`, {
          duration: 1 + ((index * seed) % 5),
          start: formatDate(at('2030-04-01') + ((index * 7 * seed) % 20) * DAY),
        }),
      )
      const data = createDataset({
        tasks,
        dependencies: tasks
          .slice(3)
          .map((task, index) => ({ id: `d${index}`, from: `${index}`, to: task.id })),
        resources: [
          { id: 'x', name: 'X' },
          { id: 'y', name: 'Y', capacity: 200 },
        ],
        assignments: tasks.map(({ id }, index) => ({
          id,
          taskId: id,
          resourceId: index % 2 ? 'x' : 'y',
          units: index % 3 ? 100 : 60,
        })),
      })
      const { data: leveled, schedule } = level(data)

      expect(findConflicts(leveled)).toEqual([])
      expect(schedule.conflicts).toEqual([])
    }
  })
})

describe('baselines and earned value', () => {
  it('measures the difference to the plan', () => {
    const plan = createPlan()
    const state = createState(plan)
    const baseline = createBaseline(state.schedule, { id: 'b', name: 'First' })
    const next = applyOperation(state, {
      type: 'task:update',
      updates: [{ id: 'foundation', changes: { duration: 6 } }],
    })

    expect(getVariance(next.schedule.tasks.get('walls')!, baseline, calendar)).toEqual({
      start: 16 * HOUR,
      end: 16 * HOUR,
      duration: 0,
      cost: 0,
    })
    expect(getVariance(next.schedule.tasks.get('foundation')!, baseline, calendar)!.cost).toBe(640)
    expect(getVariance(next.schedule.tasks.get('walls')!, undefined, calendar)).toBeNull()
  })

  it('calculates earned value', () => {
    const plan = createPlan()
    const { schedule } = createState(plan)
    const value = getEarnedValue(plan, schedule, { date: at('2030-04-06'), calendar })

    // Survey for 800 is done, half of the drawings for 600 as well.
    expect(value).toMatchObject({
      plannedValue: 1400,
      earnedValue: 1100,
      actualCost: 1100,
      scheduleVariance: -300,
    })
    expect(value.costPerformance).toBe(1)
    expect(value.schedulePerformance).toBeCloseTo(0.786, 3)
  })

  it('draws an S-curve', () => {
    const plan = createPlan()
    const { schedule } = createState(plan)
    const curve = getSCurve(plan, schedule, { date: at('2030-04-06'), calendar, points: 10 })

    expect(curve[0]).toMatchObject({ planned: 0, completed: 0 })
    expect(curve.at(-1)).toMatchObject({ planned: 100, completed: null })
    expect(
      curve.every(({ planned }, index) => index === 0 || planned >= curve[index - 1].planned),
    ).toBe(true)
  })
})

describe('time axis', () => {
  const range = { start: at('2030-04-01'), end: at('2030-04-29'), calendar }

  it('maps in both directions', () => {
    const times = Array.from(
      { length: (range.end - range.start) / HOUR },
      (_, index) => range.start + index * HOUR,
    ).filter((time) => calendar.isWorking(time))

    for (const options of [{}, { stretchWorkingHours: true }, { hideNonWorkingTime: true }]) {
      const axis = new TimeAxis({ ...range, dayWidth: 40, ...options })

      expect(times.map((time) => axis.toTime(axis.toX(time)))).toEqual(times)
    }
  })

  it('stretches working hours and hides free time', () => {
    const stretched = new TimeAxis({ ...range, dayWidth: 40, stretchWorkingHours: true })

    expect(stretched.toX(at('2030-04-01T09:00'))).toBe(0)
    expect(stretched.toX(at('2030-04-01T13:00'))).toBe(20)
    expect(stretched.toX(at('2030-04-05T17:00'))).toBe(200)
    expect(stretched.width).toBe(28 * 40)
    expect(stretched.getNonWorkingRanges(0, 300)).toEqual([
      { x: 200, width: 80, day: at('2030-04-06') / DAY },
    ])

    const hidden = new TimeAxis({ ...range, dayWidth: 40, hideNonWorkingTime: true })

    expect(hidden.width).toBe(20 * 40)
    expect(hidden.toX(at('2030-04-08T09:00'))).toBe(200)
    expect(hidden.getTicks({ unit: 'week' }, 0, hidden.width).map(({ width }) => width)).toEqual([
      200, 200, 200, 200,
    ])
    expect(hidden.getTicks({ unit: 'day' }, 0, hidden.width)).toHaveLength(20)
  })

  it('creates only the visible ticks', () => {
    const axis = new TimeAxis({
      start: at('2000-01-01'),
      end: at('2050-01-01'),
      dayWidth: 40,
      calendar,
    })
    const x = axis.toX(at('2030-04-10'))

    expect(axis.getTicks({ unit: 'day' }, x, x + 200)).toHaveLength(6)
    expect(axis.getTicks({ unit: 'month' }, x, x + 200)[0].start).toBe(at('2030-04-01'))
    expect(axis.getTicks({ unit: 'hour', step: 6 }, x, x + 39)).toHaveLength(4)
  })

  it('finds a width at which everything fits', () => {
    expect(getFittingDayWidth(at('2030-04-01'), at('2030-04-11'), 1000)).toBe(100)
  })
})

describe('dependency lines', () => {
  const bar = (left: number, right: number, y: number) => ({ left, right, y })

  it('goes straight, or around when there is no room', () => {
    expect(
      getLinkPoints({ type: 'FS', from: bar(0, 40, 10), to: bar(80, 90, 50), rowHeight: 40 }),
    ).toHaveLength(4)

    const around = getLinkPoints({
      type: 'FS',
      from: bar(0, 40, 10),
      to: bar(40, 90, 50),
      rowHeight: 40,
    })

    expect(around).toHaveLength(6)
    expect(around[2].y).toBe(30)
    expect(
      getLinkPoints({ type: 'SS', from: bar(30, 40, 10), to: bar(20, 90, 50), rowHeight: 40 })[1].x,
    ).toBe(10)
    expect(
      getLinkPoints({ type: 'FF', from: bar(30, 40, 10), to: bar(20, 90, 50), rowHeight: 40 })[1].x,
    ).toBe(100)
  })

  it('writes a path with round corners', () => {
    expect(
      getLinkPath(
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 20 },
        ],
        4,
      ),
    ).toBe('M0 0L6 0Q10 0 10 4L10 20')
  })
})

it('counts effort of a plan once', () => {
  expect(run(createPlan()).get('design').effort).toBe(28 * HOUR)
})
