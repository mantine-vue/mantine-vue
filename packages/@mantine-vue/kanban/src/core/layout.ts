import type { MantineColor } from '@mantine-vue/core'
import type { KanbanCard, KanbanColumn, KanbanGrouping, KanbanSwimlane } from '../types'
import { getColumnKeyMap, getSubtreeIds } from './operations'
import { isSameArray } from './utils'

/** Separates the parts of a cell key. Not a character that ids contain. */
const KEY_SEPARATOR = '\u0000'

/** Id of the only lane of a board without swimlanes. */
export const ROOT_LANE_ID = '__root__'

/** Id of the lane of cards that belong to no swimlane. */
export const UNASSIGNED_LANE_ID = '__none__'

export const getCellKey = (laneId: string, columnId: string) =>
  `${laneId}${KEY_SEPARATOR}${columnId}`

/** Column as it is drawn: a column that holds cards, or a collapsed group of columns. */
export interface KanbanColumnTrack {
  id: string
  column: KanbanColumn

  /** Leaf columns behind the track. More than one for a collapsed group. */
  columnIds: string[]
  collapsed: boolean
  isGroup: boolean
}

/** One cell of the header. Groups span their columns, columns span the remaining rows. */
export interface KanbanHeaderCell {
  column: KanbanColumn
  row: number
  rowSpan: number
  start: number
  span: number
  isGroup: boolean
  collapsed: boolean

  /** Ids of the columns with the same parent, in display order. */
  siblingIds: string[]
}

export interface KanbanColumnLayout {
  tracks: KanbanColumnTrack[]
  header: KanbanHeaderCell[]

  /** Rows of the header. */
  depth: number

  /** Every column that can hold cards, including hidden and collapsed ones. */
  leaves: KanbanColumn[]

  /** Track that shows a value of `card.columnId`. */
  trackByKey: Map<string, string>
}

export function createColumnLayout(
  columns: readonly KanbanColumn[],
  collapsed: ReadonlySet<string>,
  hidden: ReadonlySet<string>,
): KanbanColumnLayout {
  const ids = new Set(columns.map((column) => column.id))
  const children = new Map<string | null, KanbanColumn[]>()

  columns.forEach((column) => {
    // A column with an unknown parent is shown at the top level instead of disappearing.
    const parentId =
      column.parentId &&
      ids.has(column.parentId) &&
      !getSubtreeIds(columns, column.id).has(column.parentId)
        ? column.parentId
        : null
    const siblings = children.get(parentId)

    if (siblings) {
      siblings.push(column)
    } else {
      children.set(parentId, [column])
    }
  })

  const tracks: KanbanColumnTrack[] = []
  const header: KanbanHeaderCell[] = []
  const leaves: KanbanColumn[] = []
  const trackByColumn = new Map<string, string>()

  const collectLeaves = (column: KanbanColumn): KanbanColumn[] => {
    const nested = children.get(column.id)

    return nested ? nested.flatMap(collectLeaves) : [column]
  }

  const isVisible = (column: KanbanColumn): boolean =>
    !hidden.has(column.id) &&
    (!children.has(column.id) || children.get(column.id)!.some((child) => isVisible(child)))

  function addTrack(column: KanbanColumn, isGroup: boolean, isCollapsed: boolean) {
    const columnIds = collectLeaves(column).map((leaf) => leaf.id)

    columnIds.forEach((id) => trackByColumn.set(id, column.id))
    tracks.push({ id: column.id, column, columnIds, collapsed: isCollapsed, isGroup })
  }

  function visit(siblings: KanbanColumn[], row: number): number {
    const visible = siblings.filter(isVisible)
    const siblingIds = visible.map((column) => column.id)
    let deepest = row

    visible.forEach((column) => {
      const nested = children.get(column.id)
      const isCollapsed = collapsed.has(column.id)
      const start = tracks.length
      const cell: KanbanHeaderCell = {
        column,
        row,
        rowSpan: 1,
        start,
        span: 1,
        isGroup: !!nested,
        collapsed: isCollapsed,
        siblingIds,
      }

      header.push(cell)

      if (nested && !isCollapsed) {
        deepest = Math.max(deepest, visit(nested, row + 1))
        cell.span = tracks.length - start
      } else {
        // Marks a cell that reaches down to the cards, resolved once the depth is known.
        cell.rowSpan = 0
        addTrack(column, !!nested, isCollapsed)
      }
    })

    return deepest
  }

  const roots = children.get(null) ?? []
  const depth = roots.length > 0 ? visit(roots, 0) + 1 : 1

  roots.forEach((column) => leaves.push(...collectLeaves(column)))
  header.forEach((cell) => {
    if (cell.rowSpan === 0) {
      cell.rowSpan = depth - cell.row
    }
  })

  const trackByKey = new Map<string, string>()

  getColumnKeyMap(columns).forEach((column, key) => {
    const track = trackByColumn.get(column.id)

    if (track) {
      trackByKey.set(key, track)
    }
  })

  return { tracks, header, depth, leaves, trackByKey }
}

/** One step of the path to a generated lane. */
export interface KanbanGroupStep {
  groupingId: string
  key: string | null
}

/** Swimlane, group of cards, or the single lane of a board without either. */
export interface KanbanLane {
  id: string
  title: string
  depth: number
  parentId: string | null

  /** Whether the lane holds cards. Outer lanes only have a header. */
  isLeaf: boolean
  collapsed: boolean
  color?: MantineColor
  swimlane?: KanbanSwimlane

  /** Groups the lane stands for, outermost first. Empty for swimlanes. */
  path: KanbanGroupStep[]

  /** Lanes with the same parent, in display order. */
  siblingIds: string[]
}

export interface KanbanLaneLayout<TData> {
  /** Lanes in display order, without the ones inside of a collapsed lane. */
  lanes: KanbanLane[]

  /** Whether the board has lane headers. */
  hasLanes: boolean

  /** Lane that holds a card, whether or not it is visible. */
  getLaneId: (card: KanbanCard<TData>) => string

  /** Leaf lanes below a lane, or the lane itself. */
  getLeafIds: (laneId: string) => string[]

  /** Every lane, including the hidden ones. */
  byId: Map<string, KanbanLane>
}

export interface KanbanLaneOptions<TData> {
  swimlanes: readonly KanbanSwimlane[]
  groupings: readonly KanbanGrouping<TData>[]
  cards: readonly KanbanCard<TData>[]
  collapsed: ReadonlySet<string>
  unassignedTitle: string
}

const ROOT_LANE: KanbanLane = {
  id: ROOT_LANE_ID,
  title: '',
  depth: 0,
  parentId: null,
  isLeaf: true,
  collapsed: false,
  path: [],
  siblingIds: [ROOT_LANE_ID],
}

/** Id of the generated lane that a card belongs to. */
export const getGroupId = <TData>(
  card: KanbanCard<TData>,
  groupings: readonly KanbanGrouping<TData>[],
) =>
  toGroupId(
    groupings.map((grouping) => ({ groupingId: grouping.id, key: grouping.getKey(card) ?? null })),
  )

const toGroupId = (path: readonly KanbanGroupStep[]) =>
  path.map(({ groupingId, key }) => `${groupingId}:${key === null ? '' : key}`).join(KEY_SEPARATOR)

export function createLaneLayout<TData>(
  options: KanbanLaneOptions<TData>,
): KanbanLaneLayout<TData> {
  const { swimlanes, groupings, cards, collapsed, unassignedTitle } = options

  const byId = new Map<string, KanbanLane>()
  const childIds = new Map<string | null, string[]>()

  function add(lane: Omit<KanbanLane, 'siblingIds' | 'isLeaf' | 'collapsed'>) {
    const siblingIds = childIds.get(lane.parentId) ?? []

    childIds.set(lane.parentId, siblingIds)
    siblingIds.push(lane.id)
    byId.set(lane.id, { ...lane, siblingIds, isLeaf: true, collapsed: collapsed.has(lane.id) })
  }

  function finish(getLaneId: (card: KanbanCard<TData>) => string): KanbanLaneLayout<TData> {
    const lanes: KanbanLane[] = []

    byId.forEach((lane) => {
      lane.isLeaf = !childIds.has(lane.id)
    })

    const visit = (ids: string[] | undefined) =>
      ids?.forEach((id) => {
        const lane = byId.get(id)!

        lanes.push(lane)

        if (!lane.collapsed) {
          visit(childIds.get(id))
        }
      })

    visit(childIds.get(null))

    const getLeafIds = (id: string): string[] =>
      childIds.has(id) ? childIds.get(id)!.flatMap(getLeafIds) : [id]

    return { lanes, hasLanes: true, getLaneId, getLeafIds, byId }
  }

  if (groupings.length > 0) {
    const laneByCard = new Map<string, string>()

    /** Groups nested at a level of the path, in display order. */
    const visitGroup = (
      items: readonly KanbanCard<TData>[],
      path: KanbanGroupStep[],
      parentId: string | null,
    ) => {
      const grouping = groupings[path.length]

      if (!grouping) {
        items.forEach((card) => laneByCard.set(card.id, parentId!))
        return
      }

      const groups = new Map<string | null, KanbanCard<TData>[]>()

      grouping.keys?.forEach((key) => groups.set(key, []))
      items.forEach((card) => {
        const key = grouping.getKey(card) ?? null
        const group = groups.get(key)

        if (group) {
          group.push(card)
        } else {
          groups.set(key, [card])
        }
      })

      // Cards without a value come last, unless the grouping lists them somewhere else.
      const entries = [...groups]

      if (grouping.compare) {
        entries.sort((a, b) => grouping.compare!(a[0], b[0]))
      } else if (!grouping.keys?.includes(null)) {
        entries.sort((a, b) => Number(a[0] === null) - Number(b[0] === null))
      }

      entries.forEach(([key, group]) => {
        const nextPath = [...path, { groupingId: grouping.id, key }]
        const id = toGroupId(nextPath)

        add({
          id,
          title: grouping.getTitle?.(key) ?? key ?? unassignedTitle,
          color: grouping.getColor?.(key),
          depth: path.length,
          parentId,
          path: nextPath,
        })
        visitGroup(group, nextPath, id)
      })
    }

    visitGroup(cards, [], null)

    return finish((card) => laneByCard.get(card.id) ?? UNASSIGNED_LANE_ID)
  }

  if (swimlanes.length === 0) {
    return {
      lanes: [ROOT_LANE],
      hasLanes: false,
      getLaneId: () => ROOT_LANE_ID,
      getLeafIds: (id) => [id],
      byId: new Map([[ROOT_LANE_ID, ROOT_LANE]]),
    }
  }

  const known = new Map(swimlanes.map((swimlane) => [swimlane.id, swimlane]))
  const children = new Map<string | null, KanbanSwimlane[]>()

  swimlanes.forEach((swimlane) => {
    const parentId =
      swimlane.parentId &&
      known.has(swimlane.parentId) &&
      !getSubtreeIds(swimlanes, swimlane.id).has(swimlane.parentId)
        ? swimlane.parentId
        : null
    const siblings = children.get(parentId)

    if (siblings) {
      siblings.push(swimlane)
    } else {
      children.set(parentId, [swimlane])
    }
  })

  const visitSwimlanes = (parentId: string | null, depth: number) =>
    children.get(parentId)?.forEach((swimlane) => {
      add({
        id: swimlane.id,
        title: swimlane.title,
        color: swimlane.color,
        depth,
        parentId,
        swimlane,
        path: [],
      })
      visitSwimlanes(swimlane.id, depth + 1)
    })

  visitSwimlanes(null, 0)

  // Only leaves hold cards. Everything else ends up in the lane of unassigned cards.
  const isAssigned = (card: KanbanCard<TData>) =>
    !!card.swimlaneId && known.has(card.swimlaneId) && !children.has(card.swimlaneId)

  if (cards.some((card) => !isAssigned(card))) {
    add({ id: UNASSIGNED_LANE_ID, title: unassignedTitle, depth: 0, parentId: null, path: [] })
  }

  return finish((card) => (isAssigned(card) ? card.swimlaneId! : UNASSIGNED_LANE_ID))
}

/** Keeps the objects of lanes that did not change, so that they do not render again. */
export function reuseLanes<TData>(
  layout: KanbanLaneLayout<TData>,
  previous: KanbanLaneLayout<TData> | undefined,
): KanbanLaneLayout<TData> {
  if (!previous) {
    return layout
  }

  const reuse = (lane: KanbanLane) => {
    const before = previous.byId.get(lane.id)

    return before &&
      before.title === lane.title &&
      before.color === lane.color &&
      before.depth === lane.depth &&
      before.parentId === lane.parentId &&
      before.isLeaf === lane.isLeaf &&
      before.collapsed === lane.collapsed &&
      before.swimlane === lane.swimlane &&
      isSameArray(before.siblingIds, lane.siblingIds)
      ? before
      : lane
  }

  const lanes = layout.lanes.map(reuse)

  return {
    ...layout,
    lanes: isSameArray(lanes, previous.lanes) ? previous.lanes : lanes,
    byId: new Map([...layout.byId].map(([id, lane]) => [id, reuse(lane)])),
  }
}

export interface KanbanCells<TData> {
  /** Cards by cell key, in display order. Cells without cards are left out. */
  cells: Map<string, KanbanCard<TData>[]>

  /** Cards by column track. */
  columns: Map<string, KanbanCard<TData>[]>

  /** Cards by leaf lane. */
  lanes: Map<string, KanbanCard<TData>[]>
}

/**
 * Distributes cards over the cells of the board.
 *
 * Passing the previous result keeps the arrays of cells whose cards did not change, so that a
 * change to one card renders one cell and not the whole board.
 */
export function createCells<TData>(
  cards: readonly KanbanCard<TData>[],
  trackByKey: ReadonlyMap<string, string>,
  getLaneId: (card: KanbanCard<TData>) => string,
  previous?: KanbanCells<TData>,
): KanbanCells<TData> {
  const result: KanbanCells<TData> = { cells: new Map(), columns: new Map(), lanes: new Map() }

  const push = (map: Map<string, KanbanCard<TData>[]>, key: string, card: KanbanCard<TData>) => {
    const list = map.get(key)

    if (list) {
      list.push(card)
    } else {
      map.set(key, [card])
    }
  }

  for (const card of cards) {
    const trackId = trackByKey.get(card.columnId)

    if (trackId !== undefined) {
      const laneId = getLaneId(card)

      push(result.cells, getCellKey(laneId, trackId), card)
      push(result.columns, trackId, card)
      push(result.lanes, laneId, card)
    }
  }

  if (previous) {
    ;(['cells', 'columns', 'lanes'] as const).forEach((name) =>
      result[name].forEach((list, key) => {
        const before = previous[name].get(key)

        if (before && isSameArray(before, list)) {
          result[name].set(key, before)
        }
      }),
    )
  }

  return result
}
