import { formatDate } from '../core/date'
import { calculateSchedule } from '../core/engine'
import { completeDataset } from '../core/operations'
import { applyChangeSet } from '../core/patch'
import type {
  GanttAdapter,
  GanttChangeSet,
  GanttData,
  GanttDataset,
  GanttPresence,
  GanttProject,
  GanttRemoteEvent,
} from '../types'

export interface GanttMemoryAdapterOptions<TData = GanttData> {
  data?: Partial<GanttDataset<TData>>

  /** Settings of the project, for the dates that are delivered with `lazy`. */
  project?: Partial<GanttProject>

  /** Time in ms every request takes. @default 0 */
  latency?: number

  /** Whether children of tasks are only delivered when a task is expanded. @default false */
  lazy?: boolean

  /** Throw to try out what happens when saving fails. */
  onPersist?: (changes: GanttChangeSet) => void | Promise<void>
}

export interface GanttMemoryAdapter<TData = GanttData> extends Required<GanttAdapter<TData>> {
  /** Plan as it is stored. */
  getData: () => GanttDataset<TData>

  /** Makes a change as if somebody else did. Every connected chart receives it. */
  emit: (event: GanttRemoteEvent<TData>) => void
}

/** Backend in the memory of the page, for demos, tests and prototypes. */
export function createGanttMemoryAdapter<TData = GanttData>(
  options: GanttMemoryAdapterOptions<TData> = {},
): GanttMemoryAdapter<TData> {
  const { latency = 0, lazy = false, onPersist } = options
  const listeners = new Set<(event: GanttRemoteEvent<TData>) => void>()
  let data = completeDataset(options.data ?? {})
  let presence: GanttPresence[] = []

  const wait = (signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, latency)

      signal?.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(signal.reason)
      })
    })

  /** Tasks of one level, with a note about what is below them. */
  function getLevel(parentId: string | null): Partial<GanttDataset<TData>> {
    const { tasks: schedule } = calculateSchedule(data, { project: options.project })
    const tasks = data.tasks
      .filter((task) => (task.parentId ?? null) === parentId)
      .map((task) => {
        const { isSummary, scheduled, ...calculated } = schedule.get(task.id)!
        const start = scheduled ? formatDate(calculated.start) : task.start
        const end = scheduled ? formatDate(calculated.end) : task.end

        return isSummary
          ? { ...task, start, end, hasChildren: true, progress: calculated.progress }
          : // The predecessors may not be part of the answer, so the date has to be.
            { ...task, start }
      })
    const ids = new Set(tasks.map(({ id }) => id))

    return {
      tasks,
      dependencies: data.dependencies.filter(({ from, to }) => ids.has(from) || ids.has(to)),
      assignments: data.assignments.filter(({ taskId }) => ids.has(taskId)),
    }
  }

  return {
    async load({ signal }) {
      await wait(signal)

      return lazy ? { ...data, ...getLevel(null) } : data
    },
    async loadChildren(parentId, { signal }) {
      await wait(signal)

      return getLevel(parentId)
    },
    async persist(changes) {
      await wait()
      await onPersist?.(changes)
      data = applyChangeSet(data, changes)
    },
    subscribe(listener) {
      listeners.add(listener)

      if (presence.length > 0) {
        listener({ type: 'presence', presence })
      }

      return () => {
        listeners.delete(listener)
      }
    },
    updatePresence() {},
    getData: () => data,
    emit(event) {
      if (event.type === 'changes') {
        data = applyChangeSet(data, event.changes)
      } else if (event.type === 'replace') {
        data = { ...data, ...event.data }
      } else if (event.type === 'presence') {
        presence = event.presence
      }

      listeners.forEach((listener) => listener(event))
    },
  }
}
