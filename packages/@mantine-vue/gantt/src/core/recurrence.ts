import type { GanttRecurrence } from '../types'
import { addUnits, DAY, getWeekday, parseEndDate } from './date'

const DEFAULT_COUNT = 10
const MAX_COUNT = 1000

/** Ends the search in a calendar without working days. */
const MAX_STEPS = 10_000

/**
 * Start of every occurrence of a recurring task.
 *
 * `isWorkingDay` leaves free days out of daily recurrences. Other ones are moved by the engine.
 */
export function expandRecurrence(
  start: number,
  recurrence: GanttRecurrence,
  isWorkingDay: (time: number) => boolean = () => true,
): number[] {
  const { frequency, count, weekdays } = recurrence
  const interval = Math.max(1, Math.trunc(recurrence.interval ?? 1))
  const until = parseEndDate(recurrence.until) ?? Infinity
  const limit = Math.min(count ?? (until === Infinity ? DEFAULT_COUNT : MAX_COUNT), MAX_COUNT)
  const result: number[] = []

  const add = (time: number) => {
    if (time >= start && time < until && result.length < limit) {
      result.push(time)
    }
  }

  if (frequency === 'weekly') {
    const days = [...new Set(weekdays?.length ? weekdays : [getWeekday(start)])].sort()
    const sunday = start - getWeekday(start) * DAY

    for (let week = 0; result.length < limit; week += interval) {
      const first = sunday + week * 7 * DAY

      if (first >= until) {
        break
      }

      days.forEach((day) => add(first + day * DAY))
    }

    return result
  }

  const unit = { daily: 'day', monthly: 'month', yearly: 'year' } as const

  for (let step = 0; result.length < limit && step < MAX_STEPS * interval; step += interval) {
    const time = addUnits(start, unit[frequency], step)

    if (time >= until) {
      break
    }

    if (frequency !== 'daily' || isWorkingDay(time)) {
      add(time)
    }
  }

  return result
}
