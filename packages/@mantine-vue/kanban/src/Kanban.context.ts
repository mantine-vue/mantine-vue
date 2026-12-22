import type { Component, ComputedRef, Ref } from 'vue'
import { createSafeContext, type MantineColor } from '@mantine-vue/core'
import type {
  KanbanAction,
  KanbanActionContext,
  KanbanActionScope,
  KanbanMenuItem,
  KanbanMenuResolver,
} from './actions'
import type { KanbanBoardViewport } from './composables/use-board-viewport'
import type { KanbanController } from './composables/use-kanban'
import type { KanbanDnd } from './composables/use-kanban-dnd'
import type { KanbanUi } from './composables/use-kanban-ui'
import type { KanbanIconName } from './icons/icon-paths'
import type { KanbanLabels } from './labels'
import type { KanbanCard, KanbanViewState } from './types'

/** Parts of the interface that can be turned off. */
export interface KanbanSections {
  toolbar?: boolean
  search?: boolean
  filters?: boolean
  sort?: boolean
  groupBy?: boolean

  /** Shown as soon as `views` are passed. */
  views?: boolean

  /** Undo and redo. */
  history?: boolean
  boardMenu?: boolean
  selectionBar?: boolean

  /** Header row with the titles of the columns. */
  columnHeaders?: boolean

  /** Number of cards in the headers. */
  counts?: boolean

  /** Button behind the last column. */
  addColumn?: boolean

  /** Button below the last swimlane. */
  addSwimlane?: boolean

  /** Button at the end of every cell. */
  addCard?: boolean

  /** Button with the actions of a card. */
  cardMenu?: boolean
}

/** Built-in pieces of information of a card. */
export type KanbanCardFieldName =
  | 'cover'
  | 'type'
  | 'labels'
  | 'title'
  | 'description'
  | 'progress'
  | 'dueDate'
  | 'priority'
  | 'checklist'
  | 'comments'
  | 'attachments'
  | 'dependencies'
  | 'votes'
  | 'assignees'

/** Custom field shown on cards. */
export interface KanbanCardField<TData = any> {
  /** Field of the card, usually a path such as `data.amount`. */
  name: string

  /** Shown in front of the value. */
  label?: string

  /** Text of the value. Nothing is shown for `null`. */
  format?: (value: any, card: KanbanCard<TData>) => string | null | undefined
}

export type KanbanEditorFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'multiselect'
  | 'tags'
  | 'switch'
  | 'slider'
  | 'color'

/** Built-in fields of the card form. */
export type KanbanEditorFieldName =
  | 'title'
  | 'description'
  | 'columnId'
  | 'swimlaneId'
  | 'type'
  | 'priority'
  | 'assigneeIds'
  | 'labelIds'
  | 'startDate'
  | 'dueDate'
  | 'progress'
  | 'color'
  | 'cover'
  | 'parentId'
  | 'checklist'
  | 'attachments'
  | 'dependencies'
  | 'comments'
  | 'activity'

/** Custom field of the card form. */
export interface KanbanEditorField<TData = any> {
  /** Field of the card, usually a path such as `data.amount`. */
  name: string

  /** Falls back to `labels.fields`. */
  label?: string
  description?: string
  placeholder?: string

  /** @default 'text' */
  type?: KanbanEditorFieldType

  /** Options of `select` and `multiselect`. */
  options?: (string | { value: string; label: string; disabled?: boolean })[]
  required?: boolean

  /** Whether the field takes half of the width. */
  half?: boolean

  /** Returns a message when the value is not valid. */
  validate?: (value: any, card: KanbanCard<TData>) => string | null | undefined | false
  visible?: (card: KanbanCard<TData>) => boolean

  /**
   * Replaces the input. Receives `modelValue`, `label`, `description`, `placeholder`, `required`,
   * `error` and `disabled`, and emits `update:modelValue`.
   */
  component?: Component

  /** Additional props of the input. */
  props?: Record<string, any>
}

/** Named presentation of the board, offered in the toolbar. */
export interface KanbanView {
  id: string
  label: string

  /** What differs from the initial presentation. */
  state: Partial<KanbanViewState>
}

export interface KanbanSortOption {
  /** Field of the card, a path such as `data.amount`, or a key of `sorters`. */
  field: string
  label?: string
}

export type KanbanIconOverrides = Partial<Record<KanbanIconName, Component>>

/** Fields of a card by the place they are drawn at. */
export interface KanbanCardLayout {
  cover: boolean
  body: (KanbanCardFieldName | KanbanCardField)[]
  meta: KanbanCardFieldName[]
  assignees: boolean
}

export interface KanbanConfig {
  sections: Required<KanbanSections>
  cardLayout: KanbanCardLayout
  editorFields: (KanbanEditorFieldName | KanbanEditorField)[]
  editor: 'drawer' | 'modal' | 'none'
  sortOptions: KanbanSortOption[]
  views: KanbanView[]
  selectable: boolean
  collapsible: boolean
  resizable: boolean
  inlineEditing: boolean
  draggable: boolean
  withDragHandle: boolean
  dropIndicator: 'placeholder' | 'line'
  scroll: 'column' | 'board'
  virtualize: boolean | 'auto'
  virtualizeThreshold: number
  estimatedCardHeight: number
  loading: boolean
  cardClick: 'open' | 'select' | 'none'
  columnWidth: number
  fluidColumns: boolean
  minColumnWidth: number
  maxColumnWidth: number
  headingOrder: number
  cardMenu: KanbanMenuItem[]
  columnMenu: KanbanMenuItem[]
  swimlaneMenu: KanbanMenuItem[]
  boardMenu: KanbanMenuItem[]
  selectionActions: KanbanMenuItem[]
  actions: ReadonlyMap<string, KanbanAction>
  resolveMenu?: KanbanMenuResolver
  icons: KanbanIconOverrides
  formatDate: (value: string) => string
  formatDateTime: (value: string) => string
}

export interface KanbanContextValue {
  controller: KanbanController<any>
  labels: ComputedRef<KanbanLabels>
  config: ComputedRef<KanbanConfig>
  ui: KanbanUi
  dnd: KanbanDnd
  viewport: KanbanBoardViewport

  /** Scrolling element of the board. */
  viewportElement: Ref<HTMLElement | null>

  /** Styles API of the root component. */
  getStyles: (selector: any, options?: any) => any

  /**
   * Styles of everything that exists once per card. Resolved once for all cards, since resolving
   * them is the most expensive part of rendering one.
   */
  cardStyles: ComputedRef<Record<string, any>>

  /** Whether the compact layout is active. */
  compact: ComputedRef<boolean>
  isRtl: () => boolean

  /** CSS value of a color of the theme or any other color. */
  getColor: (color: MantineColor | null | undefined) => string | undefined

  /** Space between cards in px. */
  gap: ComputedRef<number>

  /** View of `config.views` that matches the board, `null` after anything was changed. */
  activeViewId: ComputedRef<string | null>
  applyView: (view: KanbanView) => void
  onCardClick: (card: KanbanCard<any>, event: MouseEvent) => void

  /** Id of the element with the instructions for the keyboard. */
  instructionsId: string

  /** Slots of the root component, for the parts that render inside nested components. */
  slots: Record<string, ((payload: any) => any) | undefined>
}

export const [provideKanbanContext, useKanbanContext] = createSafeContext<KanbanContextValue>(
  'Kanban parts must be rendered inside a Kanban',
)

/** Context that the actions of a menu run with. */
export function createActionContext(
  { controller, labels, ui }: KanbanContextValue,
  scope: KanbanActionScope,
  target: Partial<Pick<KanbanActionContext, 'cards' | 'column' | 'swimlane'>> = {},
): KanbanActionContext {
  return { controller, labels: labels.value, ui: ui.actions, scope, cards: [], ...target }
}

const META_FIELDS: readonly unknown[] = [
  'priority',
  'dueDate',
  'checklist',
  'comments',
  'attachments',
  'dependencies',
  'votes',
]

/** Sorts the fields of a card into its regions. */
export function getCardLayout(
  fields: readonly (KanbanCardFieldName | KanbanCardField)[],
): KanbanCardLayout {
  return {
    cover: fields.includes('cover'),
    assignees: fields.includes('assignees'),
    meta: fields.filter((field) => META_FIELDS.includes(field)) as KanbanCardFieldName[],
    body: fields.filter(
      (field) => field !== 'cover' && field !== 'assignees' && !META_FIELDS.includes(field),
    ),
  }
}
