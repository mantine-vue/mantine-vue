import type { GanttLabels } from '../labels'
import type { GanttTimeUnit } from '../types'
import type { WorkCalendar } from './calendar'
import { DAY, HOUR, MINUTE, startOfDay } from './date'
import { getDateText } from './date-text'
import { round } from './utils'

export interface GanttFormatOptions {
  locale: string
  labels: Pick<GanttLabels, 'unitSuffixes'>

  /** ISO 4217 code. Costs are plain numbers without one. */
  currency?: string

  /** Format of days, in UTC. */
  dateFormat?: Intl.DateTimeFormatOptions
}

export type GanttFormatters = ReturnType<typeof createFormatters>

const cache = new Map<string, Intl.DateTimeFormat>()

/** Formats a time of the plan. Creating a formatter is slow, so they are kept. */
export function formatTime(time: number, locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}${JSON.stringify(options)}`
  let formatter = cache.get(key)

  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    cache.set(key, formatter)
  }

  return formatter.format(time)
}

/** Last day of a task. Midnight belongs to the day before. */
const toLastDay = (end: number) => startOfDay(end - 1)

export function createFormatters({
  locale,
  labels,
  currency,
  dateFormat = { day: 'numeric', month: 'short', year: 'numeric' },
}: GanttFormatOptions) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const money = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
    ...(currency ? { style: 'currency', currency } : {}),
  })
  const date = (time: number) => formatTime(time, locale, dateFormat)
  const dateTime = (time: number) =>
    formatTime(time, locale, {
      ...dateFormat,
      ...(dateFormat.dateStyle || dateFormat.timeStyle
        ? { timeStyle: 'short' as const }
        : { hour: '2-digit' as const, minute: '2-digit' as const }),
      hourCycle: 'h23',
    })

  return {
    locale,
    number: (value: number) => number.format(value),
    currency: (value: number) => money.format(value),
    percent: (value: number) => `${number.format(Math.round(value))}%`,
    date,
    dateTime,

    get dateText() {
      return getDateText(locale, dateFormat)
    },

    /** Day a task ends on. */
    endDate: (time: number) => date(toLastDay(time)),
    range: (start: number, end: number) => {
      const from = date(start)
      const to = date(Math.max(start, toLastDay(end)))

      return from === to ? from : `${from} – ${to}`
    },

    /** Working time in a unit, or in days or hours, whichever reads better. */
    duration: (time: number, calendar: WorkCalendar, unit?: GanttTimeUnit) => {
      const isShort = Math.abs(time) < calendar.getUnitLength('day') && time % HOUR === 0
      const target = unit ?? (time !== 0 && isShort ? 'hour' : 'day')

      return `${number.format(round(time / calendar.getUnitLength(target)))}${labels.unitSuffixes[target]}`
    },

    /** Hours of work. */
    hours: (time: number) => `${number.format(round(time / HOUR, 1))}${labels.unitSuffixes.hour}`,
  }
}

export const toDayInput = (time: number) => new Date(time).toISOString().slice(0, 10)

export const toDateTimeInput = (time: number) =>
  new Date(Math.round(time / MINUTE) * MINUTE).toISOString().slice(0, 16)

/** Midnight is the exclusive boundary of the previous working day. */
export const toEndDayInput = (time: number) => toDayInput(time % DAY === 0 ? time - DAY : time)
