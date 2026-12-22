import type {
  AllowedComponentProps,
  ComponentCustomProps,
  HTMLAttributes,
  VNode,
  VNodeChild,
  VNodeProps,
} from 'vue'
import type { BoxProps, Factory, MantineColor, MantineRadius } from '@mantine-vue/core'
import type { StylesApiProps } from '@mantine-vue/core/styles-api'
import type {
  KanbanAction,
  KanbanMenuItem,
  KanbanMenuResolver,
  KanbanShortcuts,
} from '../../actions'
import type {
  KanbanChangeEvent,
  KanbanController,
  KanbanDragInfo,
  KanbanViewStorage,
} from '../../composables/use-kanban'
import type { KanbanDropAnimation, KanbanExternalDrop } from '../../composables/use-kanban-dnd'
import type { KanbanNotice } from '../../composables/use-kanban-ui'
import type { KanbanLimitStatus } from '../../core/aggregate'
import type { KanbanAutoScrollOptions } from '../../core/dnd/auto-scroll'
import type { KanbanCollisionDetection } from '../../core/dnd/collision'
import type { KanbanActivation } from '../../core/dnd/pointer-session'
import type { KanbanLane } from '../../core/layout'
import type {
  KanbanCardField,
  KanbanCardFieldName,
  KanbanEditorField,
  KanbanEditorFieldName,
  KanbanIconOverrides,
  KanbanSections,
  KanbanSortOption,
  KanbanView,
} from '../../Kanban.context'
import type { KanbanLabelsOverride } from '../../labels'
import type {
  KanbanActivity,
  KanbanAdapter,
  KanbanAggregation,
  KanbanAggregationResult,
  KanbanCard,
  KanbanCardTemplate,
  KanbanColumn,
  KanbanData,
  KanbanFilters,
  KanbanGrouping,
  KanbanInterceptor,
  KanbanLabel,
  KanbanOperation,
  KanbanPermissions,
  KanbanPriority,
  KanbanRejection,
  KanbanRule,
  KanbanSort,
  KanbanSwimlane,
  KanbanTransition,
  KanbanUser,
  KanbanViewState,
} from '../../types'

export type KanbanStylesNames =
  | 'root'
  | 'portal'
  | 'toolbar'
  | 'toolbarEnd'
  | 'search'
  | 'filters'
  | 'filterDates'
  | 'viewport'
  | 'board'
  | 'header'
  | 'columnHeader'
  | 'columnHeaderMain'
  | 'columnDot'
  | 'columnTitle'
  | 'columnActions'
  | 'count'
  | 'aggregations'
  | 'resizeHandle'
  | 'addColumn'
  | 'addSwimlane'
  | 'lane'
  | 'laneHeader'
  | 'laneHeaderContent'
  | 'laneTitle'
  | 'laneToggle'
  | 'laneCells'
  | 'cell'
  | 'cellScroller'
  | 'cellList'
  | 'cellLimit'
  | 'cellEmpty'
  | 'collapsedCell'
  | 'collapsedTitle'
  | 'loadMore'
  | 'addCard'
  | 'composer'
  | 'composerActions'
  | 'placeholder'
  | 'rejection'
  | 'card'
  | 'cardItem'
  | 'cardCover'
  | 'cardContent'
  | 'cardLabels'
  | 'cardLabel'
  | 'cardType'
  | 'cardTitle'
  | 'cardDescription'
  | 'cardField'
  | 'cardFieldLabel'
  | 'cardFooter'
  | 'cardMeta'
  | 'cardAssignees'
  | 'cardControls'
  | 'cardHandle'
  | 'dragOverlay'
  | 'dragTitle'
  | 'dragCount'
  | 'selectionBar'
  | 'selectionCount'
  | 'notices'
  | 'noticeText'
  | 'state'
  | 'skeleton'
  | 'empty'
  | 'noResults'
  | 'editor'
  | 'editorFields'
  | 'editorField'
  | 'editorSection'
  | 'editorSectionTitle'
  | 'editorRow'
  | 'editorFooter'
  | 'comment'
  | 'commentHeader'
  | 'commentBody'
  | 'activity'
  | 'activityItem'
  | 'activityEmpty'

type KanbanCssVariable =
  | '--kb-accent'
  | '--kb-accent-light'
  | '--kb-radius'
  | '--kb-gap'
  | '--kb-card-padding'

export type KanbanCssVariables = {
  root: KanbanCssVariable
  portal: KanbanCssVariable
}

/** How the board is arranged. `auto` measures the component rather than the viewport. */
export type KanbanLayoutMode = 'auto' | 'desktop' | 'compact'

/** Payload of the slots that draw a card. */
export interface KanbanCardSlotPayload<TData = KanbanData> {
  card: KanbanCard<TData>
  selected: boolean
  dragging: boolean

  /** Whether an unfinished card has to be finished first. */
  blocked: boolean
  overdue: boolean
  controller: KanbanController<TData>
}

/** Payload of the slots of the card form. */
export interface KanbanEditorSlotPayload<TData = KanbanData> {
  /** Card with the changes made so far. */
  card: KanbanCard<TData>

  /** Changes a field, as a name or a path such as `data.amount`. */
  setValue: (field: string, value: unknown) => void
  save: () => Promise<void>
  isNew: boolean
  controller: KanbanController<TData>
}

export interface KanbanSlots<TData = KanbanData> {
  /** Replaces the arrangement of the parts, for example with `Kanban.Toolbar` and `Kanban.Board`. */
  default?: (payload: { controller: KanbanController<TData>; compact: boolean }) => VNodeChild

  /** Replaces the content of a card. Selection, drag and drop and the keyboard keep working. */
  card?: (payload: KanbanCardSlotPayload<TData>) => VNodeChild

  /** Rendered at the start of a card. */
  cardHeader?: (payload: KanbanCardSlotPayload<TData>) => VNodeChild

  /** Rendered between the fields and the footer of a card. */
  cardContent?: (payload: KanbanCardSlotPayload<TData>) => VNodeChild

  /** Rendered at the end of a card. */
  cardFooter?: (payload: KanbanCardSlotPayload<TData>) => VNodeChild

  /** Replaces the preview that follows the pointer. */
  dragPreview?: (payload: {
    type: 'card' | 'column' | 'swimlane'
    card?: KanbanCard<TData>

    /** Every dragged card. */
    cards: KanbanCard<TData>[]
    title?: string
  }) => VNodeChild

  /** Replaces the content of the header of a column. */
  columnHeader?: (payload: {
    column: KanbanColumn
    status: KanbanLimitStatus
    aggregations: KanbanAggregationResult[]
    isGroup: boolean
    controller: KanbanController<TData>
  }) => VNodeChild

  /** Rendered in front of the buttons of a column. */
  columnActions?: (payload: {
    column: KanbanColumn
    controller: KanbanController<TData>
  }) => VNodeChild

  /** Replaces the content of the header of a swimlane. */
  swimlaneHeader?: (payload: {
    lane: KanbanLane
    swimlane?: KanbanSwimlane
    status: KanbanLimitStatus
    aggregations: KanbanAggregationResult[]
    toggle: () => void
    controller: KanbanController<TData>
  }) => VNodeChild

  /** Rendered at the start of the toolbar. */
  toolbarStart?: (payload: { controller: KanbanController<TData> }) => VNodeChild

  /** Rendered at the end of the toolbar. */
  toolbarEnd?: (payload: { controller: KanbanController<TData> }) => VNodeChild

  /** Rendered at the end of the filters, for your own ones. */
  filters?: (payload: {
    filters: KanbanFilters
    update: (changes: Partial<KanbanFilters>) => void
    controller: KanbanController<TData>
  }) => VNodeChild

  /** Replaces the fields of the card form. */
  editor?: (payload: KanbanEditorSlotPayload<TData>) => VNodeChild

  /** Rendered below the fields of the card form. */
  editorExtra?: (payload: KanbanEditorSlotPayload<TData>) => VNodeChild

  /** Replaces the text of a column without cards. */
  emptyColumn?: (payload: {
    column: KanbanColumn
    controller: KanbanController<TData>
  }) => VNodeChild

  /** Replaces the message shown when nothing matches the search and filters. */
  noResults?: (payload: { controller: KanbanController<TData> }) => VNodeChild

  /** Replaces the loading state. */
  loading?: () => VNodeChild

  /** Replaces the error state. */
  error?: (payload: {
    error: unknown
    retry: () => void
    controller: KanbanController<TData>
  }) => VNodeChild
}

export interface KanbanEmits<TData = KanbanData> {
  'update:cards': [cards: KanbanCard<TData>[]]
  'update:columns': [columns: KanbanColumn[]]
  'update:swimlanes': [swimlanes: KanbanSwimlane[]]
  'update:search': [search: string]
  'update:filters': [filters: KanbanFilters]
  'update:sort': [sort: KanbanSort | null]
  'update:groupBy': [groupBy: string[]]
  'update:selectedIds': [ids: string[]]

  /** Emitted after an operation changed the board. */
  change: [event: KanbanChangeEvent<TData>]

  /** Emitted when an operation did not pass a check. */
  reject: [event: { operation: KanbanOperation<TData>; rejection: KanbanRejection }]

  /** Emitted when loading or saving failed. */
  error: [event: { error: unknown; operation?: KanbanOperation<TData> }]

  /** Emitted after the adapter delivered the board. */
  load: [event: { cards: KanbanCard<TData>[] }]

  /** Emitted for every changed entity. */
  activity: [record: KanbanActivity]
  dragStart: [info: KanbanDragInfo]
  dragEnd: [info: KanbanDragInfo & { dropped: boolean }]

  /** Emitted when a card is clicked. Prevent the default to handle the click yourself. */
  cardClick: [card: KanbanCard<TData>, event: MouseEvent]

  /** Emitted when a card is opened, also when `editor` is `none`. */
  cardOpen: [card: KanbanCard<TData>]

  /** Emitted when a view of the toolbar is chosen. */
  viewChange: [view: KanbanView]

  /** Emitted for every feedback message, including when `withNotices` is off. */
  notice: [notice: KanbanNotice]
}

export interface KanbanExposed<TData = KanbanData> {
  /** Headless controller of this instance. */
  controller: KanbanController<TData>

  /** Opens the form of a card. */
  openCard: (id: string) => void

  /** Opens the form or the field for a new card. */
  openNewCard: (location: { columnId: string; laneId?: string }) => void

  /** Scrolls to a card and focuses it. */
  focusCard: (id: string) => Promise<void>
}

export interface KanbanOwnProps<TData = KanbanData> extends StylesApiProps<KanbanFactory> {
  /** Controlled cards, bound with `v-model:cards`. The order is the order on the board. */
  cards?: KanbanCard<TData>[]

  /** Initial cards of an uncontrolled board. */
  defaultCards?: KanbanCard<TData>[]

  /** Controlled columns, bound with `v-model:columns`. */
  columns?: KanbanColumn[]

  /** Initial columns of an uncontrolled board. */
  defaultColumns?: KanbanColumn[]

  /** Controlled swimlanes, bound with `v-model:swimlanes`. */
  swimlanes?: KanbanSwimlane[]

  /** Initial swimlanes of an uncontrolled board. */
  defaultSwimlanes?: KanbanSwimlane[]

  /** Controller from `useKanban`, to drive the board from outside. Replaces every prop about data and rules. */
  controller?: KanbanController<TData>

  /** Connection to a backend. */
  adapter?: KanbanAdapter<TData>

  /**
   * Whether the adapter loads the board on mount.
   *
   * @default true
   */
  autoLoad?: boolean

  /**
   * Whether search, filters and sort are left to the adapter.
   *
   * @default false
   */
  serverSide?: boolean

  /**
   * Whether changes show before the backend confirms them.
   *
   * @default true
   */
  optimistic?: boolean

  /** People that can be assigned to cards. */
  users?: KanbanUser[]

  /** Labels that can be put on cards. */
  labelOptions?: KanbanLabel[]

  /** Priorities of cards, most important first. Urgent, high, medium and low by default. */
  priorities?: KanbanPriority[]

  /** Templates offered for new cards. */
  templates?: KanbanCardTemplate<TData>[]

  /** Person using the board. */
  currentUser?: KanbanUser | null

  /**
   * Whether nothing can be changed.
   *
   * @default false
   */
  readOnly?: boolean

  /**
   * Whether the board cannot be used at all.
   *
   * @default false
   */
  disabled?: boolean

  /** What the current user may do. The backend has to check it again. */
  permissions?: KanbanPermissions<TData>

  /** Checks and automations. */
  rules?: KanbanRule<TData>[]

  /** Allowed steps of the workflow. */
  transitions?: KanbanTransition<TData>[]

  /** Runs before every change, and can cancel or replace it. May be asynchronous. */
  beforeChange?: KanbanInterceptor<TData>

  /** Values computed for the headers of columns and swimlanes. */
  aggregations?: KanbanAggregation<TData>[]

  /** Groupings on top of assignee, label, priority and type. */
  groupings?: KanbanGrouping<TData>[]

  /**
   * Whether swimlanes without visible cards are left out.
   *
   * @default false
   */
  hideEmptySwimlanes?: boolean

  /** Additional predicate over the visible cards. */
  cardFilter?: (card: KanbanCard<TData>) => boolean

  /** Additional texts the search looks at. */
  getSearchText?: (card: KanbanCard<TData>) => string | string[]

  /** Comparators by field, used instead of the value of the field. */
  sorters?: Record<string, (a: KanbanCard<TData>, b: KanbanCard<TData>) => number>

  /** Controlled search, bound with `v-model:search`. */
  search?: string

  /** Controlled filters, bound with `v-model:filters`. */
  filters?: KanbanFilters

  /** Controlled sort, bound with `v-model:sort`. `null` keeps the order of the cards. */
  sort?: KanbanSort | null

  /** Controlled grouping, bound with `v-model:group-by`, outermost field first. */
  groupBy?: string[]

  /** Controlled selection, bound with `v-model:selected-ids`. */
  selectedIds?: string[]

  /** Initial search, filters, sort, grouping, sizes and collapsed parts. */
  defaultView?: Partial<KanbanViewState>

  /** Named presentations offered in the toolbar. */
  views?: KanbanView[]

  /** Key under which the presentation is kept between visits. */
  persistKey?: string

  /** Replaces `localStorage` for `persistKey`. */
  viewStorage?: KanbanViewStorage

  /**
   * Undo steps to keep, `0` turns undo off.
   *
   * @default 100
   */
  historyLimit?: number

  /** Creates the ids of new records. */
  generateId?: (entity: 'card' | 'column' | 'swimlane' | 'comment' | 'item') => string

  /** Key of `theme.colors` or any CSS color of selection and focus. Defaults to the primary color. */
  color?: MantineColor

  /** Key of `theme.radius` or any valid CSS value used by cards and columns. */
  radius?: MantineRadius

  /**
   * Space inside of and between cards.
   *
   * @default 'normal'
   */
  density?: 'compact' | 'normal' | 'comfortable'

  /**
   * Arrangement of the board.
   *
   * @default 'auto'
   */
  layout?: KanbanLayoutMode

  /**
   * Width in px below which `auto` switches to the compact layout.
   *
   * @default 640
   */
  compactBreakpoint?: number

  /**
   * Whether every column scrolls on its own, or the whole board. Boards with swimlanes always
   * scroll as a whole.
   *
   * @default 'column'
   */
  scroll?: 'column' | 'board'

  /**
   * Width in px of columns without a width of their own.
   *
   * @default 288
   */
  columnWidth?: number

  /**
   * Smallest width in px a column can be resized to.
   *
   * @default 200
   */
  minColumnWidth?: number

  /**
   * Largest width in px a column can be resized to.
   *
   * @default 640
   */
  maxColumnWidth?: number

  /**
   * Whether columns grow to fill the board.
   *
   * @default false
   */
  fluidColumns?: boolean

  /**
   * Level of the headings of columns and swimlanes.
   *
   * @default 3
   */
  headingOrder?: number

  /** Parts of the interface to hide. */
  sections?: KanbanSections

  /** Fields to display on each card. Body and footer fields retain their respective order. */
  cardFields?: (KanbanCardFieldName | KanbanCardField<TData>)[]

  /**
   * Where cards are edited. `none` leaves it to the `cardOpen` event.
   *
   * @default 'drawer'
   */
  editor?: 'drawer' | 'modal' | 'none'

  /** Fields of the card form, in display order. */
  editorFields?: (KanbanEditorFieldName | KanbanEditorField<TData>)[]

  /**
   * How a card is added: with a field in the column, or with the complete form.
   *
   * @default 'inline'
   */
  addCardMode?: 'inline' | 'editor'

  /**
   * Whether titles can be edited in place.
   *
   * @default true
   */
  inlineEditing?: boolean

  /**
   * Whether deleting asks for a confirmation.
   *
   * @default true
   */
  confirmDelete?: boolean

  /**
   * What a click on a card does.
   *
   * @default 'open'
   */
  cardClick?: 'open' | 'select' | 'none'

  /**
   * Whether cards can be selected.
   *
   * @default true
   */
  selectable?: boolean

  /**
   * Whether columns and swimlanes can be collapsed.
   *
   * @default true
   */
  collapsible?: boolean

  /**
   * Whether columns and swimlanes can be resized.
   *
   * @default true
   */
  resizable?: boolean

  /**
   * Whether cards, columns and swimlanes can be dragged.
   *
   * @default true
   */
  draggable?: boolean

  /** Whether one card can be dragged, on top of permissions. */
  isCardDraggable?: (card: KanbanCard<TData>) => boolean

  /**
   * Whether cards are only dragged by a handle.
   *
   * @default false
   */
  withDragHandle?: boolean

  /**
   * What shows the place where a card would land.
   *
   * @default 'placeholder'
   */
  dropIndicator?: 'placeholder' | 'line'

  /** Boards with the same group exchange cards by drag and drop. */
  dragGroup?: string

  /** Adapts cards that are dropped from another board. */
  mapIncomingCard?: (card: KanbanCard<any>) => KanbanCard<TData>

  /** Accepts things that are dragged from outside of any board. */
  externalDrop?: KanbanExternalDrop

  /**
   * Decides which cell a card is over.
   *
   * @default 'pointer'
   */
  collisionDetection?: KanbanCollisionDetection

  /**
   * Whether the board scrolls while something is dragged to its edge.
   *
   * @default true
   */
  autoScroll?: boolean | KanbanAutoScrollOptions

  /** When a press turns into a drag. */
  activation?: KanbanActivation

  /** How the preview moves to its place, `false` for no animation. */
  dropAnimation?: KanbanDropAnimation

  /**
   * Whether only the cards near the visible area are rendered.
   *
   * `auto` does so in long cells, and skips whole swimlanes and columns on boards with more than 200
   * cards or cells. Everything else is always rendered.
   *
   * @default 'auto'
   */
  virtualize?: boolean | 'auto'

  /**
   * With `auto`, a cell is virtualized when its card count exceeds this value.
   *
   * @default 40
   */
  virtualizeThreshold?: number

  /**
   * Height in px assumed for cards that were not rendered yet.
   *
   * @default 104
   */
  estimatedCardHeight?: number

  /** Fields offered by the sort control. */
  sortOptions?: KanbanSortOption[]

  /** Items of the menu of a card: action ids, inline actions or `divider`. */
  cardMenu?: KanbanMenuItem[]

  /** Items of the menu of a column. */
  columnMenu?: KanbanMenuItem[]

  /** Items of the menu of a swimlane. */
  swimlaneMenu?: KanbanMenuItem[]

  /** Items of the menu of the toolbar. */
  boardMenu?: KanbanMenuItem[]

  /** Items of the bar shown while cards are selected. */
  selectionActions?: KanbanMenuItem[]

  /** Custom actions, referenced by id. An action with a built-in id replaces it. */
  actions?: KanbanAction<TData>[]

  /** Last chance to change the items of any menu, per context. */
  resolveMenu?: KanbanMenuResolver

  /** Keyboard shortcuts by action id, `false` turns them off. */
  shortcuts?: KanbanShortcuts | false

  /** Replaces icons of the interface. */
  icons?: KanbanIconOverrides

  /** Replaces any text. */
  labels?: KanbanLabelsOverride

  /**
   * Locale of dates, as a BCP 47 tag.
   *
   * @default 'en'
   */
  locale?: string

  /** Formats start and due dates. */
  formatDate?: (value: string) => string

  /**
   * Whether the loading state is shown.
   *
   * @default false
   */
  loading?: boolean

  /**
   * Whether rejected and failed changes are explained on the board.
   *
   * @default true
   */
  withNotices?: boolean
}

export interface KanbanProps<TData = KanbanData>
  extends Omit<BoxProps, keyof KanbanOwnProps>, KanbanOwnProps<TData> {}

export type KanbanFactory = Factory<{
  props: KanbanProps<any>
  ref: HTMLDivElement
  element: 'div'
  stylesNames: KanbanStylesNames
  vars: KanbanCssVariables
  slots: KanbanSlots<any>
  emits: KanbanEmits<any>
  exposed: KanbanExposed<any>
}>

type KanbanRootAttributes = Omit<HTMLAttributes, keyof KanbanProps | keyof KanbanListeners<unknown>>

type KanbanListeners<TData> = {
  [K in keyof KanbanEmits<TData> as `on${Capitalize<K & string>}`]?: (
    ...args: KanbanEmits<TData>[K] extends any[] ? KanbanEmits<TData>[K] : never
  ) => any
}

/** Call signature that lets the type of `card.data` flow from the props to slots and events. */
export type KanbanGenericSignature = <TData = KanbanData>(
  props: KanbanProps<TData> &
    KanbanRootAttributes &
    KanbanListeners<TData> &
    VNodeProps &
    AllowedComponentProps &
    ComponentCustomProps,
  ctx?: { attrs: any; slots: KanbanSlots<TData>; emit: any },
  expose?: (exposed: KanbanExposed<TData>) => void,
) => VNode & {
  __ctx?: {
    props: KanbanProps<TData> & KanbanRootAttributes & KanbanListeners<TData>
    expose: (exposed: KanbanExposed<TData>) => void
    attrs: any
    slots: KanbanSlots<TData>
    emit: any
  }
}
