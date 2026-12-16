import type { TreeNodeData } from '../Tree'

/**
 * Layout constants and pure tree helpers for `TreeSelect`.
 *
 * Kept apart from the components: the filtering and lookup rules are independent of Vue and
 * are shared by the field and the option rows. Flattening and checked-state rules live in
 * `flatten-tree-select-data` and `get-checked-values-by-strategy`.
 */

/** Horizontal indent added per nesting level, in px. */
export const LEVEL_OFFSET = 20
/** Padding of a root level option, in px. */
export const BASE_PADDING = 8
/** Gap between the connector lines and the option content, in px. */
export const LINE_CONTENT_GAP = 5
/** Space a leaf reserves where a parent would show its chevron, in px. */
export const OPTION_GAP = 6

export function allValues(data: TreeNodeData[]): string[] {
  return data.flatMap((node) => [node.value, ...allValues(node.children ?? [])])
}

export function filterData(
  data: TreeNodeData[],
  query: string,
  filter?: (query: string, node: TreeNodeData) => boolean,
): TreeNodeData[] {
  const q = query.trim().toLowerCase()
  return data.flatMap((node) => {
    const children = filterData(node.children ?? [], query, filter)
    const match = filter ? filter(query, node) : String(node.label).toLowerCase().includes(q)
    return match || children.length ? [{ ...node, children }] : []
  })
}

export function buildLookup(data: TreeNodeData[]): Record<string, TreeNodeData> {
  const map: Record<string, TreeNodeData> = {}
  function walk(nodes: TreeNodeData[]) {
    for (const node of nodes) {
      map[node.value] = node
      if (node.children) walk(node.children)
    }
  }
  walk(data)
  return map
}
