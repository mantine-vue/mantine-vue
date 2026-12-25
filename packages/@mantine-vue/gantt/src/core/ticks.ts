import type { GanttLabels } from '../labels'
import type { GanttScale, GanttTick } from './axis'
import { getWeekNumber } from './date'
import { formatTime } from './format'

/** Text of a cell of the header of the timeline. */
export function formatTick(
  { start, end }: Pick<GanttTick, 'start' | 'end'>,
  { unit, format }: GanttScale,
  locale: string,
  labels: Pick<GanttLabels, 'quarter' | 'week'>,
): string {
  if (typeof format === 'function') {
    return format(start, { locale, end })
  }

  if (format) {
    return formatTime(start, locale, format)
  }

  switch (unit) {
    case 'year':
      return formatTime(start, locale, { year: 'numeric' })
    case 'quarter':
      return labels.quarter(Math.floor(new Date(start).getUTCMonth() / 3) + 1)
    case 'month':
      return formatTime(start, locale, { month: 'long' })
    case 'week':
      return labels.week(getWeekNumber(start))
    case 'day':
      return formatTime(start, locale, { day: 'numeric' })
    default:
      return formatTime(start, locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  }
}
