export * from './types'

export { Kanban } from './components/Kanban'
export type {
  KanbanCardSlotPayload,
  KanbanCssVariables,
  KanbanEditorSlotPayload,
  KanbanEmits,
  KanbanExposed,
  KanbanFactory,
  KanbanGenericSignature,
  KanbanLayoutMode,
  KanbanOwnProps,
  KanbanProps,
  KanbanSlots,
  KanbanStylesNames,
} from './components/Kanban'

export { useKanban } from './composables/use-kanban'
export type {
  KanbanCardInput,
  KanbanChangeEvent,
  KanbanController,
  KanbanDragInfo,
  KanbanEvents,
  KanbanStatus,
  KanbanViewStorage,
  UseKanbanOptions,
} from './composables/use-kanban'
export { useKanbanDnd } from './composables/use-kanban-dnd'
export type {
  KanbanDnd,
  KanbanDragState,
  KanbanDropAnimation,
  KanbanDropTarget,
  KanbanEntityDropTarget,
  KanbanExternalDrop,
  UseKanbanDndOptions,
} from './composables/use-kanban-dnd'
export { useVirtualCards } from './composables/use-virtual-cards'
export type { UseVirtualCardsOptions } from './composables/use-virtual-cards'
export type { KanbanNotice } from './composables/use-kanban-ui'

export { useKanbanContext } from './Kanban.context'
export type {
  KanbanCardField,
  KanbanCardFieldName,
  KanbanConfig,
  KanbanContextValue,
  KanbanEditorField,
  KanbanEditorFieldName,
  KanbanEditorFieldType,
  KanbanIconOverrides,
  KanbanSections,
  KanbanSortOption,
  KanbanView,
} from './Kanban.context'

export {
  BUILT_IN_KANBAN_ACTIONS,
  DEFAULT_BOARD_MENU,
  DEFAULT_CARD_MENU,
  DEFAULT_COLUMN_MENU,
  DEFAULT_KANBAN_SHORTCUTS,
  DEFAULT_SELECTION_ACTIONS,
  DEFAULT_SWIMLANE_MENU,
} from './actions'
export type {
  KanbanAction,
  KanbanActionContext,
  KanbanActionScope,
  KanbanMenuItem,
  KanbanMenuResolver,
  KanbanShortcuts,
  KanbanUiActions,
} from './actions'

export { createKanbanMemoryAdapter } from './adapters/create-memory-adapter'
export type {
  KanbanMemoryAdapter,
  KanbanMemoryAdapterOptions,
} from './adapters/create-memory-adapter'
export { createKanbanRestAdapter, KanbanRequestError } from './adapters/create-rest-adapter'
export type { KanbanRestAdapterOptions } from './adapters/create-rest-adapter'

export { DEFAULT_KANBAN_LABELS, getRejectionMessage, mergeKanbanLabels } from './labels'
export type { KanbanLabels, KanbanLabelsOverride } from './labels'

export { aggregateCards, getLimitStatus } from './core/aggregate'
export type { KanbanLimitState, KanbanLimitStatus } from './core/aggregate'
export type { KanbanAutoScrollOptions } from './core/dnd/auto-scroll'
export type {
  KanbanCollisionDetection,
  KanbanCollisionDetector,
  KanbanCollisionInput,
  KanbanDropCell,
  KanbanRect,
} from './core/dnd/collision'
export type { KanbanActivation } from './core/dnd/pointer-session'
export { applyChangeSet } from './core/change-set'
export { ROOT_LANE_ID, UNASSIGNED_LANE_ID } from './core/layout'
export type {
  KanbanColumnLayout,
  KanbanColumnTrack,
  KanbanHeaderCell,
  KanbanLane,
  KanbanLaneLayout,
} from './core/layout'
export { reduceBoard } from './core/operations'
export { applyPatch, createPatch, invertPatch, toChangeSet } from './core/patch'
export { createRolePermissions } from './core/permissions'
export type { KanbanRoleGrants } from './core/permissions'
export { isOverdue, sortCards } from './core/query'
export { createDependencyRule, createRequiredFieldsRule } from './core/rules'
export { cardsToCsv, parseBoard, parseCsvCards, serializeBoard } from './core/transfer'
export type { KanbanBoardDocument, KanbanCsvColumn, KanbanCsvParseOptions } from './core/transfer'

export { default as KanbanIcon } from './icons/KanbanIcon.vue'
export { KANBAN_ICON_PATHS } from './icons/icon-paths'
export type { KanbanIconName } from './icons/icon-paths'
