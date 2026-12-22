import type { Component } from 'vue'
import type { KanbanController } from './composables/use-kanban'
import { downloadText } from './core/transfer'
import type { KanbanIconName } from './icons/icon-paths'
import type { KanbanLabels } from './labels'
import type { KanbanCard, KanbanColumn, KanbanSwimlane } from './types'

/** Operations of the interface an action can trigger, on top of the controller. */
export interface KanbanUiActions {
  openCard: (id: string) => void

  /** Opens the form for a new card. */
  openNewCard: (location: { columnId: string; laneId?: string }) => void

  /** Edits a title in place. */
  startRename: (type: 'card' | 'column' | 'swimlane', id: string) => void

  /** Opens the inline field for a new card in a column. */
  openComposer: (location: { columnId: string; laneId: string }) => void

  /** Asks before deleting, unless `confirmDelete` is off. */
  deleteCards: (cards: KanbanCard<any>[]) => void
  deleteColumn: (column: KanbanColumn) => void
  deleteSwimlane: (swimlane: KanbanSwimlane) => void

  /** Asks for a file with a board. */
  openImport: () => void

  /** Reads a message to users of a screen reader. */
  announce: (message: string) => void
}

/** Where an action is used. */
export type KanbanActionScope = 'card' | 'selection' | 'column' | 'swimlane' | 'board'

export interface KanbanActionContext<TData = any> {
  controller: KanbanController<TData>
  labels: KanbanLabels
  ui: KanbanUiActions
  scope: KanbanActionScope

  /** Cards the action applies to. */
  cards: KanbanCard<TData>[]
  column?: KanbanColumn
  swimlane?: KanbanSwimlane
}

/** One operation of a menu, the selection bar or the keyboard. */
export interface KanbanAction<TData = any> {
  id: string
  label: string | ((context: KanbanActionContext<TData>) => string)

  /** Name of a built-in icon, or any component. */
  icon?: KanbanIconName | Component

  /** Key of `theme.colors`, used for destructive actions. */
  color?: string

  /** Keyboard hint shown next to the label. */
  shortcutLabel?: string

  /** Shows a check mark, for actions that switch something. */
  checked?: (context: KanbanActionContext<TData>) => boolean

  /** Whether the action is offered at all. Defaults to always. */
  visible?: (context: KanbanActionContext<TData>) => boolean

  /** Whether the action can run right now. Defaults to always. */
  enabled?: (context: KanbanActionContext<TData>) => boolean

  /** Actions of a submenu. */
  children?: (context: KanbanActionContext<TData>) => KanbanAction<TData>[]
  run?: (context: KanbanActionContext<TData>) => void | Promise<unknown>
}

/** An action id, an inline action, or `divider`. */
export type KanbanMenuItem = string | KanbanAction

export const DEFAULT_CARD_MENU: KanbanMenuItem[] = [
  'open',
  'rename',
  'divider',
  'moveTo',
  'moveUp',
  'moveDown',
  'moveToTop',
  'moveToBottom',
  'divider',
  'assign',
  'priority',
  'labels',
  'divider',
  'select',
  'vote',
  'duplicate',
  'lock',
  'divider',
  'delete',
]

export const DEFAULT_COLUMN_MENU: KanbanMenuItem[] = [
  'addCard',
  'renameColumn',
  'divider',
  'collapseColumn',
  'hideColumn',
  'moveColumnLeft',
  'moveColumnRight',
  'divider',
  'selectColumn',
  'deleteColumn',
]

export const DEFAULT_SWIMLANE_MENU: KanbanMenuItem[] = [
  'renameSwimlane',
  'collapseSwimlane',
  'divider',
  'moveSwimlaneUp',
  'moveSwimlaneDown',
  'divider',
  'deleteSwimlane',
]

export const DEFAULT_BOARD_MENU: KanbanMenuItem[] = [
  'refresh',
  'divider',
  'collapseAll',
  'expandAll',
  'showColumns',
  'divider',
  'exportJson',
  'exportCsv',
  'import',
]

export const DEFAULT_SELECTION_ACTIONS: KanbanMenuItem[] = [
  'moveTo',
  'assign',
  'priority',
  'labels',
  'duplicate',
  'delete',
]

/** Shortcuts by action id, in the syntax of `useHotkeys`. */
export type KanbanShortcuts = Record<string, string | string[]>

export const DEFAULT_KANBAN_SHORTCUTS: KanbanShortcuts = {
  undo: 'mod+Z',
  redo: ['mod+shift+Z', 'mod+Y'],
  rename: 'F2',
  duplicate: 'mod+D',
  delete: 'Delete',
  selectColumn: 'mod+A',
  moveUp: 'mod+shift+ArrowUp',
  moveDown: 'mod+shift+ArrowDown',
}

const isSingle = ({ cards }: KanbanActionContext) => cards.length === 1
const hasCards = ({ cards }: KanbanActionContext) => cards.length > 0
const ids = ({ cards }: KanbanActionContext) => cards.map((card) => card.id)

const canUpdate =
  (action: 'card:update' | 'card:assign' | 'card:vote', field: string) =>
  ({ controller, cards }: KanbanActionContext) =>
    cards.length > 0 &&
    cards.every(
      (card) =>
        !card.locked &&
        controller.can(action, { card, column: controller.getColumn(card.columnId), field }),
    )

const canMove = ({ controller, cards }: KanbanActionContext) =>
  cards.length > 0 &&
  cards.every(
    (card) =>
      !card.locked &&
      controller.can('card:move', { card, column: controller.getColumn(card.columnId) }),
  )

/** Position of a card within its cell. */
function getPlace({ controller, cards: [card] }: KanbanActionContext) {
  const trackId = card && controller.columnLayout.value.trackByKey.get(card.columnId)

  if (!trackId) {
    return { index: -1, count: 0 }
  }

  const list = controller.getCellCards(controller.laneLayout.value.getLaneId(card), trackId)

  return { index: list.findIndex((item) => item.id === card.id), count: list.length }
}

const createShift = (
  id: string,
  label: 'moveUp' | 'moveDown' | 'moveToTop' | 'moveToBottom',
  icon: KanbanIconName,
  direction: 'up' | 'down' | 'top' | 'bottom',
  shortcutLabel?: string,
): KanbanAction => ({
  id,
  label: ({ labels }) => labels[label],
  icon,
  shortcutLabel,
  visible: (context) =>
    isSingle(context) && canMove(context) && context.controller.isManualOrder.value,
  enabled: (context) => {
    const { index, count } = getPlace(context)

    return direction === 'up' || direction === 'top' ? index > 0 : index >= 0 && index < count - 1
  },
  run: async (context) => {
    const { controller, cards, labels, ui } = context
    const { ok } = await controller.shiftCard(cards[0].id, direction)

    if (ok) {
      const { index, count } = getPlace(context)
      const column = controller.getColumn(cards[0].columnId)?.title ?? ''

      ui.announce(labels.announceMove(cards[0].title, index + 1, count, column))
    }
  },
})

/** Neighbor of a column or swimlane among its siblings. */
function getSibling(
  siblingIds: readonly string[] | undefined,
  id: string | undefined,
  step: number,
) {
  const index = siblingIds?.indexOf(id ?? '') ?? -1

  return index < 0 ? undefined : siblingIds![index + step]
}

const getColumnSiblings = ({ controller, column }: KanbanActionContext) =>
  controller.columnLayout.value.header.find((cell) => cell.column.id === column?.id)?.siblingIds

const getSwimlaneSiblings = ({ controller, swimlane }: KanbanActionContext) =>
  controller.laneLayout.value.byId
    .get(swimlane?.id ?? '')
    ?.siblingIds.filter((id) => controller.laneLayout.value.byId.get(id)?.swimlane)

/** Moves something next to its neighbor. `step` is `-1` for before and `1` for behind it. */
const createEntityMove = (
  type: 'column' | 'swimlane',
  id: string,
  label: 'moveLeft' | 'moveRight' | 'moveUp' | 'moveDown',
  icon: KanbanIconName,
  step: -1 | 1,
): KanbanAction => {
  const getSiblings = type === 'column' ? getColumnSiblings : getSwimlaneSiblings

  return {
    id,
    label: ({ labels }) => labels[label],
    icon,
    visible: (context) => {
      const entity = context[type]

      return (
        !!entity &&
        !entity.locked &&
        context.controller.can(`${type}:move`, { [type]: entity }) &&
        (getSiblings(context)?.length ?? 0) > 1
      )
    },
    enabled: (context) => !!getSibling(getSiblings(context), context[type]?.id, step),
    run: (context) => {
      const { controller } = context
      const entity = context[type]!
      const siblings = getSiblings(context)
      const beforeId = getSibling(siblings, entity.id, step === -1 ? -1 : 2) ?? null

      return type === 'column'
        ? controller.moveColumn(entity.id, beforeId)
        : controller.moveSwimlane(entity.id, beforeId)
    },
  }
}

const canChange =
  (type: 'column' | 'swimlane', action: 'update' | 'delete') => (context: KanbanActionContext) => {
    const entity = context[type]

    return (
      !!entity && !entity.locked && context.controller.can(`${type}:${action}`, { [type]: entity })
    )
  }

/** Every built-in action. What is visible follows permissions and state. */
export const BUILT_IN_KANBAN_ACTIONS: KanbanAction[] = [
  {
    id: 'open',
    label: ({ labels }) => labels.open,
    icon: 'open',
    shortcutLabel: 'Enter',
    visible: isSingle,
    run: ({ ui, cards }) => ui.openCard(cards[0].id),
  },
  {
    id: 'rename',
    label: ({ labels }) => labels.rename,
    icon: 'pencil',
    shortcutLabel: 'F2',
    visible: (context) => isSingle(context) && canUpdate('card:update', 'title')(context),
    run: ({ ui, cards }) => ui.startRename('card', cards[0].id),
  },
  {
    id: 'moveTo',
    label: ({ labels }) => labels.moveTo,
    icon: 'arrowRight',
    visible: canMove,
    children: (context) => {
      const { controller, cards } = context

      return controller.columnLayout.value.leaves.map((column) => ({
        id: `moveTo:${column.id}`,
        label: column.title,
        checked: () => cards.every((card) => controller.getColumn(card.columnId)?.id === column.id),
        enabled: () => controller.checkMove(ids(context), { columnId: column.id }) === null,
        run: async () => {
          const { ok } = await controller.moveCards(ids(context), { columnId: column.id })

          if (ok) {
            const { labels, ui } = context
            const subject = cards.length === 1 ? cards[0].title : labels.cardCount(cards.length)

            ui.announce(labels.announceMoved(subject, column.title))
          }
        },
      }))
    },
  },
  createShift('moveUp', 'moveUp', 'arrowUp', 'up', 'Ctrl+Shift+↑'),
  createShift('moveDown', 'moveDown', 'arrowDown', 'down', 'Ctrl+Shift+↓'),
  createShift('moveToTop', 'moveToTop', 'arrowTop', 'top'),
  createShift('moveToBottom', 'moveToBottom', 'arrowBottom', 'bottom'),
  {
    id: 'assign',
    label: ({ labels }) => labels.assignTo,
    icon: 'user',
    visible: (context) =>
      context.controller.users.value.length > 0 && canUpdate('card:assign', 'assigneeIds')(context),
    children: ({ controller, cards }) =>
      controller.users.value.map((user) => {
        const isAssigned = cards.every((card) => card.assigneeIds?.includes(user.id))

        return {
          id: `assign:${user.id}`,
          label: user.name,
          checked: () => isAssigned,
          run: () =>
            controller.updateCards(
              cards.map((card) => {
                const others = (card.assigneeIds ?? []).filter((id) => id !== user.id)

                return {
                  id: card.id,
                  changes: { assigneeIds: isAssigned ? others : [...others, user.id] },
                }
              }),
            ),
        }
      }),
  },
  {
    id: 'priority',
    label: ({ labels }) => labels.setPriority,
    icon: 'flag',
    visible: (context) =>
      context.controller.priorities.value.length > 0 &&
      canUpdate('card:update', 'priority')(context),
    children: ({ controller, cards, labels }) =>
      [...controller.priorities.value, { id: null, label: labels.noValue.priority }].map(
        (priority) => ({
          id: `priority:${priority.id ?? 'none'}`,
          label: priority.label,
          checked: () => cards.every((card) => (card.priority ?? null) === priority.id),
          run: () =>
            controller.updateCards(
              cards.map((card) => ({ id: card.id, changes: { priority: priority.id } })),
            ),
        }),
      ),
  },
  {
    id: 'labels',
    label: ({ labels }) => labels.setLabels,
    icon: 'tag',
    visible: (context) =>
      context.controller.labelOptions.value.length > 0 &&
      canUpdate('card:update', 'labelIds')(context),
    children: ({ controller, cards }) =>
      controller.labelOptions.value.map((label) => {
        const isSet = cards.every((card) => card.labelIds?.includes(label.id))

        return {
          id: `label:${label.id}`,
          label: label.name,
          checked: () => isSet,
          run: () =>
            controller.updateCards(
              cards.map((card) => {
                const others = (card.labelIds ?? []).filter((id) => id !== label.id)

                return {
                  id: card.id,
                  changes: { labelIds: isSet ? others : [...others, label.id] },
                }
              }),
            ),
        }
      }),
  },
  {
    id: 'select',
    label: ({ labels, controller, cards }) =>
      controller.selectedIds.value.has(cards[0]?.id) ? labels.clearSelection : labels.select,
    icon: 'select',
    shortcutLabel: 'Ctrl+Space',
    visible: hasCards,
    run: ({ controller, cards }) =>
      controller.selectedIds.value.has(cards[0].id)
        ? controller.clearSelection()
        : controller.selectCard(cards[0].id, 'toggle'),
  },
  {
    id: 'vote',
    label: ({ labels, controller, cards }) =>
      cards[0]?.votes?.includes(controller.currentUser.value?.id ?? '')
        ? labels.removeVote
        : labels.vote,
    icon: 'vote',
    visible: (context) =>
      isSingle(context) &&
      !!context.controller.currentUser.value &&
      canUpdate('card:vote', 'votes')(context),
    run: ({ controller, cards }) => controller.toggleVote(cards[0].id),
  },
  {
    id: 'duplicate',
    label: ({ labels }) => labels.duplicate,
    icon: 'copy',
    shortcutLabel: 'Ctrl+D',
    visible: ({ controller, cards }) =>
      cards.length > 0 &&
      cards.every((card) => {
        const column = controller.getColumn(card.columnId)

        return column?.allowAdd !== false && controller.can('card:create', { card, column })
      }),
    run: (context) => context.controller.duplicateCards(ids(context)),
  },
  {
    id: 'lock',
    label: ({ labels, cards }) => (cards[0]?.locked ? labels.unlock : labels.lock),
    icon: 'lock',
    visible: ({ controller, cards }) =>
      cards.length > 0 &&
      cards.every((card) => controller.can('card:update', { card, field: 'locked' })),
    run: ({ controller, cards }) => {
      const locked = !cards[0].locked

      return controller.updateCards(cards.map((card) => ({ id: card.id, changes: { locked } })))
    },
  },
  {
    id: 'delete',
    label: ({ labels }) => labels.delete,
    icon: 'trash',
    color: 'red',
    shortcutLabel: 'Del',
    visible: ({ controller, cards }) =>
      cards.length > 0 &&
      cards.every(
        (card) =>
          !card.locked &&
          controller.can('card:delete', { card, column: controller.getColumn(card.columnId) }),
      ),
    run: ({ ui, cards }) => ui.deleteCards(cards),
  },

  {
    id: 'addCard',
    label: ({ labels }) => labels.addCard,
    icon: 'plus',
    visible: ({ controller, column }) =>
      !!column &&
      column.allowAdd !== false &&
      controller.columnLayout.value.leaves.some((leaf) => leaf.id === column.id) &&
      controller.can('card:create', { column }),
    run: ({ ui, column }) => ui.openNewCard({ columnId: column!.id }),
  },
  {
    id: 'renameColumn',
    label: ({ labels }) => labels.rename,
    icon: 'pencil',
    visible: canChange('column', 'update'),
    run: ({ ui, column }) => ui.startRename('column', column!.id),
  },
  {
    id: 'collapseColumn',
    label: ({ labels, column }) => labels.collapseColumn(column?.title ?? ''),
    icon: 'collapse',
    visible: ({ column }) => !!column,
    run: ({ controller, column }) => controller.toggleColumn(column!.id),
  },
  {
    id: 'hideColumn',
    label: ({ labels }) => labels.hideColumn,
    icon: 'eyeOff',
    visible: ({ controller, column }) =>
      !!column && controller.columnLayout.value.tracks.length > 1,
    run: ({ controller, column }) => controller.toggleColumnVisibility(column!.id, false),
  },
  createEntityMove('column', 'moveColumnLeft', 'moveLeft', 'arrowLeft', -1),
  createEntityMove('column', 'moveColumnRight', 'moveRight', 'arrowRight', 1),
  {
    id: 'selectColumn',
    label: ({ labels }) => labels.selectAll,
    icon: 'select',
    visible: ({ column, controller }) =>
      !!column && controller.getColumnCards(column.id).length > 0,
    run: ({ controller, column }) => controller.selectAll(column!.id),
  },
  {
    id: 'deleteColumn',
    label: ({ labels }) => labels.delete,
    icon: 'trash',
    color: 'red',
    visible: canChange('column', 'delete'),
    run: ({ ui, column }) => ui.deleteColumn(column!),
  },

  {
    id: 'renameSwimlane',
    label: ({ labels }) => labels.rename,
    icon: 'pencil',
    visible: canChange('swimlane', 'update'),
    run: ({ ui, swimlane }) => ui.startRename('swimlane', swimlane!.id),
  },
  {
    id: 'collapseSwimlane',
    label: ({ labels, controller, swimlane }) =>
      controller.collapsedSwimlanes.value.includes(swimlane?.id ?? '')
        ? labels.expandSwimlane(swimlane?.title ?? '')
        : labels.collapseSwimlane(swimlane?.title ?? ''),
    icon: 'collapse',
    visible: ({ swimlane }) => !!swimlane,
    run: ({ controller, swimlane }) => controller.toggleSwimlane(swimlane!.id),
  },
  createEntityMove('swimlane', 'moveSwimlaneUp', 'moveUp', 'arrowUp', -1),
  createEntityMove('swimlane', 'moveSwimlaneDown', 'moveDown', 'arrowDown', 1),
  {
    id: 'deleteSwimlane',
    label: ({ labels }) => labels.delete,
    icon: 'trash',
    color: 'red',
    visible: canChange('swimlane', 'delete'),
    run: ({ ui, swimlane }) => ui.deleteSwimlane(swimlane!),
  },

  {
    id: 'undo',
    label: ({ labels }) => labels.undo,
    icon: 'undo',
    visible: ({ controller }) => !controller.readOnly.value,
    enabled: ({ controller }) => controller.canUndo.value,
    run: ({ controller }) => controller.undo(),
  },
  {
    id: 'redo',
    label: ({ labels }) => labels.redo,
    icon: 'redo',
    visible: ({ controller }) => !controller.readOnly.value,
    enabled: ({ controller }) => controller.canRedo.value,
    run: ({ controller }) => controller.redo(),
  },
  {
    id: 'refresh',
    label: ({ labels }) => labels.refresh,
    icon: 'refresh',
    // Without a backend there is nothing to load again.
    visible: ({ controller }) => controller.hasBackend.value,
    run: ({ controller }) => controller.load(),
  },
  {
    id: 'collapseAll',
    label: ({ labels }) => labels.collapseAll,
    icon: 'collapse',
    visible: ({ controller }) => controller.laneLayout.value.hasLanes,
    run: ({ controller }) => controller.toggleAllSwimlanes(true),
  },
  {
    id: 'expandAll',
    label: ({ labels }) => labels.expandAll,
    icon: 'chevronDown',
    visible: ({ controller }) => controller.laneLayout.value.hasLanes,
    enabled: ({ controller }) => controller.collapsedSwimlanes.value.length > 0,
    run: ({ controller }) => controller.toggleAllSwimlanes(false),
  },
  {
    id: 'showColumns',
    label: ({ labels }) => labels.showHiddenColumns,
    icon: 'eye',
    visible: ({ controller }) => controller.hiddenColumns.value.length > 0,
    run: ({ controller }) => {
      controller.hiddenColumns.value = []
    },
  },
  {
    id: 'exportJson',
    label: ({ labels }) => labels.exportJson,
    icon: 'download',
    visible: ({ controller }) => controller.can('board:export'),
    run: ({ controller }) => downloadText(controller.exportBoard('json'), 'board.json'),
  },
  {
    id: 'exportCsv',
    label: ({ labels }) => labels.exportCsv,
    icon: 'download',
    visible: ({ controller }) => controller.can('board:export'),
    run: ({ controller }) => downloadText(controller.exportBoard('csv'), 'cards.csv', 'text/csv'),
  },
  {
    id: 'import',
    label: ({ labels }) => labels.import,
    icon: 'upload',
    visible: ({ controller }) => controller.can('board:import'),
    run: ({ ui }) => ui.openImport(),
  },
]

export interface ResolvedKanbanAction {
  /** `null` for a divider. */
  action: KanbanAction | null
  key: string
  label: string
  enabled: boolean
  checked?: boolean

  /** Items of the submenu. */
  children?: ResolvedKanbanAction[]
}

export type KanbanMenuResolver = (
  items: KanbanAction[],
  context: KanbanActionContext,
) => KanbanAction[]

/** Picks the actions that apply to a context. Dividers never come first, last or twice in a row. */
export function resolveKanbanMenu(
  items: readonly KanbanMenuItem[],
  context: KanbanActionContext,
  actions: ReadonlyMap<string, KanbanAction>,
  resolveMenu?: KanbanMenuResolver,
): ResolvedKanbanAction[] {
  const resolveAction = (action: KanbanAction): ResolvedKanbanAction => {
    const children = action.children?.(context).map(resolveAction)

    return {
      action,
      key: action.id,
      label: typeof action.label === 'function' ? action.label(context) : action.label,
      enabled: (action.enabled?.(context) ?? true) && children?.length !== 0,
      checked: action.checked?.(context),
      children,
    }
  }

  const visible = items.flatMap((item): (KanbanAction | 'divider')[] => {
    if (item === 'divider') {
      return ['divider']
    }

    const action = typeof item === 'string' ? actions.get(item) : item

    return action && (action.visible?.(context) ?? true) ? [action] : []
  })

  if (resolveMenu) {
    return resolveMenu(
      visible.filter((item) => item !== 'divider'),
      context,
    ).map(resolveAction)
  }

  return visible
    .filter(
      (item, index, list) =>
        item !== 'divider' ||
        (index > 0 &&
          list[index - 1] !== 'divider' &&
          list.slice(index).some((next) => next !== 'divider')),
    )
    .map((item, index) =>
      item === 'divider'
        ? { action: null, key: `divider-${index}`, label: '', enabled: false }
        : resolveAction(item),
    )
}

export const BUILT_IN_KANBAN_ACTION_MAP: ReadonlyMap<string, KanbanAction> = new Map(
  BUILT_IN_KANBAN_ACTIONS.map((action) => [action.id, action]),
)
