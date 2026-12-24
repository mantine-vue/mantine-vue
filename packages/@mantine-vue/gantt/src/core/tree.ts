import type { GanttTask } from '../types'

export interface GanttTree<TData = any> {
  byId: ReadonlyMap<string, GanttTask<TData>>

  /** Children in display order. Tasks of the top level are stored under `null`. */
  children: ReadonlyMap<string | null, readonly GanttTask<TData>[]>

  /** Valid parent of a task. A missing or circular parent is treated as none. */
  parents: ReadonlyMap<string, string | null>

  /** Work breakdown structure codes such as `1.2.3`. */
  wbs: ReadonlyMap<string, string>
  levels: ReadonlyMap<string, number>

  /** All tasks, parents in front of their children. */
  ordered: readonly GanttTask<TData>[]
}

export function buildTree<TData>(tasks: readonly GanttTask<TData>[]): GanttTree<TData> {
  const byId = new Map<string, GanttTask<TData>>()
  const children = new Map<string | null, GanttTask<TData>[]>()
  const parents = new Map<string, string | null>()
  const wbs = new Map<string, string>()
  const levels = new Map<string, number>()
  const ordered: GanttTask<TData>[] = []

  tasks.forEach((task) => byId.set(task.id, task))

  const add = (parentId: string | null, task: GanttTask<TData>) => {
    const siblings = children.get(parentId)

    parents.set(task.id, parentId)

    if (siblings) {
      siblings.push(task)
    } else {
      children.set(parentId, [task])
    }
  }

  byId.forEach((task) => {
    add(task.parentId && byId.has(task.parentId) ? task.parentId : null, task)
  })

  const visit = (parentId: string | null, prefix: string, level: number) => {
    // An explicit stack, since a plan may be nested deeper than the call stack allows.
    const stack = [{ list: children.get(parentId) ?? [], index: 0, prefix, level }]

    while (stack.length > 0) {
      const frame = stack.at(-1)!
      const task = frame.list[frame.index]

      if (!task) {
        stack.pop()
        continue
      }

      frame.index += 1

      const code = `${frame.prefix}${frame.index}`

      wbs.set(task.id, code)
      levels.set(task.id, frame.level)
      ordered.push(task)

      const nested = children.get(task.id)

      if (nested) {
        stack.push({ list: nested, index: 0, prefix: `${code}.`, level: frame.level + 1 })
      }
    }
  }

  visit(null, '', 0)

  // Tasks that are their own ancestors are not reachable from the top level.
  if (ordered.length < byId.size) {
    byId.forEach((task) => {
      if (!wbs.has(task.id)) {
        const parentId = parents.get(task.id)!
        const siblings = children.get(parentId)!

        siblings.splice(siblings.indexOf(task), 1)
        add(null, task)

        const root = children.get(null)!
        const code = `${root.length}`

        wbs.set(task.id, code)
        levels.set(task.id, 0)
        ordered.push(task)
        visit(task.id, `${code}.`, 1)
      }
    })
  }

  return { byId, children, parents, wbs, levels, ordered }
}

/** Ids of tasks and everything below them. */
export function getSubtreeIds(tree: GanttTree, ids: readonly string[]): Set<string> {
  const result = new Set<string>()
  const stack = [...ids]

  while (stack.length > 0) {
    const id = stack.pop()!

    if (!result.has(id) && tree.byId.has(id)) {
      result.add(id)
      tree.children.get(id)?.forEach((child) => stack.push(child.id))
    }
  }

  return result
}

export function getAncestorIds(tree: GanttTree, id: string): string[] {
  const result: string[] = []
  let parentId = tree.parents.get(id)

  while (parentId) {
    result.push(parentId)
    parentId = tree.parents.get(parentId)
  }

  return result
}

/** Ids without those whose ancestor is part of the list as well, in display order. */
export function getTopmostIds(tree: GanttTree, ids: readonly string[]): string[] {
  const selected = new Set(ids)

  return tree.ordered.flatMap(({ id }) =>
    selected.has(id) && !getAncestorIds(tree, id).some((parentId) => selected.has(parentId))
      ? [id]
      : [],
  )
}

/** Turns nested tasks into the flat list the chart works with. */
export function flattenTasks<T extends { id: string; children?: T[] }>(
  tasks: readonly T[],
  parentId: string | null = null,
): (Omit<T, 'children'> & { parentId: string | null })[] {
  return tasks.flatMap(({ children, ...task }) => [
    { ...task, parentId },
    ...flattenTasks(children ?? [], task.id),
  ])
}
