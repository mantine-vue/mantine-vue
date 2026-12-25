import type { GanttDate } from '../types'
import { DAY, isDate, parseDate } from './date'

/** Locale-aware conversion between editable text and Gantt dates. */
export interface GanttDateText {
  /** Text for an input. Anything that is not a date stays as it is. */
  write: (value: GanttDate, withTime?: boolean) => string

  /**
   * `null` for text that is not a date. Missing years and times come from `reference`.
   * Without a reference, the defaults are the current year and midnight.
   */
  read: (text: string, withTime?: boolean, reference?: GanttDate | null) => GanttDate | null
}

const MEDIUM: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
const NUMERIC: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }

const ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::[0-5]\d)?)?$/
const TIME = /(?:^|[\sT,])(\d{1,2})(?::(\d{2})(?::[0-5]\d)?)?\s*(?:([ap])\.?m\.?)?$/i
const TOKEN = /\d+|\p{L}[\p{L}\p{M}.]*/gu
const OTHER_DIGITS = /[\u0660-\u0669\u06f0-\u06f9\uff10-\uff19]/g

const pad = (value: number, length = 2) => String(value).padStart(length, '0')
const toWord = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}]/gu, '')

const cache = new Map<string, GanttDateText>()

export function getDateText(
  locale: string,
  dateFormat: Intl.DateTimeFormatOptions = MEDIUM,
): GanttDateText {
  const key = `${locale}${JSON.stringify(dateFormat)}`
  let result = cache.get(key)

  if (!result) {
    result = createDateText(locale, dateFormat)
    cache.set(key, result)
  }

  return result
}

function createDateText(locale: string, dateFormat: Intl.DateTimeFormatOptions): GanttDateText {
  const createFormat = (options: Intl.DateTimeFormatOptions, language = locale) =>
    new Intl.DateTimeFormat(language, {
      ...options,
      calendar: 'gregory',
      numberingSystem: 'latn',
      timeZone: 'UTC',
    })

  const months = new Map<string, number>()
  const otherWords = new Set<string>()

  const addWords = (format: Intl.DateTimeFormat) => {
    const samples = [
      ...Array.from({ length: 12 }, (_, month) => Date.UTC(2031, month, 1)),
      ...Array.from({ length: 7 }, (_, day) => Date.UTC(2031, 0, 1 + day)),
    ]

    samples.forEach((time) =>
      format.formatToParts(time).forEach(({ type, value }) => {
        if (type === 'month' && !/\d/.test(value)) {
          months.set(toWord(value), new Date(time).getUTCMonth() + 1)
        } else {
          value.match(TOKEN)?.forEach((word) => otherWords.add(toWord(word)))
        }
      }),
    )
  }

  ;['en', locale].forEach((language) =>
    [
      { month: 'long' } as const,
      { month: 'short' } as const,
      { ...MEDIUM, month: 'long' } as const,
      MEDIUM,
    ].forEach((options) => addWords(createFormat(options, language))),
  )
  addWords(createFormat(dateFormat))

  const order = createFormat(NUMERIC)
    .formatToParts(0)
    .map(({ type }) => type)
    .filter((type) => type === 'day' || type === 'month' || type === 'year')

  function findMonth(text: string) {
    const word = toWord(text)
    const exact = months.get(word)

    if (exact || word.length < 3) {
      return exact
    }

    const matches = new Set(
      [...months].flatMap(([name, value]) => (name.startsWith(word) ? value : [])),
    )

    return matches.size === 1 ? [...matches][0] : undefined
  }

  function readDay(text: string, referenceYear: number): GanttDate | null {
    // Tokenizing alone would also accept expressions such as "4+12" as dates.
    if (/[^\d\p{L}\p{M}\p{Cf}\s.,/،-]/u.test(text)) {
      return null
    }

    const tokens: string[] = text.match(TOKEN) ?? []
    const numbers = tokens.filter((token) => /^\d/.test(token))

    if (numbers.some((part) => part.length > 2 && part.length !== 4)) {
      return null
    }

    let month: number | undefined

    for (const token of tokens) {
      if (!/^\d/.test(token)) {
        const found = findMonth(token)

        if (found && !month) {
          month = found
        } else if (!otherWords.has(toWord(token))) {
          return null
        }
      }
    }

    const names = order.filter((name) => name !== 'month' || !month)
    let parts = names

    if (numbers.length === names.length - 1) {
      parts = names.filter((name) => name !== 'year')
    } else if (numbers.length !== names.length) {
      return null
    }

    // Four digits are the year, wherever they are. A date that starts with it continues with the month.
    const yearIndex = numbers.findIndex(({ length }) => length === 4)

    if (
      yearIndex !== -1 &&
      (!parts.includes('year') || numbers.filter((part) => part.length === 4).length > 1)
    ) {
      return null
    }

    if (yearIndex !== -1) {
      const rest = parts.filter((name) => name !== 'year')

      parts =
        yearIndex === 0
          ? ['year', ...(['month', 'day'] as const).filter((name) => rest.includes(name))]
          : [...rest.slice(0, yearIndex), 'year', ...rest.slice(yearIndex)]
    }

    const get = (name: string) => numbers[parts.indexOf(name as (typeof parts)[number])]
    const yearText = get('year')
    const year = yearText === undefined ? referenceYear : Number(yearText)

    if (yearText !== undefined && yearText.length !== 4 && yearText.length !== 2) {
      return null
    }

    return toDay(
      yearText?.length === 2 ? 2000 + year : year,
      month ?? Number(get('month')),
      Number(get('day')),
    )
  }

  function read(
    text: string,
    withTime = false,
    reference: GanttDate | null = null,
  ): GanttDate | null {
    let rest = text.trim().replace(OTHER_DIGITS, (digit) => String(digit.charCodeAt(0) & 15))
    const referenceTime = parseDate(reference)
    let time = referenceTime === null ? '00:00' : toTime(referenceTime)

    if (rest.length > 10 && isDate(rest)) {
      return rest.slice(0, 10) + (withTime ? 'T' + rest.slice(11, 16) : '')
    }

    const iso = ISO.exec(rest)
    const match = iso ? null : TIME.exec(rest)
    let clock: string | null | undefined

    if (iso?.[4]) {
      clock = readTime(iso[4], iso[5])
    } else if (match && (match[2] || match[3])) {
      clock = readTime(match[1], match[2], match[3])
      rest = rest.slice(0, match.index)
    }

    if (clock === null || (!iso && rest.includes(':'))) {
      return null
    }

    time = clock ?? time

    const year = new Date(referenceTime ?? Date.now()).getUTCFullYear()
    const day = iso ? toDay(+iso[1], +iso[2], +iso[3]) : readDay(rest, year)

    return day && withTime ? `${day}T${time}` : day
  }

  const isReadable = (format: Intl.DateTimeFormat) => {
    // The time is edited separately. A time-bearing format would display it twice.
    const { hour, timeStyle } = format.resolvedOptions()

    if (hour || timeStyle) {
      return false
    }

    for (let month = 0; month < 12; month += 1) {
      for (const day of [month + 2, 28 - month]) {
        const time = Date.UTC(1999, month, day)

        if (read(format.format(time)) !== toDay(1999, month + 1, day)) {
          return false
        }
      }
    }

    return true
  }

  // Probe outside 2000–2099 so two-digit years cannot silently change the century.
  const format = [dateFormat, MEDIUM, NUMERIC]
    .map((options) => createFormat(options))
    .find(isReadable)

  return {
    read,
    write(value, withTime) {
      const time = parseDate(value)

      if (time === null) {
        return value
      }

      const day = format ? format.format(time) : value.slice(0, 10)

      return withTime ? `${day} ${toTime(time)}` : day
    },
  }
}

const toTime = (time: number) => {
  const minutes = Math.floor((time - Math.floor(time / DAY) * DAY) / 60_000)

  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

function readTime(hourText: string, minuteText = '00', half?: string): string | null {
  const hour = Number(hourText)
  const minute = Number(minuteText)

  if (minute > 59 || hour > (half ? 12 : 23) || (half && hour === 0)) {
    return null
  }

  return `${pad(half ? (hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0) : hour)}:${pad(minute)}`
}

function toDay(year: number, month: number, day: number): GanttDate | null {
  const value = `${pad(year, 4)}-${pad(month)}-${pad(day)}`

  return isDate(value) ? value : null
}
