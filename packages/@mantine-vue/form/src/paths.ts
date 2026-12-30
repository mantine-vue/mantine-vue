import { clone } from './clone'

const UNSAFE_PATH_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype'])

function getSplittedPath(path: PropertyKey) {
  const splittedPath = String(path).split('.')
  return splittedPath.some((segment) => UNSAFE_PATH_SEGMENTS.has(segment)) ? [] : splittedPath
}

export function getPath(path: PropertyKey, values: Record<PropertyKey, any>) {
  const keys = getSplittedPath(path)

  if (keys.length === 0) {
    return undefined
  }

  return keys.reduce((acc, key) => (acc == null ? acc : acc[key]), values)
}

export function setPath(path: PropertyKey, value: any, values: Record<PropertyKey, any>) {
  const keys = getSplittedPath(path)

  if (keys.length === 0) {
    return values
  }

  const result = clone(values)
  let cursor: any = result

  for (const key of keys.slice(0, -1)) {
    // Only own fields are traversed: an inherited name (`toString`) is shadowed by a new
    // object instead of being written through, and a primitive value stops the update.
    if (!Object.hasOwn(cursor, key) || cursor[key] === undefined) {
      cursor[key] = {}
    } else if (cursor[key] === null || typeof cursor[key] !== 'object') {
      return result
    }

    cursor = cursor[key]
  }

  cursor[keys[keys.length - 1]] = value
  return result
}

export function insertPath(
  path: PropertyKey,
  item: any,
  index: number | undefined,
  values: Record<PropertyKey, any>,
) {
  const currentValue = getPath(path, values)

  if (!Array.isArray(currentValue)) {
    return values
  }

  const cloned = [...currentValue]
  const position = index === undefined ? cloned.length : Math.min(Math.max(index, 0), cloned.length)
  cloned.splice(position, 0, item)

  return setPath(path, cloned, values)
}

export function removePath(path: PropertyKey, index: number, values: Record<PropertyKey, any>) {
  const currentValue = getPath(path, values)

  if (!Array.isArray(currentValue)) {
    return values
  }

  const cloned = [...currentValue]
  cloned.splice(index, 1)

  return setPath(path, cloned, values)
}

export function replacePath(
  path: PropertyKey,
  item: any,
  index: number,
  values: Record<PropertyKey, any>,
) {
  const currentValue = getPath(path, values)

  if (!Array.isArray(currentValue)) {
    return values
  }

  const cloned = [...currentValue]
  cloned[index] = item

  return setPath(path, cloned, values)
}

interface ReorderPayload {
  from: number
  to: number
}

export function reorderPath(
  path: PropertyKey,
  { from, to }: ReorderPayload,
  values: Record<PropertyKey, any>,
) {
  const currentValue = getPath(path, values)

  if (!Array.isArray(currentValue)) {
    return values
  }

  const cloned = [...currentValue]
  const item = cloned.splice(from, 1)[0]
  cloned.splice(to, 0, item)

  return setPath(path, cloned, values)
}

export function getDataPath(name: string | undefined, path: PropertyKey) {
  return name ? `${name}-${String(path)}` : String(path)
}
