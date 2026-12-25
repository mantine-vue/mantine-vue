import type { GanttEffortMode } from '../types'

export interface GanttEffortState {
  /** Working hours of the task. */
  duration: number

  /** Working hours of all resources. */
  effort: number

  /** Sum of the assigned units in percent. */
  units: number
}

/**
 * Recalculates the third value of `effort = duration × units` after one of them was changed.
 *
 * The mode of the task decides which value stays as it is.
 */
export function resolveEffort(
  mode: GanttEffortMode,
  before: GanttEffortState,
  changes: Partial<GanttEffortState>,
): GanttEffortState {
  const next = { ...before, ...changes }

  // Without resources there is nothing to balance.
  if (next.units <= 0) {
    return next
  }

  const getEffort = () => (next.duration * next.units) / 100
  const getDuration = () => (next.effort * 100) / next.units
  const getUnits = () => (next.duration > 0 ? (next.effort * 100) / next.duration : next.units)

  if (mode === 'fixed-effort') {
    if (changes.duration !== undefined) {
      return { ...next, units: getUnits() }
    }

    return { ...next, duration: getDuration() }
  }

  if (mode === 'fixed-units') {
    return changes.effort !== undefined
      ? { ...next, duration: getDuration() }
      : { ...next, effort: getEffort() }
  }

  return changes.effort !== undefined
    ? { ...next, units: getUnits() }
    : { ...next, effort: getEffort() }
}
