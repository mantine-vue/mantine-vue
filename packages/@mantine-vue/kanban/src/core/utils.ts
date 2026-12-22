import { toRaw } from 'vue'

let fallbackCounter = 0

/** Unique id for records created in the browser. `crypto.randomUUID` needs a secure context. */
export function createKanbanId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  fallbackCounter += 1

  return `${Date.now().toString(36)}-${fallbackCounter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Reads a field by name or path, for example `data.customer.name`. */
export function getFieldValue(source: unknown, field: string): unknown {
  return field
    .split('.')
    .reduce<any>(
      (value, key) => (value === null || value === undefined ? value : value[key]),
      source,
    )
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/** Copy of an object with the field at a path replaced. */
export function setFieldValue<T extends object>(source: T, field: string, value: unknown): T {
  const [key, ...rest] = field.split('.')

  if (FORBIDDEN_KEYS.has(key)) {
    return source
  }

  return {
    ...source,
    [key]:
      rest.length > 0
        ? setFieldValue(((source as any)[key] ?? {}) as object, rest.join('.'), value)
        : value,
  }
}

/** Whether a field has no value a user would recognize as one. `0` and `false` are values. */
export function isEmptyValue(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0)
  )
}

/** Compares values that may or may not be wrapped by Vue. */
export const isSameValue = (a: unknown, b: unknown) => Object.is(toRaw(a), toRaw(b))

export function isSameArray<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

export const isPromiseLike = <T>(value: unknown): value is Promise<T> =>
  typeof (value as any)?.then === 'function'

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export const toArray = <T>(value: T | T[] | null | undefined): T[] =>
  value === null || value === undefined ? [] : Array.isArray(value) ? value : [value]

/** Local calendar day of a date as `YYYY-MM-DD`. */
export function toDayString(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')

  return `${date.getFullYear()}-${month}-${day}`
}

/** Day part of an ISO 8601 date. A timestamp is converted to the local day. */
export function toDay(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : toDayString(date)
}

export const joinTexts = (texts: (string | false | null | undefined)[]) =>
  texts.filter(Boolean).join(', ')
