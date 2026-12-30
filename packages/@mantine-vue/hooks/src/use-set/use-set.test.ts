// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { useSet } from './use-set'

describe('@mantine-vue/hooks/use-set', () => {
  it('has correct initial state', () => {
    const set = useSet([1, 2])

    expect(set.has(1)).toBe(true)
    expect(set.has(2)).toBe(true)
  })

  it('adds, deletes, and clears values', () => {
    const set = useSet<number>()

    set.add(1)
    set.add(2)
    expect(set.has(1)).toBe(true)
    set.delete(1)
    expect(set.has(1)).toBe(false)
    expect(set.has(2)).toBe(true)
    set.clear()
    expect(set.has(2)).toBe(false)
  })

  it('supports set combinators without mutating the original set', () => {
    const set = useSet([1, 2, 3])

    expect(set.union(new Set([3, 4])).size).toBe(4)
    expect(set.intersection(new Set([2, 3, 4]))).toStrictEqual(new Set([2, 3]))
    expect(set.difference(new Set([3, 4]))).toStrictEqual(new Set([1, 2]))
    expect(set.symmetricDifference(new Set([3, 4, 5]))).toStrictEqual(new Set([1, 2, 4, 5]))
    expect(set).toStrictEqual(new Set([1, 2, 3]))
  })

  it('uses the smaller operand for intersection order and the current set on ties', () => {
    const set = useSet([1, 2, 3])
    const other = new Map([
      [3, 'three'],
      [1, 'one'],
    ])

    expect([...set.intersection(other)]).toEqual([3, 1])
    expect([...set.intersection(new Set([3, 1]))]).toEqual([3, 1])
    other.set(4, 'four')
    expect([...set.intersection(other)]).toEqual([1, 3])
    set.add(4)
    expect([...set.intersection(other)]).toEqual([3, 1, 4])
  })

  it('tests membership against one snapshot without enumerating a larger operand', () => {
    const set = useSet([1, 2, 3])
    const other = {
      size: 4,
      values: new Set([1, 2, 3, 4]),
      get has() {
        const snapshot = new Set(this.values)
        return function (this: { values: Set<number> }, value: number) {
          this.values.clear()
          return snapshot.has(value)
        }
      },
      keys: () => {
        throw new Error('Unexpected enumeration')
      },
    }

    expect([...set.intersection(other as any)]).toEqual([1, 2, 3])
  })

  it('reads each lazy key only once when intersecting with a smaller set-like object', () => {
    const set = useSet([1, 2, 3])
    const values = [1, 4]
    const other = {
      size: values.length,
      has: (value: number) => values.includes(value),
      keys: () => ({
        next: () => ({
          done: values.length === 0,
          get value() {
            return values.shift()
          },
        }),
      }),
    }

    expect([...set.intersection(other as any)]).toEqual([1])
  })
})
