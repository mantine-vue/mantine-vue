import type { GanttDataset } from '../../types'
import { completeDataset } from '../operations'
import { COLLECTIONS } from '../patch'

const VERSION = 1

/** Complete plan as text, for backups and to move it to another chart. */
export function serializeGantt(data: GanttDataset<any>): string {
  return JSON.stringify({ version: VERSION, ...data }, null, 2)
}

/** Reads a plan and checks its structure. */
export function parseGantt<TData = any>(source: string): GanttDataset<TData> {
  const value: unknown = JSON.parse(source)

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('The file does not contain a plan')
  }

  const { version = VERSION, ...content } = value as Record<string, unknown>

  if (typeof version !== 'number' || version > VERSION) {
    throw new Error(`Version ${String(version)} is not supported`)
  }

  COLLECTIONS.forEach((name) => {
    const items = content[name]

    if (items === undefined) {
      return
    }

    const isValid =
      Array.isArray(items) &&
      items.every(
        (item) => typeof item === 'object' && item !== null && typeof item.id === 'string',
      )

    if (!isValid) {
      throw new Error(`${name} has to be a list of objects with an id`)
    }

    if (new Set(items.map(({ id }) => id)).size < items.length) {
      throw new Error(`${name} contains an id more than once`)
    }
  })

  if (!Array.isArray(content.tasks) || content.tasks.some(({ name }) => typeof name !== 'string')) {
    throw new Error('Every task needs a name')
  }

  return completeDataset(content as Partial<GanttDataset<TData>>)
}
