import type { GanttCalendar, GanttCalendarException, GanttTimeUnit } from '../types'
import { DAY, getWeekday, HOUR, MINUTE, parseDate } from './date'
import { findLast, toIdMap } from './utils'

/** Working hours of a day as pairs of ms since midnight, sorted and without overlaps. */
type Intervals = readonly (readonly [number, number])[]
type DayResolver = (day: number) => Intervals

/** Days to look for working time in, about 270 years. A calendar without any would never end. */
const MAX_DAYS = 100_000

const FULL_DAY: Intervals = [[0, DAY]]

/** Monday to Friday from 9 to 17. */
export const DEFAULT_CALENDAR: GanttCalendar = {
  id: 'default',
  name: 'Standard',
  week: Object.fromEntries([1, 2, 3, 4, 5].map((day) => [day, ['09:00-17:00']])),
}

function normalize(intervals: (readonly [number, number])[]): Intervals {
  const sorted = intervals.filter(([start, end]) => end > start).sort((a, b) => a[0] - b[0])
  const result: [number, number][] = []

  sorted.forEach(([start, end]) => {
    const last = result.at(-1)

    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end)
    } else {
      result.push([start, end])
    }
  })

  return result
}

const parseTime = (text: string) => {
  const [hours, minutes = '0'] = text.trim().split(':')

  return Number(hours) * HOUR + Number(minutes) * MINUTE
}

/** Reads `['09:00-12:00', '13:00-17:00']`. An end at `00:00` is midnight of the next day. */
export function parseIntervals(hours: readonly string[] = []): Intervals {
  return normalize(
    hours.flatMap((text) => {
      const [start, end] = text.split('-').map(parseTime)

      return Number.isFinite(start) && Number.isFinite(end)
        ? [[start, end === 0 ? DAY : Math.min(end, DAY)] as const]
        : []
    }),
  )
}

/**
 * Working time arithmetic.
 *
 * `total(time)` counts the working time since a fixed day. It is kept as running sums per day, so
 * that adding to and measuring between dates takes the same time for a day and for ten years.
 */
export class WorkCalendar {
  readonly hoursPerDay: number
  readonly daysPerWeek: number
  readonly daysPerMonth: number

  /** Name of the holiday or other exception on a day, given as number of days since the epoch. */
  readonly getExceptionName: (day: number) => string | null

  private readonly resolve: DayResolver
  private readonly days = new Map<number, Intervals>()
  private origin: number | null = null

  /** Working time of the first n days from the origin on, and in front of it. */
  private readonly after: number[] = [0]
  private readonly before: number[] = [0]

  constructor(
    resolve: DayResolver,
    settings: Pick<GanttCalendar, 'hoursPerDay' | 'daysPerWeek' | 'daysPerMonth'> = {},
    getExceptionName: (day: number) => string | null = () => null,
  ) {
    this.resolve = resolve
    this.getExceptionName = getExceptionName
    this.hoursPerDay = settings.hoursPerDay ?? 8
    this.daysPerWeek = settings.daysPerWeek ?? 5
    this.daysPerMonth = settings.daysPerMonth ?? 20
  }

  /** Working hours of a day, given as number of days since the epoch. */
  getDay(day: number): Intervals {
    let intervals = this.days.get(day)

    if (!intervals) {
      intervals = this.resolve(day)
      this.days.set(day, intervals)
    }

    return intervals
  }

  getDayLength(day: number) {
    return this.getDay(day).reduce((sum, [start, end]) => sum + end - start, 0)
  }

  /** Length of a unit in ms of working time. */
  getUnitLength(unit: GanttTimeUnit): number {
    const day = this.hoursPerDay * HOUR

    return {
      minute: MINUTE,
      hour: HOUR,
      day,
      week: day * this.daysPerWeek,
      month: day * this.daysPerMonth,
    }[unit]
  }

  private totalUntilDay(day: number): number {
    this.origin ??= day

    const offset = day - this.origin

    if (offset >= 0) {
      while (this.after.length <= offset) {
        this.after.push(this.after.at(-1)! + this.getDayLength(this.origin + this.after.length - 1))
      }

      return this.after[offset]
    }

    while (this.before.length <= -offset) {
      this.before.push(this.before.at(-1)! + this.getDayLength(this.origin - this.before.length))
    }

    return -this.before[-offset]
  }

  private total(time: number): number {
    const day = Math.floor(time / DAY)
    const rest = time - day * DAY

    return this.getDay(day).reduce(
      (sum, [start, end]) => sum + Math.max(0, Math.min(rest, end) - start),
      this.totalUntilDay(day),
    )
  }

  /** Working time between two dates, negative when `end` is earlier. */
  between(start: number, end: number): number {
    return this.total(end) - this.total(start)
  }

  /** First day that ends with at least `target`, or last day that starts with at most `target`. */
  private findDay(target: number, from: number, direction: 1 | -1): number | null {
    const isPast = (day: number) =>
      direction === 1 ? this.totalUntilDay(day + 1) >= target : this.totalUntilDay(day) <= target
    let near = from
    let step = 1

    if (isPast(near)) {
      return near
    }

    while (!isPast(near + step * direction)) {
      near += step * direction
      step *= 2

      if (step > MAX_DAYS) {
        return null
      }
    }

    // `near` is too close, `far` is far enough.
    let far = near + step * direction

    while (Math.abs(far - near) > 1) {
      const middle = Math.trunc((near + far) / 2)

      if (isPast(middle)) {
        far = middle
      } else {
        near = middle
      }
    }

    return far
  }

  /** Earliest end of work that starts at `time` and takes `duration` ms. */
  add(time: number, duration: number): number {
    if (duration < 0) {
      return this.subtract(time, -duration)
    }

    const target = this.total(time) + duration
    // Work of an earlier day may already add up to the target.
    let day = this.findDay(target, Math.floor(time / DAY), 1)

    if (day === null) {
      return time + duration
    }

    while (duration === 0 && this.totalUntilDay(day) >= target && this.canStepBack(day)) {
      day -= 1
    }

    let rest = target - this.totalUntilDay(day)

    for (const [start, end] of this.getDay(day)) {
      if (rest <= end - start) {
        return day * DAY + start + rest
      }

      rest -= end - start
    }

    return time
  }

  private canStepBack(day: number) {
    return this.origin !== null && day > this.origin - MAX_DAYS
  }

  /** Latest start of work that ends at `time` and takes `duration` ms. */
  subtract(time: number, duration: number): number {
    if (duration < 0) {
      return this.add(time, -duration)
    }

    const target = this.total(time) - duration
    const current = Math.floor(time / DAY)
    let day = this.findDay(target, current, -1)

    if (day === null) {
      return time - duration
    }

    // Free days have the same total, so work may start on a later one.
    while (this.totalUntilDay(day + 1) <= target) {
      day += 1

      if (day - current > MAX_DAYS) {
        return time
      }
    }

    let rest = target - this.totalUntilDay(day)

    for (const [start, end] of this.getDay(day)) {
      if (rest < end - start) {
        return day * DAY + start + rest
      }

      rest -= end - start
    }

    return time
  }

  /** The time itself, or the start of the next working hours. */
  next(time: number): number {
    return this.subtract(time, 0)
  }

  /** The time itself, or the end of the previous working hours. */
  previous(time: number): number {
    return this.add(time, 0)
  }

  isWorking(time: number): boolean {
    const day = Math.floor(time / DAY)

    return this.getDay(day).some(([start, end]) => {
      const rest = time - day * DAY

      return rest >= start && rest < end
    })
  }

  /** Calls back for every stretch of working time in a range. */
  forEachInterval(start: number, end: number, run: (start: number, end: number) => void) {
    for (let day = Math.floor(start / DAY); day * DAY < end; day += 1) {
      this.getDay(day).forEach(([from, to]) => {
        const first = Math.max(start, day * DAY + from)
        const last = Math.min(end, day * DAY + to)

        if (last > first) {
          run(first, last)
        }
      })
    }
  }
}

function createExceptionLookup(exceptions: readonly GanttCalendarException[]) {
  const parsed = exceptions.flatMap((exception) => {
    const start = parseDate(exception.start)

    if (start === null) {
      return []
    }

    return [
      {
        ...exception,
        first: Math.floor(start / DAY),
        last: Math.floor((parseDate(exception.end) ?? start) / DAY),
        intervals: parseIntervals(exception.hours),
      },
    ]
  })

  const monthDay = (day: number) => {
    const date = new Date(day * DAY)

    return date.getUTCMonth() * 100 + date.getUTCDate()
  }

  return (day: number) => {
    // The last matching exception wins, so that a calendar can overrule its parent.
    for (let index = parsed.length - 1; index >= 0; index -= 1) {
      const { first, last, weekdays, yearly, intervals } = parsed[index]
      const [from, to, current] = yearly
        ? [monthDay(first), monthDay(last), monthDay(day)]
        : [first, last, day]
      const isInRange =
        from <= to ? current >= from && current <= to : current >= from || current <= to

      if (isInRange && (!weekdays || weekdays.includes(getWeekday(day * DAY)))) {
        return { intervals, name: parsed[index].name ?? null }
      }
    }

    return null
  }
}

const intersect = (a: Intervals, b: Intervals): Intervals =>
  a.flatMap(([start, end]) =>
    b.flatMap(([from, to]) => {
      const first = Math.max(start, from)
      const last = Math.min(end, to)

      return last > first ? [[first, last] as const] : []
    }),
  )

/** Resolves calendars by id and keeps their calculations between runs of the engine. */
export class CalendarRegistry {
  private readonly calendars: ReadonlyMap<string, GanttCalendar>
  private readonly cache = new Map<string, WorkCalendar>()

  constructor(calendars: readonly GanttCalendar[] = []) {
    this.calendars = toIdMap(calendars)
  }

  has(id: string | null | undefined): id is string {
    return !!id && this.calendars.has(id)
  }

  get(id: string | null | undefined): WorkCalendar {
    const key = this.has(id) ? id : ''
    let compiled = this.cache.get(key)

    if (!compiled) {
      compiled = this.compile(this.calendars.get(key) ?? DEFAULT_CALENDAR)
      this.cache.set(key, compiled)
    }

    return compiled
  }

  /** Name of the holiday or other exception on a day. */
  getExceptionName(id: string | null | undefined, day: number): string | null {
    return this.get(id).getExceptionName(day)
  }

  private compile(calendar: GanttCalendar): WorkCalendar {
    const chain: GanttCalendar[] = []
    let current: GanttCalendar | undefined = calendar

    while (current && !chain.includes(current)) {
      chain.unshift(current)
      current = current.parentId ? this.calendars.get(current.parentId) : undefined
    }

    const inherit = <K extends keyof GanttCalendar>(name: K) =>
      findLast(chain, (item) => item[name] !== undefined)?.[name]
    const week = (inherit('week') ?? DEFAULT_CALENDAR.week)!
    const intervals = Array.from({ length: 7 }, (_, day) => parseIntervals(week[day]))
    const findException = createExceptionLookup(chain.flatMap((item) => item.exceptions ?? []))

    return new WorkCalendar(
      (day) => findException(day)?.intervals ?? intervals[getWeekday(day * DAY)],
      {
        hoursPerDay: inherit('hoursPerDay'),
        daysPerWeek: inherit('daysPerWeek'),
        daysPerMonth: inherit('daysPerMonth'),
      },
      (day) => findException(day)?.name ?? null,
    )
  }

  /** Time in which a calendar and at least one of others is working. */
  combine(id: string | null | undefined, others: readonly string[]): WorkCalendar {
    const ids = [...new Set(others)].filter((other) => this.has(other)).sort()
    const base = this.get(id)

    if (ids.length === 0 || (ids.length === 1 && ids[0] === id)) {
      return base
    }

    const key = JSON.stringify([this.has(id) ? id : '', ids])
    let combined = this.cache.get(key)

    if (!combined) {
      const calendars = ids.map((other) => this.get(other))

      combined = new WorkCalendar(
        (day) =>
          intersect(
            base.getDay(day),
            normalize(calendars.flatMap((calendar) => [...calendar.getDay(day)])),
          ),
        base,
      )
      this.cache.set(key, combined)
    }

    return combined
  }
}

/** Calendar in which every moment is working time. */
export const ELAPSED_CALENDAR = new WorkCalendar(() => FULL_DAY, {
  hoursPerDay: 24,
  daysPerWeek: 7,
})
