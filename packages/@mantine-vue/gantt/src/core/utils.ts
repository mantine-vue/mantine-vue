import type { GanttTaskTypeOption } from '../types'
import { toRaw } from 'vue'

let fallbackCounter = 0

/** Unique id for records created in the browser. `crypto.randomUUID` needs a secure context. */
export function createGanttId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  fallbackCounter += 1

  return `${Date.now().toString(36)}-${fallbackCounter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Reads a field by name or path, for example `data.customer.name`. */
export function getFieldValue(source: unknown, field: string): unknown {
  return field.split('.').reduce<any>((value, key) => value?.[key], source)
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

export const isPromiseLike = <T>(value: unknown): value is Promise<T> =>
  typeof (value as any)?.then === 'function'

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export const toArray = <T>(value: T | readonly T[] | null | undefined): T[] =>
  value === null || value === undefined ? [] : Array.isArray(value) ? [...value] : [value as T]

export const round = (value: number, digits = 2) => {
  const factor = 10 ** digits

  return Math.round((value + Number.EPSILON) * factor) / factor
}

export function isSameArray<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

/** Structural comparison of plain data. Wrappers of Vue do not make a difference. */
export function isEqual(first: unknown, second: unknown): boolean {
  const a = toRaw(first) as any
  const b = toRaw(second) as any

  if (Object.is(a, b)) {
    return true
  }

  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => isEqual(item, b[index]))
    )
  }

  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b) || a instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  }

  const keys = Object.keys(a)

  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && isEqual(a[key], b[key]))
  )
}

/** `Array.prototype.findLast`, which the supported browsers do not all have. */
export function findLast<T>(items: readonly T[], isMatch: (item: T) => boolean): T | undefined {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (isMatch(items[index])) {
      return items[index]
    }
  }

  return undefined
}

export const toIdMap = <T extends { id: string }>(items: readonly T[]) =>
  new Map(items.map((item) => [item.id, item]))

export function groupBy<T, K>(items: readonly T[], getKey: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>()

  items.forEach((item) => {
    const key = getKey(item)
    const group = groups.get(key)

    if (group) {
      group.push(item)
    } else {
      groups.set(key, [item])
    }
  })

  return groups
}

/** Whether tasks of a type have no duration. */
export const isMilestoneType = (
  type: string | undefined,
  taskTypes: readonly GanttTaskTypeOption[] = [],
): boolean =>
  type === 'milestone' || taskTypes.some(({ id, base }) => id === type && base === 'milestone')
