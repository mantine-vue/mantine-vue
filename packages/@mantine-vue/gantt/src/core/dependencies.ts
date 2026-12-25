import type { GanttDependency, GanttDependencyType, GanttTimeUnit } from '../types'
import { parseDuration, UNIT_SUFFIX } from './date'

const PATTERN = /^\s*([\w.-]+?)\s*(FS|SS|FF|SF)?\s*(?:([+-]\s*\d+(?:\.\d+)?)\s*(e?)([a-z]*))?\s*$/i

export interface ParsedDependency {
  /** Id or work breakdown structure code. */
  key: string
  type: GanttDependencyType
  lag: number
  lagUnit: GanttTimeUnit
  lagElapsed: boolean
}

/**
 * Reads the notation of project management software: `3`, `1.2FS+2d`, `4SS-1w`, or `7FS+28ed` for
 * elapsed days. Entries are separated by a comma or semicolon. Returns `null` for invalid input.
 */
export function parseDependencies(text: string): ParsedDependency[] | null {
  const result: ParsedDependency[] = []

  for (const part of text.split(/[;,]/)) {
    if (part.trim() === '') {
      continue
    }

    const match = PATTERN.exec(part)

    if (!match) {
      return null
    }

    const [, key, type = 'FS', lag, elapsed, unit] = match
    const duration = lag ? parseDuration(`${lag.replace(/\s/g, '')}${unit || 'd'}`) : null

    if (lag && !duration) {
      return null
    }

    result.push({
      key,
      type: type.toUpperCase() as GanttDependencyType,
      lag: duration?.value ?? 0,
      lagUnit: duration?.unit ?? 'day',
      lagElapsed: !!elapsed,
    })
  }

  return result
}

/** `1.2SS+3d`. Finish to start without a lag is written as the key alone. */
export function formatDependency(
  { type = 'FS', lag = 0, lagUnit = 'day', lagElapsed }: Partial<GanttDependency>,
  key: string,
): string {
  if (lag === 0) {
    return type === 'FS' ? key : `${key}${type}`
  }

  return `${key}${type}${lag > 0 ? '+' : ''}${lag}${lagElapsed ? 'e' : ''}${UNIT_SUFFIX[lagUnit]}`
}
