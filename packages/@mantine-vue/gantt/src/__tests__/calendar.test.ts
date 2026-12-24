import { describe, expect, it } from 'vitest'
import { CalendarRegistry, parseIntervals } from '../core/calendar'
import {
  addUnits,
  DAY,
  formatDate,
  fromGanttDate,
  getWeekNumber,
  HOUR,
  parseDate,
  parseDuration,
  parseEndDate,
  startOfUnit,
  toGanttDate,
} from '../core/date'
import { expandRecurrence } from '../core/recurrence'

const at = (value: string) => parseDate(value)!
const text = (time: number) => formatDate(time)

// 2030-04-01 is a Monday.
describe('dates', () => {
  it('reads days and times and rejects anything else', () => {
    expect(text(at('2030-04-12'))).toBe('2030-04-12T00:00')
    expect(text(at('2030-04-12 09:30:10'))).toBe('2030-04-12T09:30')
    expect(text(parseEndDate('2030-04-12')!)).toBe('2030-04-13T00:00')
    expect(parseDate('2030-02-31')).toBeNull()
    expect(parseDate('tomorrow')).toBeNull()
    expect(parseDate(null)).toBeNull()
  })

  it('converts to and from time zones, also when clocks change', () => {
    const instant = new Date('2030-03-31T01:30:00Z')

    expect(toGanttDate(instant, 'Europe/Berlin')).toBe('2030-03-31T03:30')
    expect(fromGanttDate('2030-03-31T03:30', 'Europe/Berlin')).toEqual(instant)
    expect(fromGanttDate('2030-07-01T09:00', 'America/New_York')?.toISOString()).toBe(
      '2030-07-01T13:00:00.000Z',
    )
  })

  it('finds periods', () => {
    const time = at('2030-05-15T10:20')

    expect(text(startOfUnit(time, 'week', 1, 1))).toBe('2030-05-13T00:00')
    expect(text(startOfUnit(time, 'week', 1, 0))).toBe('2030-05-12T00:00')
    expect(text(startOfUnit(time, 'quarter'))).toBe('2030-04-01T00:00')
    expect(text(startOfUnit(time, 'hour', 6))).toBe('2030-05-15T06:00')
    expect(text(addUnits(at('2030-01-31'), 'month', 1))).toBe('2030-02-28T00:00')
    expect(getWeekNumber(at('2027-01-01'))).toBe(53)
    expect(getWeekNumber(at('2030-01-01'))).toBe(1)
  })

  it('reads durations', () => {
    expect(parseDuration('2.5 weeks')).toEqual({ value: 2.5, unit: 'week' })
    expect(parseDuration('3', 'hour')).toEqual({ value: 3, unit: 'hour' })
    expect(parseDuration('-1,5d')).toEqual({ value: -1.5, unit: 'day' })
    expect(parseDuration('soon')).toBeNull()
  })
})

describe('calendars', () => {
  const standard = new CalendarRegistry().get(null)

  it.each([
    // [start, hours, end]
    ['2030-04-01T09:00', 8, '2030-04-01T17:00'],
    ['2030-04-01T09:00', 9, '2030-04-02T10:00'],
    ['2030-04-05T13:00', 8, '2030-04-08T13:00'],
    ['2030-04-06T12:00', 4, '2030-04-08T13:00'],
    ['2030-04-01T09:00', 40, '2030-04-05T17:00'],
    ['2030-04-01T09:00', 2080, '2031-03-28T17:00'],
  ])('adds %s + %i hours', (start, hours, end) => {
    expect(text(standard.add(at(start), hours * HOUR))).toBe(end)
    expect(standard.between(at(start), at(end))).toBe(hours * HOUR)
  })

  it.each([
    ['2030-04-05T17:00', 40, '2030-04-01T09:00'],
    ['2030-04-08T10:00', 2, '2030-04-05T16:00'],
    ['2030-04-07T10:00', 8, '2030-04-05T09:00'],
  ])('subtracts %s - %i hours', (end, hours, start) => {
    expect(text(standard.subtract(at(end), hours * HOUR))).toBe(start)
    expect(text(standard.add(at(end), -hours * HOUR))).toBe(start)
  })

  it('distinguishes the end of a day from the start of the next one', () => {
    expect(text(standard.next(at('2030-04-05T17:00')))).toBe('2030-04-08T09:00')
    expect(text(standard.previous(at('2030-04-08T09:00')))).toBe('2030-04-05T17:00')
    expect(text(standard.next(at('2030-04-05T10:00')))).toBe('2030-04-05T10:00')
    expect(text(standard.previous(at('2030-04-05T10:00')))).toBe('2030-04-05T10:00')
    expect(standard.isWorking(at('2030-04-05T17:00'))).toBe(false)
    expect(standard.isWorking(at('2030-04-05T16:59'))).toBe(true)
  })

  it('agrees with a simulation minute by minute', () => {
    const calendar = new CalendarRegistry([
      {
        id: 'shift',
        name: 'Shift',
        week: { 1: ['06:00-12:00', '13:00-15:30'], 3: ['22:00-00:00'], 4: ['00:00-06:00'] },
        exceptions: [{ start: '2030-04-10', hours: [] }],
      },
    ]).get('shift')
    const start = at('2030-03-30T03:00')
    let worked = 0

    for (let minute = 0; minute < 25 * 24 * 60; minute += 7) {
      const time = start + minute * 60_000

      worked = 0
      calendar.forEachInterval(start, time, (from, to) => {
        worked += to - from
      })
      expect(calendar.between(start, time)).toBe(worked)
      expect(calendar.between(start, calendar.add(start, worked))).toBe(worked)
      expect(calendar.between(calendar.subtract(time, worked), time)).toBe(worked)
      expect(calendar.next(calendar.subtract(time, worked))).toBe(calendar.next(start))
    }
  })

  it('applies exceptions, inheritance, ranges and yearly holidays', () => {
    const registry = new CalendarRegistry([
      {
        id: 'base',
        name: 'Base',
        week: Object.fromEntries([1, 2, 3, 4, 5].map((day) => [day, ['08:00-16:00']])),
        exceptions: [
          { start: '2020-12-24', end: '2020-12-26', yearly: true, name: 'Christmas' },
          { start: '2030-04-01', end: '2030-04-30', hours: ['08:00-12:00'], weekdays: [5] },
        ],
      },
      {
        id: 'team',
        name: 'Team',
        parentId: 'base',
        hoursPerDay: 6,
        exceptions: [{ start: '2030-12-24', hours: ['08:00-10:00'] }],
      },
    ])
    const team = registry.get('team')
    const day = (value: string) => at(value) / DAY

    expect(team.getDayLength(day('2030-04-04'))).toBe(8 * HOUR)
    expect(team.getDayLength(day('2030-04-05'))).toBe(4 * HOUR)
    expect(team.getDayLength(day('2030-12-24'))).toBe(2 * HOUR)
    expect(team.getDayLength(day('2031-12-25'))).toBe(0)
    expect(team.getUnitLength('day')).toBe(6 * HOUR)
    expect(registry.getExceptionName('team', day('2030-12-25'))).toBe('Christmas')
    expect(registry.getExceptionName('team', day('2030-04-04'))).toBeNull()
  })

  it('combines calendars: any of the resources, but only when the task may be worked on', () => {
    const registry = new CalendarRegistry([
      { id: 'early', name: 'Early', week: { 1: ['06:00-12:00'] } },
      { id: 'late', name: 'Late', week: { 1: ['11:00-20:00'] } },
    ])

    expect(registry.combine(null, ['early']).getDay(at('2030-04-01') / DAY)).toEqual([
      [9 * HOUR, 12 * HOUR],
    ])
    expect(registry.combine(null, ['early', 'late']).getDay(at('2030-04-01') / DAY)).toEqual([
      [9 * HOUR, 17 * HOUR],
    ])
  })

  it('does not hang without any working time', () => {
    const empty = new CalendarRegistry([{ id: 'x', name: 'X', week: {} }]).get('x')
    const start = at('2030-04-01')

    expect(empty.add(start, HOUR)).toBe(start + HOUR)
    expect(empty.subtract(start, HOUR)).toBe(start - HOUR)
    expect(empty.next(start)).toBe(start)
  })

  it('merges and drops invalid hours', () => {
    expect(parseIntervals(['13:00-17:00', '09:00-13:30', 'x', '18:00-17:00'])).toEqual([
      [9 * HOUR, 17 * HOUR],
    ])
  })
})

describe('recurrence', () => {
  const start = at('2030-04-01T09:00')
  const expand = (...args: Parameters<typeof expandRecurrence>) =>
    expandRecurrence(...args).map(text)

  it('repeats on weekdays', () => {
    expect(expand(start, { frequency: 'weekly', weekdays: [3, 1], interval: 2, count: 3 })).toEqual(
      ['2030-04-01T09:00', '2030-04-03T09:00', '2030-04-15T09:00'],
    )
  })

  it('ends on a day, and keeps the end of a month', () => {
    expect(expand(start, { frequency: 'daily', until: '2030-04-03' })).toHaveLength(3)
    expect(
      expand(at('2030-01-31'), { frequency: 'monthly', count: 3 }).map((day) => day.slice(5, 10)),
    ).toEqual(['01-31', '02-28', '03-31'])
    expect(expand(start, { frequency: 'yearly', count: 2 })[1]).toBe('2031-04-01T09:00')
  })

  it('ends without working days', () => {
    expect(expand(start, { frequency: 'daily' }, () => false)).toEqual([])
  })
})
