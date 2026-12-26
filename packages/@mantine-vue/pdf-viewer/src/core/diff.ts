export interface DiffPart {
  type: 'equal' | 'insert' | 'delete'

  /** Range in the first list. */
  from: [number, number]

  /** Range in the second list. */
  to: [number, number]
}

type Range = [aStart: number, aEnd: number, bStart: number, bEnd: number]

/** Longest increasing run of matches between items that exist once in both lists. */
function findAnchors(a: readonly string[], b: readonly string[], [a0, a1, b0, b1]: Range) {
  const count = new Map<string, { a: number; b: number; ai: number; bi: number }>()

  for (let index = a0; index < a1; index += 1) {
    const entry = count.get(a[index]!) ?? { a: 0, b: 0, ai: index, bi: -1 }

    entry.a += 1
    count.set(a[index]!, entry)
  }

  for (let index = b0; index < b1; index += 1) {
    const entry = count.get(b[index]!)

    if (entry) {
      entry.b += 1
      entry.bi = index
    }
  }

  const matches = [...count.values()]
    .filter((entry) => entry.a === 1 && entry.b === 1)
    .sort((x, y) => x.ai - y.ai)
  const piles: { ai: number; bi: number; previous: any }[] = []

  for (const { ai, bi } of matches) {
    let low = 0
    let high = piles.length

    while (low < high) {
      const middle = (low + high) >> 1

      if (piles[middle]!.bi < bi) {
        low = middle + 1
      } else {
        high = middle
      }
    }

    piles[low] = { ai, bi, previous: piles[low - 1] ?? null }
  }

  const result: [number, number][] = []

  for (let node = piles.at(-1) ?? null; node; node = node.previous) {
    result.push([node.ai, node.bi])
  }

  return result.reverse()
}

/** Largest table for the exact comparison. Longer parts count as replaced. */
const MAX_CELLS = 4_000_000

/** Exact comparison of a short range by the longest common subsequence. */
function compareExactly(a: readonly string[], b: readonly string[], [a0, a1, b0, b1]: Range) {
  const rows = a1 - a0
  const columns = b1 - b0
  const table = new Uint32Array((rows + 1) * (columns + 1))
  const at = (row: number, column: number) => row * (columns + 1) + column

  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let column = columns - 1; column >= 0; column -= 1) {
      table[at(row, column)] =
        a[a0 + row] === b[b0 + column]
          ? table[at(row + 1, column + 1)]! + 1
          : Math.max(table[at(row + 1, column)]!, table[at(row, column + 1)]!)
    }
  }

  const pairs: [number, number][] = []

  for (let row = 0, column = 0; row < rows && column < columns; ) {
    if (a[a0 + row] === b[b0 + column]) {
      pairs.push([a0 + row, b0 + column])
      row += 1
      column += 1
    } else if (table[at(row + 1, column)]! >= table[at(row, column + 1)]!) {
      row += 1
    } else {
      column += 1
    }
  }

  return pairs
}

/**
 * Differences between two lists, such as the words of two documents. Unique items split long
 * lists into short ones, which are then compared exactly.
 */
export function diffLists(a: readonly string[], b: readonly string[]): DiffPart[] {
  const pairs: [number, number][] = []
  const stack: Range[] = [[0, a.length, 0, b.length]]

  while (stack.length > 0) {
    let [a0, a1, b0, b1] = stack.pop()!

    while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) {
      pairs.push([a0, b0])
      a0 += 1
      b0 += 1
    }

    while (a0 < a1 && b0 < b1 && a[a1 - 1] === b[b1 - 1]) {
      a1 -= 1
      b1 -= 1
      pairs.push([a1, b1])
    }

    if (a0 === a1 || b0 === b1) {
      continue
    }

    const anchors = findAnchors(a, b, [a0, a1, b0, b1])

    if (anchors.length > 0) {
      let [previousA, previousB] = [a0, b0]

      anchors.forEach(([ai, bi]) => {
        pairs.push([ai, bi])
        stack.push([previousA, ai, previousB, bi])
        previousA = ai + 1
        previousB = bi + 1
      })
      stack.push([previousA, a1, previousB, b1])
    } else if ((a1 - a0) * (b1 - b0) <= MAX_CELLS) {
      pairs.push(...compareExactly(a, b, [a0, a1, b0, b1]))
    }
  }

  pairs.sort((x, y) => x[0] - y[0])

  const parts: DiffPart[] = []
  let [ai, bi] = [0, 0]

  const addGap = (toA: number, toB: number) => {
    if (ai < toA) {
      parts.push({ type: 'delete', from: [ai, toA], to: [bi, bi] })
    }

    if (bi < toB) {
      parts.push({ type: 'insert', from: [toA, toA], to: [bi, toB] })
    }
  }

  for (const [pairA, pairB] of pairs) {
    addGap(pairA, pairB)

    const last = parts.at(-1)

    if (last?.type === 'equal' && last.from[1] === pairA && last.to[1] === pairB) {
      last.from[1] += 1
      last.to[1] += 1
    } else {
      parts.push({ type: 'equal', from: [pairA, pairA + 1], to: [pairB, pairB + 1] })
    }

    ai = pairA + 1
    bi = pairB + 1
  }

  addGap(a.length, b.length)

  return parts
}
