import type { KanbanAggregation, KanbanAggregationResult, KanbanCard, KanbanLimit } from '../types'
import { getFieldValue } from './utils'

/** Computes one aggregation over a list of cards. An empty list gives `0`. */
export function aggregateCards<TData>(
  cards: readonly KanbanCard<TData>[],
  aggregation: KanbanAggregation<TData>,
): KanbanAggregationResult {
  const { id, label, type = 'sum', field, format } = aggregation

  const result = (value: number): KanbanAggregationResult => ({
    id,
    label,
    value,
    formatted: format ? format(value) : value.toLocaleString(),
  })

  if (typeof type === 'function') {
    return result(type([...cards]))
  }

  if (type === 'count') {
    return result(cards.length)
  }

  const values = cards.flatMap((card) => {
    const value =
      typeof field === 'function' ? field(card) : getFieldValue(card, field ?? 'data.value')
    const number = value === null || value === undefined || value === '' ? NaN : Number(value)

    return Number.isFinite(number) ? [number] : []
  })

  if (values.length === 0) {
    return result(0)
  }

  // Not `Math.min(...values)`, which exceeds the argument limit of engines on large columns.
  switch (type) {
    case 'min':
      return result(values.reduce((a, b) => Math.min(a, b)))
    case 'max':
      return result(values.reduce((a, b) => Math.max(a, b)))
    case 'average':
      return result(values.reduce((a, b) => a + b, 0) / values.length)
    default:
      return result(values.reduce((a, b) => a + b, 0))
  }
}

export type KanbanLimitState = 'ok' | 'reached' | 'above' | 'below'

export interface KanbanLimitStatus {
  state: KanbanLimitState
  count: number
  min?: number
  max?: number
}

export function getLimitStatus(limit: KanbanLimit | undefined, count: number): KanbanLimitStatus {
  const { min, max } = limit ?? {}
  let state: KanbanLimitState = 'ok'

  if (max !== undefined && count > max) {
    state = 'above'
  } else if (min !== undefined && count < min) {
    state = 'below'
  } else if (max !== undefined && count === max) {
    state = 'reached'
  }

  return { state, count, min, max }
}

export const measureCards = (limit: KanbanLimit | undefined, cards: readonly KanbanCard<any>[]) =>
  limit?.measure ? limit.measure([...cards]) : cards.length
