import { describe, expect, it } from 'vitest'
import { isDate, parseDate } from '../core/date'
import { getDateText } from '../core/date-text'

const LOCALES = [
  'en',
  'en-GB',
  'de',
  'fr',
  'es',
  'pt-BR',
  'it',
  'nl',
  'pl',
  'cs',
  'hr',
  'hu',
  'tr',
  'ru',
  'uk',
  'el',
  'fi',
  'sv',
  'da',
  'ar',
  'ar-SA',
  'fa',
  'he',
  'hi',
  'th',
  'vi',
  'ja',
  'ko',
  'zh-CN',
]

describe('dates as text', () => {
  it('rejects days and months that do not exist', () => {
    expect(parseDate('2030-13-05')).toBeNull()
    expect(parseDate('2030-00-05')).toBeNull()
    expect(parseDate('2030-02-31')).toBeNull()
    expect(isDate('2030-04-12T09:30')).toBe(true)
    expect(isDate('2030-04-12 or so')).toBe(false)
  })

  it.each([
    '2030-04-12T24:30',
    '2030-04-12T09:60',
    '2030-04-12T09:30:60',
    '2030-02-31T24:00',
    '2030-04-12T09:3',
    '2030-04-12 trailing text',
  ])('rejects malformed timestamps without rolling them forward: %s', (value) => {
    expect(parseDate(value)).toBeNull()
    expect(getDateText('en').read(value, true)).toBeNull()
  })

  it('preserves the century even when the display format uses two-digit years', () => {
    const { read, write } = getDateText('en', { dateStyle: 'short' })

    expect(read(write('1999-04-12'))).toBe('1999-04-12')
  })

  it.each(LOCALES)('reads what it writes in %s', (locale) => {
    const { read, write } = getDateText(locale)

    for (let month = 1; month <= 12; month += 1) {
      for (const day of ['01', '09', '28']) {
        const date = `2030-${String(month).padStart(2, '0')}-${day}`

        expect(read(write(date))).toBe(date)
        expect(read(write(`${date}T14:05`, true), true)).toBe(`${date}T14:05`)
      }
    }
  })

  it.each([
    ['en', 'Apr 12, 2030'],
    ['en', '12 april 2030'],
    ['en', '4/12/2030'],
    ['en', '4/12/30'],
    ['en', '2030-04-12'],
    ['en', '2030-4-12'],
    ['en', '2030/4/12'],
    ['en', '4/12'],
    ['en', 'Apr 12'],
    ['en-GB', '12/4/2030'],
    ['de', '12.4.2030'],
    ['de', '12. April 2030'],
    ['fr', '12 avr. 2030'],
    ['ja', '2030年4月12日'],
    ['ja', '30/4/12'],
    ['ar', '١٢/٤/٢٠٣٠'],
  ])('reads other ways to write a day, %s: %s', (locale, text) => {
    expect(getDateText(locale).read(text, false, '2030-01-01')).toBe('2030-04-12')
  })

  it.each([
    '',
    'soon',
    '12',
    'Apr',
    '13/45/2030',
    '2/31/2030',
    '4/12/203',
    '1/2/3/4',
    '4+12',
    '4/12!',
    'Apr 12 2030 or so',
  ])('does not guess: %s', (text) => {
    expect(getDateText('en').read(text)).toBeNull()
  })

  it('reads the time, and keeps it when only the day is typed', () => {
    const { read } = getDateText('en')

    expect(read('Apr 12, 2030 9:30', true)).toBe('2030-04-12T09:30')
    expect(read('Apr 12, 2030, 9:30 pm', true)).toBe('2030-04-12T21:30')
    expect(read('4/12/2030 12am', true)).toBe('2030-04-12T00:00')
    expect(read('2030-04-12T09:30', true)).toBe('2030-04-12T09:30')
    expect(read('4/12/2030', true, '2030-04-01T08:15')).toBe('2030-04-12T08:15')
    expect(read('4/12/2030', true)).toBe('2030-04-12T00:00')
    expect(read('4/12/2030 25:00', true)).toBeNull()
    expect(read('Apr 12, 2030 9:30')).toBe('2030-04-12')
  })

  it('shows the time only once when the chart format includes it', () => {
    const { read, write } = getDateText('en', { dateStyle: 'medium', timeStyle: 'short' })
    const value = '2030-04-12T09:30'

    expect(write(value, true)).toBe('Apr 12, 2030 09:30')
    expect(read(write(value, true), true)).toBe(value)
  })

  it('uses the format of the chart if it can be read back', () => {
    const numeric = { day: '2-digit', month: '2-digit', year: 'numeric' } as const

    expect(getDateText('de', numeric).write('2030-04-12')).toBe('12.04.2030')
    expect(getDateText('en', { day: 'numeric', month: 'short' }).write('2030-04-12')).toBe(
      'Apr 12, 2030',
    )
    expect(getDateText('en', { ...numeric, weekday: 'short' }).write('2030-04-12')).toBe(
      'Fri, 04/12/2030',
    )
  })

  it('leaves text that is not a date alone', () => {
    expect(getDateText('en').write('soon')).toBe('soon')
    expect(getDateText('en').write('')).toBe('')
  })
})
