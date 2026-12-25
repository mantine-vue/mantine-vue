import type { WorkCalendar } from './calendar'
import { addUnits, DAY, HOUR, startOfDay, startOfUnit, type GanttScaleUnit } from './date'
import { clamp, findLast } from './utils'

/** One row of the header of the timeline. */
export interface GanttScale {
  unit: GanttScaleUnit

  /** Units per cell. @default 1 */
  step?: number

  /** Options of `Intl.DateTimeFormat`, or a function that returns the text. */
  format?:
    | Intl.DateTimeFormatOptions
    | ((time: number, context: { locale: string; end: number }) => string)
}

export interface GanttZoomLevel {
  id: string

  /** Falls back to `labels.zoomLevels`. */
  label?: string

  /** Width of a day in px at which the level starts, and that is used when it is chosen. */
  dayWidth: number

  /** Rows of the header, the coarsest one first. */
  scales: GanttScale[]
}

export const DEFAULT_ZOOM_LEVELS: GanttZoomLevel[] = [
  {
    id: 'years',
    dayWidth: 0.25,
    scales: [{ unit: 'year' }, { unit: 'quarter' }],
  },
  {
    id: 'quarters',
    dayWidth: 1.2,
    scales: [{ unit: 'year' }, { unit: 'month', format: { month: 'short' } }],
  },
  {
    id: 'months',
    dayWidth: 5,
    scales: [{ unit: 'month', format: { month: 'long', year: 'numeric' } }, { unit: 'week' }],
  },
  {
    id: 'weeks',
    dayWidth: 18,
    scales: [
      { unit: 'week', format: { day: 'numeric', month: 'short', year: 'numeric' } },
      { unit: 'day', format: { day: 'numeric' } },
    ],
  },
  {
    id: 'days',
    dayWidth: 44,
    scales: [
      { unit: 'week', format: { day: 'numeric', month: 'long', year: 'numeric' } },
      { unit: 'day', format: { weekday: 'short', day: 'numeric' } },
    ],
  },
  {
    id: 'hours',
    dayWidth: 480,
    scales: [
      { unit: 'day', format: { weekday: 'long', day: 'numeric', month: 'long' } },
      { unit: 'hour', step: 2, format: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } },
    ],
  },
  {
    id: 'minutes',
    dayWidth: 2400,
    scales: [
      { unit: 'day', format: { weekday: 'long', day: 'numeric', month: 'long' } },
      { unit: 'hour', format: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } },
      { unit: 'minute', step: 15, format: { minute: '2-digit' } },
    ],
  },
]

export const getZoomLevel = (levels: readonly GanttZoomLevel[], dayWidth: number) =>
  findLast(levels, (level) => dayWidth >= level.dayWidth * 0.999) ?? levels[0]

export interface GanttTick {
  start: number
  end: number

  /** Position in px. */
  x: number
  width: number
}

export interface TimeAxisOptions {
  start: number
  end: number

  /** Width of a day in px. */
  dayWidth: number
  calendar: WorkCalendar

  /**
   * Whether the working hours take the whole width of a day. A task from 9 to 17 then fills its
   * day, which is what a plan in days looks like.
   */
  stretchWorkingHours?: boolean

  /** Leaves out free days, and hours outside of the working hours. */
  hideNonWorkingTime?: boolean
  firstWeekday?: number
}

/**
 * Maps time to pixels.
 *
 * Every day has the same width, so positions of days are known without looking at all of them. Only
 * hidden days need a running count.
 */
export class TimeAxis {
  readonly start: number
  readonly end: number
  readonly dayWidth: number
  readonly width: number
  readonly calendar: WorkCalendar

  private readonly stretch: boolean
  private readonly firstWeekday: number
  private readonly firstDay: number
  private readonly dayCount: number

  /** Number of visible days in front of each day, `null` if all are visible. */
  private readonly visibleBefore: Uint32Array | null = null

  constructor(options: TimeAxisOptions) {
    const { dayWidth, calendar, hideNonWorkingTime = false, stretchWorkingHours = false } = options

    this.start = startOfDay(options.start)
    this.end = Math.max(this.start + DAY, startOfDay(options.end + DAY - 1))
    this.dayWidth = dayWidth
    this.calendar = calendar
    this.stretch = stretchWorkingHours || hideNonWorkingTime
    this.firstWeekday = options.firstWeekday ?? 1
    this.firstDay = this.start / DAY
    this.dayCount = this.end / DAY - this.firstDay

    if (hideNonWorkingTime) {
      const counts = new Uint32Array(this.dayCount + 1)

      for (let index = 0; index < this.dayCount; index += 1) {
        counts[index + 1] =
          counts[index] + (calendar.getDayLength(this.firstDay + index) > 0 ? 1 : 0)
      }

      if (counts[this.dayCount] > 0) {
        this.visibleBefore = counts
      }
    }

    this.width = (this.visibleBefore ? this.visibleBefore[this.dayCount] : this.dayCount) * dayWidth
  }

  private isVisible(index: number) {
    return !this.visibleBefore || this.visibleBefore[index + 1] > this.visibleBefore[index]
  }

  /** Part of a day that has passed, between 0 and 1. */
  private getFraction(day: number, rest: number) {
    if (this.stretch) {
      const length = this.calendar.getDayLength(day)

      if (length > 0) {
        const worked = this.calendar
          .getDay(day)
          .reduce((sum, [start, end]) => sum + clamp(rest, start, end) - start, 0)

        return worked / length
      }
    }

    return rest / DAY
  }

  /** Position of a time in px. Times outside of the range are at its edges. */
  toX(time: number): number {
    const current = clamp(time, this.start, this.end)
    const day = Math.floor(current / DAY)
    const index = day - this.firstDay

    if (index >= this.dayCount) {
      return this.width
    }

    const before = this.visibleBefore ? this.visibleBefore[index] : index
    const fraction = this.isVisible(index) ? this.getFraction(day, current - day * DAY) : 0

    return (before + fraction) * this.dayWidth
  }

  /** Time at a position in px. */
  toTime(x: number): number {
    const position = clamp(x / this.dayWidth, 0, this.width / this.dayWidth)
    let index = Math.min(Math.floor(position), this.width / this.dayWidth - 1)
    const fraction = position - index

    if (this.visibleBefore) {
      let low = 0
      let high = this.dayCount - 1

      while (low < high) {
        const middle = (low + high) >> 1

        if (this.visibleBefore[middle + 1] > index) {
          high = middle
        } else {
          low = middle + 1
        }
      }

      index = low
    }

    const day = this.firstDay + index
    const length = this.stretch ? this.calendar.getDayLength(day) : 0

    if (length === 0) {
      return day * DAY + Math.round(fraction * DAY)
    }

    let rest = Math.round(fraction * length)

    for (const [start, end] of this.calendar.getDay(day)) {
      if (rest <= end - start) {
        return day * DAY + start + rest
      }

      rest -= end - start
    }

    return (day + 1) * DAY
  }

  /** Cells of a row of the header between two positions. */
  getTicks({ unit, step = 1 }: Pick<GanttScale, 'unit' | 'step'>, from: number, to: number) {
    const ticks: GanttTick[] = []
    const last = this.toTime(to)
    let start = startOfUnit(this.toTime(from), unit, step, this.firstWeekday)

    while (start <= last && start < this.end) {
      const end =
        unit === 'hour'
          ? Math.min(start + step * HOUR, startOfDay(start) + DAY)
          : addUnits(start, unit, step)
      const x = this.toX(start)
      const width = this.toX(end) - x

      if (width > 0.01) {
        ticks.push({ start, end, x, width })
      }

      start = end
    }

    return ticks
  }

  /** Free time between two positions, for shading. */
  getNonWorkingRanges(from: number, to: number): { x: number; width: number; day: number }[] {
    if (this.visibleBefore) {
      return []
    }

    const result: { x: number; width: number; day: number }[] = []
    const first = Math.floor(this.toTime(from) / DAY)
    const last = Math.min(Math.ceil(this.toTime(to) / DAY), this.end / DAY - 1)

    const add = (start: number, end: number, day: number) => {
      const x = this.toX(start)
      const width = this.toX(end) - x
      const previous = result.at(-1)

      if (width <= 0) {
        return
      }

      if (previous && Math.abs(previous.x + previous.width - x) < 0.01) {
        previous.width += width
      } else {
        result.push({ x, width, day })
      }
    }

    for (let day = first; day <= last; day += 1) {
      const intervals = this.calendar.getDay(day)

      if (intervals.length === 0) {
        add(day * DAY, (day + 1) * DAY, day)
      } else if (!this.stretch) {
        let free = 0

        intervals.forEach(([start, end]) => {
          add(day * DAY + free, day * DAY + start, day)
          free = end
        })
        add(day * DAY + free, (day + 1) * DAY, day)
      }
    }

    return result
  }
}

/** Width of a day at which a range fits into a number of px. */
export function getFittingDayWidth(start: number, end: number, width: number) {
  return width / Math.max(1, Math.ceil((end - start) / DAY))
}
