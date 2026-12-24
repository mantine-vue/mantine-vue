import type { GanttDate, GanttTimeUnit } from '../types'

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

/** Whether a value is a day without a time. */
export const isDay = (value: unknown): boolean =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

/** Whether a value is a complete date, with or without a time. */
export const isDate = (value: unknown): value is GanttDate =>
  typeof value === 'string' && parseDate(value) !== null

/**
 * Milliseconds of a date without a time zone. The clock time is stored as if it was UTC, which
 * makes every day exactly 24 hours long.
 */
export function parseDate(value: GanttDate | null | undefined): number | null {
  const match = typeof value === 'string' ? PATTERN.exec(value) : null

  if (!match) {
    return null
  }

  const [, year, month, day, hour = 0, minute = 0, second = 0] = match

  if (+month < 1 || +month > 12 || +hour > 23 || +minute > 59 || +second > 59) {
    return null
  }

  // Date.UTC maps years 0–99 to 1900–1999. Set the full year explicitly for those dates.
  const date = new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute, +second))
  if (+year < 100) {
    date.setUTCFullYear(+year, +month - 1, +day)
  }

  return date.getUTCDate() === +day ? date.getTime() : null
}

/** Like `parseDate`, but a day without a time lasts until midnight. */
export function parseEndDate(value: GanttDate | null | undefined): number | null {
  const time = parseDate(value)

  return time !== null && isDay(value) ? time + DAY : time
}

/** `2030-04-12T09:30` */
export function formatDate(time: number): GanttDate {
  const date = new Date(time)

  return `${formatDay(time)}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

/** `2030-04-12` */
export function formatDay(time: number): GanttDate {
  const date = new Date(time)

  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

/** Converts a point in time to the clock time of a time zone, the one of the browser by default. */
export function toGanttDate(date: Date, timeZone?: string): GanttDate {
  if (!timeZone) {
    return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
  }

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  )

  return `${pad(+parts.year, 4)}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

/** Point in time of a clock time in a time zone, the one of the browser by default. */
export function fromGanttDate(value: GanttDate, timeZone?: string): Date | null {
  const time = parseDate(value)

  if (time === null) {
    return null
  }

  // The offset depends on the result, so a second step corrects guesses near a change of clocks.
  let guess = time

  for (let step = 0; step < 2; step += 1) {
    guess += time - parseDate(toGanttDate(new Date(guess), timeZone))!
  }

  return new Date(guess)
}

export const startOfDay = (time: number) => Math.floor(time / DAY) * DAY

/** `0` is Sunday. The first day of the epoch was a Thursday. */
export const getWeekday = (time: number) => (((Math.floor(time / DAY) + 4) % 7) + 7) % 7

export type GanttScaleUnit = 'minute' | 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'

/** Start of the period a time is in. */
export function startOfUnit(time: number, unit: GanttScaleUnit, step = 1, firstWeekday = 1) {
  const date = new Date(time)
  const year = date.getUTCFullYear()

  switch (unit) {
    case 'minute':
      return Math.floor(time / (MINUTE * step)) * MINUTE * step
    case 'hour':
      return startOfDay(time) + Math.floor(date.getUTCHours() / step) * step * HOUR
    case 'day':
      return Math.floor(time / (DAY * step)) * DAY * step
    case 'week':
      return startOfDay(time) - ((getWeekday(time) - firstWeekday + 7) % 7) * DAY
    case 'month':
      return Date.UTC(year, Math.floor(date.getUTCMonth() / step) * step, 1)
    case 'quarter':
      return Date.UTC(year, Math.floor(date.getUTCMonth() / 3) * 3, 1)
    default:
      return Date.UTC(Math.floor(year / step) * step, 0, 1)
  }
}

/** Moves the start of a period to the start of another one. */
export function addUnits(time: number, unit: GanttScaleUnit, amount: number) {
  const date = new Date(time)

  switch (unit) {
    case 'minute':
      return time + amount * MINUTE
    case 'hour':
      return time + amount * HOUR
    case 'day':
      return time + amount * DAY
    case 'week':
      return time + amount * 7 * DAY
    default: {
      const months = amount * { month: 1, quarter: 3, year: 12 }[unit]
      const day = date.getUTCDate()
      const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)
      const last = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months + 1, 0),
      ).getUTCDate()

      return target + (Math.min(day, last) - 1) * DAY + (time - startOfDay(time))
    }
  }
}

/** ISO 8601 week number. */
export function getWeekNumber(time: number) {
  const thursday = startOfDay(time) + (3 - ((getWeekday(time) + 6) % 7)) * DAY
  const start = Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1)

  return Math.floor((thursday - start) / (7 * DAY)) + 1
}

const UNIT_ALIASES: Record<string, GanttTimeUnit> = {
  m: 'minute',
  min: 'minute',
  mins: 'minute',
  minute: 'minute',
  minutes: 'minute',
  h: 'hour',
  hr: 'hour',
  hour: 'hour',
  hours: 'hour',
  d: 'day',
  day: 'day',
  days: 'day',
  w: 'week',
  wk: 'week',
  week: 'week',
  weeks: 'week',
  mo: 'month',
  mon: 'month',
  month: 'month',
  months: 'month',
}

export const UNIT_SUFFIX: Record<GanttTimeUnit, string> = {
  minute: 'min',
  hour: 'h',
  day: 'd',
  week: 'w',
  month: 'mo',
}

/** Reads `3d`, `2.5 weeks` or `4`. */
export function parseDuration(
  text: string,
  defaultUnit: GanttTimeUnit = 'day',
): { value: number; unit: GanttTimeUnit } | null {
  const match = /^\s*([+-]?\d+(?:[.,]\d+)?)\s*([a-z]*)\s*$/i.exec(text)
  const unit = match?.[2] ? UNIT_ALIASES[match[2].toLowerCase()] : defaultUnit

  return match && unit ? { value: Number(match[1].replace(',', '.')), unit } : null
}
