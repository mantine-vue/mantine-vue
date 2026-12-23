import type { MantineColor } from '@mantine-vue/core'

/** Custom data attached to a card, column or swimlane. */
export type KanbanData = Record<string, any>

/** Person that can be assigned to cards, write comments and act on the board. */
export interface KanbanUser {
  id: string
  name: string

  /** Image URL. Initials are shown without one. */
  avatar?: string | null
  color?: MantineColor

  /** Role names, read by `createRolePermissions` and by `roles` of a transition. */
  roles?: string[]
}

export interface KanbanLabel {
  id: string
  name: string
  color?: MantineColor
}

export interface KanbanPriority {
  id: string
  label: string
  color?: MantineColor

  /** Sort weight. Higher is more important. */
  weight?: number
}

export interface KanbanChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface KanbanAttachment {
  id: string
  name: string
  url?: string

  /** Size in bytes. */
  size?: number

  /** MIME type. */
  type?: string
  createdAt?: string
}

export interface KanbanComment {
  id: string
  authorId: string | null
  body: string

  /** ISO 8601 timestamp. */
  createdAt: string
}

/** `blocked-by` takes part in workflow checks, the others are informative. */
export type KanbanDependencyType = 'blocked-by' | 'relates-to' | 'duplicates'

export interface KanbanDependency {
  /** Card on the other end of the relationship. */
  cardId: string
  type: KanbanDependencyType
}

/**
 * One card of the board.
 *
 * The order of the `cards` array is the order on the board. Cards are treated as immutable: every
 * change replaces the object, which is what keeps untouched cards from rendering again.
 */
export interface KanbanCard<TData = KanbanData> {
  id: string

  /** Column the card is in, matched against `id` and `keys` of the columns. */
  columnId: string
  swimlaneId?: string | null
  title: string
  description?: string

  /** Card type used for filtering, grouping and custom rendering. */
  type?: string

  /** Parent card, for hierarchies of cards. */
  parentId?: string | null

  /** Id of an item of `priorities`. */
  priority?: string | null

  /** Ids of items of `users`. */
  assigneeIds?: string[]

  /** Ids of items of `labelOptions`. */
  labelIds?: string[]

  /** ISO 8601 date, for example `2026-04-30`. */
  startDate?: string | null

  /** ISO 8601 date, for example `2026-04-30`. */
  dueDate?: string | null

  /** Completion from `0` to `100`. */
  progress?: number

  /** Image URL shown at the top of the card. */
  cover?: string | null
  color?: MantineColor | null
  checklist?: KanbanChecklistItem[]
  attachments?: KanbanAttachment[]
  comments?: KanbanComment[]
  dependencies?: KanbanDependency[]

  /** Ids of the users who voted for the card. */
  votes?: string[]

  /** Locked cards can neither be moved, edited nor deleted. */
  locked?: boolean

  /** Revision of the record. A remote event with a lower one than the local card is ignored. */
  version?: number

  /** Fields of your domain, for example the amount of a deal. */
  data?: TData
}

/** Lower and upper bound for the number of cards. */
export interface KanbanLimit {
  min?: number
  max?: number

  /**
   * `warn` highlights a violated limit, `strict` also rejects the change.
   *
   * @default 'warn'
   */
  mode?: 'warn' | 'strict'

  /**
   * Whether the limit counts the whole column or every swimlane of it separately.
   *
   * @default 'column'
   */
  scope?: 'column' | 'cell'

  /** Replaces the number of cards, for example with the sum of their story points. */
  measure?: (cards: KanbanCard<any>[]) => number
}

export interface KanbanColumn<TData = KanbanData> {
  id: string
  title: string
  description?: string

  /** Parent column. A column with children is a group header and holds no cards itself. */
  parentId?: string | null

  /** More values of `card.columnId` shown in this column. Cards dropped here get `id`. */
  keys?: string[]
  color?: MantineColor

  /** Width in px. */
  width?: number
  limit?: KanbanLimit

  /** Columns that cards may move to from here. Every column by default. */
  allowedTransitions?: string[]

  /** Whether cards can be dragged out of the column. */
  allowDrag?: boolean

  /** Whether cards can be dropped into the column. */
  allowDrop?: boolean

  /** Whether cards can be created in the column. */
  allowAdd?: boolean

  /** Whether cards in the column count as finished, for dependencies and overdue dates. */
  done?: boolean

  /** Locked columns can neither be moved, edited nor deleted. */
  locked?: boolean
  data?: TData
}

export interface KanbanSwimlane<TData = KanbanData> {
  id: string
  title: string
  description?: string

  /** Parent swimlane, for nested swimlanes. Only the innermost ones hold cards. */
  parentId?: string | null
  color?: MantineColor
  limit?: KanbanLimit

  /** Whether cards can be dropped into the swimlane. */
  allowDrop?: boolean

  /** Locked swimlanes can neither be moved, edited nor deleted. */
  locked?: boolean
  data?: TData
}

/** Entities of a board, in display order. */
export interface KanbanBoardData<TData = KanbanData> {
  cards: KanbanCard<TData>[]
  columns: KanbanColumn[]
  swimlanes: KanbanSwimlane[]
}

export interface KanbanFilters {
  /** `null` matches cards without an assignee. */
  assigneeIds?: (string | null)[]
  labelIds?: string[]
  priorities?: string[]
  types?: string[]

  /** Inclusive lower bound of the due date. */
  dueAfter?: string

  /** Inclusive upper bound of the due date. */
  dueBefore?: string
  overdue?: boolean
  blocked?: boolean

  /** Values of your own filters, handled by `cardFilter` or by the adapter. */
  custom?: Record<string, unknown>
}

export interface KanbanSort {
  /** Field of the card, a path such as `data.amount`, or a key of `sorters`. */
  field: string
  direction: 'asc' | 'desc'
}

export type KanbanGroupingField = 'assignee' | 'priority' | 'label' | 'type'

/** Derives swimlanes from the cards. */
export interface KanbanGrouping<TData = KanbanData> {
  id: string

  /** Name in the menu of the toolbar. Falls back to `labels.groupFields`, then to the id. */
  label?: string

  /** Group of a card, `null` for the group of cards without a value. */
  getKey: (card: KanbanCard<TData>) => string | null | undefined

  /** Heading of a group. The key by default. */
  getTitle?: (key: string | null) => string
  getColor?: (key: string | null) => MantineColor | undefined

  /**
   * Changes that move a card into a group. Without it, cards cannot be dragged to another group.
   */
  setKey?: (card: KanbanCard<TData>, key: string | null) => Partial<KanbanCard<TData>>

  /** Groups that are shown even when empty, in display order. */
  keys?: (string | null)[]

  /** Orders the groups. By default they appear in the order of their first card. */
  compare?: (a: string | null, b: string | null) => number
}

/** Part of the board that is a matter of presentation. It never reaches the adapter. */
export interface KanbanViewState {
  search: string
  filters: KanbanFilters
  sort: KanbanSort | null

  /** Fields the board is grouped by, outermost first. Replaces the swimlanes. */
  groupBy: string[]
  collapsedColumns: string[]
  collapsedSwimlanes: string[]
  hiddenColumns: string[]

  /** Widths in px, by column id. */
  columnWidths: Record<string, number>

  /** Heights in px, by swimlane id. */
  swimlaneHeights: Record<string, number>
}

export interface KanbanLocation {
  columnId: string

  /** Swimlane or group. `undefined` keeps the current one. */
  swimlaneId?: string | null

  /** Card to insert in front of, `null` for the end. */
  beforeId?: string | null

  /** Position within the cell, used when `beforeId` is `undefined`. The end by default. */
  index?: number
}

export interface KanbanCardUpdate<TData = KanbanData> {
  id: string
  changes: Partial<KanbanCard<TData>>
}

/** Everything that can change the data of a board. */
export type KanbanOperation<TData = KanbanData> =
  | { type: 'card:add'; cards: KanbanCard<TData>[]; to: KanbanLocation }
  | { type: 'card:update'; updates: KanbanCardUpdate<TData>[] }
  | {
      type: 'card:move'
      cardIds: string[]
      to: KanbanLocation

      /** Field changes applied together with the move, by card id. */
      changes?: Record<string, Partial<KanbanCard<TData>>>
    }
  | { type: 'card:delete'; cardIds: string[] }
  | { type: 'column:add'; column: KanbanColumn; beforeId?: string | null }
  | { type: 'column:update'; id: string; changes: Partial<KanbanColumn> }
  | { type: 'column:move'; id: string; beforeId: string | null; parentId?: string | null }
  | { type: 'column:delete'; id: string; moveCardsTo?: string | null }
  | { type: 'swimlane:add'; swimlane: KanbanSwimlane; beforeId?: string | null }
  | { type: 'swimlane:update'; id: string; changes: Partial<KanbanSwimlane> }
  | { type: 'swimlane:move'; id: string; beforeId: string | null; parentId?: string | null }
  | { type: 'swimlane:delete'; id: string; moveCardsTo?: string | null }
  | { type: 'board:import'; board: KanbanBoardData<TData> }

export type KanbanOperationType = KanbanOperation['type']

/** Where a change came from. */
export type KanbanChangeSource = 'user' | 'undo' | 'redo' | 'rollback' | 'remote'

/** State of one entity before and after an operation. */
export interface KanbanEntityChange<TEntity> {
  id: string

  /** `null` when the operation created the entity. */
  before: TEntity | null

  /** `null` when the operation deleted the entity. */
  after: TEntity | null

  /** Whether the entity changed its place among the others. */
  moved: boolean

  /** Entity in front of it before the operation, `null` for the first one. */
  previousBefore: string | null

  /** Entity in front of it after the operation, `null` for the first one. */
  previousAfter: string | null
}

/** Reversible difference between two states of a board. */
export interface KanbanPatch<TData = KanbanData> {
  cards: KanbanEntityChange<KanbanCard<TData>>[]
  columns: KanbanEntityChange<KanbanColumn>[]
  swimlanes: KanbanEntityChange<KanbanSwimlane>[]
}

export type KanbanRejectionCode =
  | 'read-only'
  | 'permission-denied'
  | 'locked'
  | 'not-found'
  | 'drag-disabled'
  | 'drop-disabled'
  | 'transition-not-allowed'
  | 'required-fields'
  | 'max-limit'
  | 'min-limit'
  | 'blocked'
  | 'dependency-cycle'
  | 'invalid'
  | 'rule'
  | 'cancelled'
  | 'adapter'

/** Why an operation did not happen. */
export interface KanbanRejection {
  code: KanbanRejectionCode

  /** Text for the user. Falls back to `labels.rejections[code]`. */
  message?: string

  /** Rule that rejected the operation. */
  ruleId?: string

  /** Fields that need a value, for `required-fields`. */
  fields?: string[]
}

export interface KanbanResult<TData = KanbanData> {
  ok: boolean
  operation: KanbanOperation<TData> | null

  /** Difference the operation made. Empty when it was rejected. */
  patch: KanbanPatch<TData> | null
  rejection: KanbanRejection | null

  /** Error of the adapter, when persisting failed and the change was rolled back. */
  error?: unknown
}

export type KanbanPermissionAction =
  | 'card:create'
  | 'card:update'
  | 'card:delete'
  | 'card:move'
  | 'card:assign'
  | 'card:comment'
  | 'card:attach'
  | 'card:vote'
  | 'column:create'
  | 'column:update'
  | 'column:delete'
  | 'column:move'
  | 'swimlane:create'
  | 'swimlane:update'
  | 'swimlane:delete'
  | 'swimlane:move'
  | 'board:export'
  | 'board:import'

export interface KanbanPermissionContext<TData = KanbanData> {
  user: KanbanUser | null
  card?: KanbanCard<TData>

  /** Column of the card, the destination of a move, or the column that is acted on. */
  column?: KanbanColumn
  swimlane?: KanbanSwimlane

  /** Field being changed, for `card:update` and the actions specific to a field. */
  field?: string
}

export type KanbanPermissionCheck<TData = KanbanData> = (
  action: KanbanPermissionAction,
  context: KanbanPermissionContext<TData>,
) => boolean

/** Per action a flag or a check. Actions that are left out are allowed. */
export type KanbanPermissions<TData = KanbanData> =
  | Partial<
      Record<
        KanbanPermissionAction,
        boolean | ((context: KanbanPermissionContext<TData>) => boolean)
      >
    >
  | KanbanPermissionCheck<TData>

/** Allowed step of the workflow. As soon as one is defined, every other move is rejected. */
export interface KanbanTransition<TData = KanbanData> {
  /** Source columns, `*` for any. */
  from: string | string[]

  /** Destination columns, `*` for any. */
  to: string | string[]

  /** Roles the current user needs one of. */
  roles?: string[]

  /** Fields that need a value, as names or paths such as `data.approvedBy`. */
  requiredFields?: string[]

  /** Additional condition. A string is shown as the reason. */
  guard?: (context: KanbanTransitionContext<TData>) => boolean | string

  /** Reason shown when a role is missing. */
  message?: string
}

export interface KanbanTransitionContext<TData = KanbanData> {
  card: KanbanCard<TData>
  from: KanbanColumn | null
  to: KanbanColumn
  user: KanbanUser | null
}

export interface KanbanRuleContext<TData = KanbanData> {
  operation: KanbanOperation<TData>

  /** Board before the operation. */
  board: KanbanBoardData<TData>
  user: KanbanUser | null
  getCard: (id: string) => KanbanCard<TData> | undefined
  getColumn: (id: string) => KanbanColumn | undefined
}

export interface KanbanEffectContext<TData = KanbanData> extends KanbanRuleContext<TData> {
  /** Card as it is after the operation. */
  card: KanbanCard<TData>

  /** Card before the operation, `null` when it was created. */
  previous: KanbanCard<TData> | null
}

/** Business rule: a check, an automation, or both. */
export interface KanbanRule<TData = KanbanData> {
  id: string

  /** Operations the rule applies to. All by default. */
  on?: KanbanOperationType | KanbanOperationType[]

  /**
   * Rejects the operation with `false`, a reason or a rejection.
   *
   * Runs while a card is dragged, so it has to be synchronous and free of side effects. Use an
   * interceptor for checks that ask a server or the user.
   */
  validate?: (
    context: KanbanRuleContext<TData>,
  ) => boolean | string | KanbanRejection | null | undefined | void

  /** Field changes added to every created, updated or moved card, in the same undo step. */
  effect?: (context: KanbanEffectContext<TData>) => Partial<KanbanCard<TData>> | null | void
}

/**
 * Runs before an operation is applied. `false`, a string or a rejection cancels it, and a returned
 * operation replaces it. It may return a promise.
 */
export type KanbanInterceptor<TData = KanbanData> = (
  operation: KanbanOperation<TData>,
) => KanbanInterceptorResult<TData> | Promise<KanbanInterceptorResult<TData>>

export type KanbanInterceptorResult<TData = KanbanData> =
  | boolean
  | string
  | KanbanRejection
  | KanbanOperation<TData>
  | null
  | undefined
  | void

/** Reusable default values for new cards. */
export interface KanbanCardTemplate<TData = KanbanData> {
  id: string
  label: string
  description?: string

  /** Fields of the new card. Pass a function for values such as dates. */
  card: Partial<KanbanCard<TData>> | (() => Partial<KanbanCard<TData>>)
}

/** Value computed from the cards of a column or swimlane, shown in its header. */
export interface KanbanAggregation<TData = KanbanData> {
  id: string
  label: string
  type?: 'sum' | 'average' | 'min' | 'max' | 'count' | ((cards: KanbanCard<TData>[]) => number)

  /** Numeric field, as a name, a path such as `data.amount`, or a function. */
  field?: string | ((card: KanbanCard<TData>) => number | null | undefined)
  format?: (value: number) => string

  /**
   * Headers that show the value.
   *
   * @default 'column'
   */
  scope?: 'column' | 'swimlane' | 'both'

  /** Limits the value to these columns. */
  columnIds?: string[]
}

export interface KanbanAggregationResult {
  id: string
  label: string
  value: number
  formatted: string
}

export interface KanbanHistoryEntry<TData = KanbanData> {
  id: string
  operation: KanbanOperation<TData>

  /** One patch per operation of the step, in the order they were applied. */
  patches: KanbanPatch<TData>[]
  timestamp: number
}

export interface KanbanFieldChange {
  field: string
  from: unknown
  to: unknown
}

/** Record of a change to one entity, for activity feeds and audit logs. */
export interface KanbanActivity {
  id: string

  /** ISO 8601 timestamp. */
  timestamp: string
  userId: string | null
  source: KanbanChangeSource
  action: 'created' | 'updated' | 'moved' | 'deleted'
  entity: 'card' | 'column' | 'swimlane'
  entityId: string
  title: string
  changes: KanbanFieldChange[]
}

export interface KanbanLoadParams {
  search: string
  filters: KanbanFilters
  sort: KanbanSort | null
  signal: AbortSignal
}

export interface KanbanLoadResult<TData = KanbanData> {
  cards: KanbanCard<TData>[]

  /** Left out, the current columns stay. */
  columns?: KanbanColumn[]

  /** Left out, the current swimlanes stay. */
  swimlanes?: KanbanSwimlane[]

  /** Cards per column on the server, when only the first ones are included. */
  totals?: Record<string, number>
}

export interface KanbanLoadMoreParams extends KanbanLoadParams {
  columnId: string

  /** Cards of the column that are loaded already. */
  offset: number
}

/** Place of an entity among its siblings. */
export interface KanbanPosition {
  /** Preceding card of the column, or preceding column or swimlane. `null` for the first. */
  afterId: string | null

  /** Following card of the column, or following column or swimlane. `null` for the last. */
  beforeId: string | null
  index: number
}

export interface KanbanCreatedRecord<TEntity> {
  entity: TEntity
  position: KanbanPosition
}

export interface KanbanUpdatedRecord<TEntity> {
  id: string

  /** Changed fields only. A removed field is `null`. */
  changes: Partial<TEntity>

  /** Set when the entity moved. */
  position?: KanbanPosition

  /** Complete entity after the change. */
  entity: TEntity
}

export interface KanbanEntityChangeSet<TEntity> {
  created: KanbanCreatedRecord<TEntity>[]
  updated: KanbanUpdatedRecord<TEntity>[]
  deleted: string[]
}

/** What the backend has to store. Undo, redo and imports arrive in the same shape. */
export interface KanbanChangeSet<TData = KanbanData> {
  cards: KanbanEntityChangeSet<KanbanCard<TData>>
  columns: KanbanEntityChangeSet<KanbanColumn>
  swimlanes: KanbanEntityChangeSet<KanbanSwimlane>
}

export interface KanbanPersistContext<TData = KanbanData> {
  operation: KanbanOperation<TData>
  source: KanbanChangeSource
  signal: AbortSignal
}

export interface KanbanPersistResult<TData = KanbanData> {
  /**
   * Canonical cards of the server, merged into the local ones. `clientId` replaces the id that
   * the board generated for a new card.
   */
  cards?: (Partial<KanbanCard<TData>> & { id: string; clientId?: string })[]
}

/** Change made by somebody else. */
export type KanbanRemoteEvent<TData = KanbanData> =
  | { type: 'card:upsert'; card: KanbanCard<TData>; beforeId?: string | null }
  | { type: 'card:delete'; id: string }
  | { type: 'column:upsert'; column: KanbanColumn; beforeId?: string | null }
  | { type: 'column:delete'; id: string }
  | { type: 'swimlane:upsert'; swimlane: KanbanSwimlane; beforeId?: string | null }
  | { type: 'swimlane:delete'; id: string }
  | { type: 'reload' }

/** Connection to a backend. Only `load` is required. */
export interface KanbanAdapter<TData = KanbanData> {
  load: (params: KanbanLoadParams) => Promise<KanbanLoadResult<TData>>

  /** Loads the next cards of a column, when `load` returned `totals`. */
  loadMore?: (
    params: KanbanLoadMoreParams,
  ) => Promise<{ cards: KanbanCard<TData>[]; total?: number }>

  /** Stores a change. A rejected promise rolls it back. */
  persist?: (
    changes: KanbanChangeSet<TData>,
    context: KanbanPersistContext<TData>,
  ) => Promise<KanbanPersistResult<TData> | void>

  /** Listens to changes of others. Returns a function that stops it. */
  subscribe?: (emit: (event: KanbanRemoteEvent<TData>) => void) => () => void

  /** Stores a file. Without it, attachments only keep the name and size of a file. */
  uploadAttachment?: (file: File, context: { cardId: string }) => Promise<KanbanAttachment>
}
