import { toRaw } from 'vue'

/** Deep clones data structures, values that cannot be copied (`File`, functions) are kept as is */
export function clone<T>(input: T): T {
  const value: any = toRaw(input)

  if (value === null || typeof value !== 'object' || value.__v_skip) {
    return value
  }

  if (Array.isArray(value)) {
    return value.map(clone) as T
  }

  switch (Object.prototype.toString.call(value)) {
    case '[object Date]':
      return new Date(value) as T
    case '[object Set]':
      return new Set([...value].map(clone)) as T
    case '[object Map]':
      return new Map([...value].map(([key, item]) => [clone(key), clone(item)])) as T
    case '[object Object]': {
      const result = Object.create(Object.getPrototypeOf(value))
      Object.keys(value).forEach((key) => {
        result[key] = clone(value[key])
      })
      return result
    }
    default:
      return value
  }
}
