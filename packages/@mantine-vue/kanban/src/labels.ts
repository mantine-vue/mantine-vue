import type {
  KanbanActivity,
  KanbanGroupingField,
  KanbanRejection,
  KanbanRejectionCode,
} from './types'

/**
 * Every user-visible string the extension renders on its own.
 *
 * Localize the board by passing one `labels` object with the keys to replace.
 */
export interface KanbanLabels {
  board: string
  toolbar: string
  columns: string
  selection: string

  card: string
  cardCount: (count: number) => string
  addCard: string
  addCardTo: (column: string) => string
  cardTitlePlaceholder: string
  cardActions: (title: string) => string
  selectCard: (title: string) => string
  selected: string
  untitledCard: string
  locked: string
  blocked: string
  overdue: string
  due: (date: string) => string
  priority: (label: string) => string
  progress: string
  checklistProgress: (done: number, total: number) => string
  commentCount: (count: number) => string
  attachmentCount: (count: number) => string
  voteCount: (count: number) => string
  saving: string
  fromTemplate: string
  dragHandle: (title: string) => string
  dragInstructions: string

  addColumn: string
  addSwimlane: string
  columnTitlePlaceholder: string
  swimlaneTitlePlaceholder: string
  columnActions: (title: string) => string
  swimlaneActions: (title: string) => string
  collapseColumn: (title: string) => string
  expandColumn: (title: string) => string
  collapseSwimlane: (title: string) => string
  expandSwimlane: (title: string) => string
  resizeColumn: (title: string) => string
  resizeSwimlane: (title: string) => string
  unassigned: string
  noValue: Record<KanbanGroupingField, string>
  limitAbove: (count: number, max: number) => string
  limitBelow: (count: number, min: number) => string
  cell: (column: string, swimlane: string | null, count: number) => string

  open: string
  rename: string
  duplicate: string
  delete: string
  moveTo: string
  moveUp: string
  moveDown: string
  moveToTop: string
  moveToBottom: string
  moveLeft: string
  moveRight: string
  select: string
  selectAll: string
  clearSelection: string
  lock: string
  unlock: string
  hideColumn: string
  showHiddenColumns: string
  collapseAll: string
  expandAll: string
  undo: string
  redo: string
  refresh: string
  exportJson: string
  exportCsv: string
  import: string
  moreActions: string
  vote: string
  removeVote: string
  assignTo: string
  setPriority: string
  setLabels: string

  search: string
  clearSearch: string
  filters: string
  clearFilters: string
  clearField: string
  assignees: string
  labels: string
  priorities: string
  types: string
  dueAfter: string
  dueBefore: string
  overdueOnly: string
  blockedOnly: string
  sort: string
  sortManual: string
  sortFields: Record<string, string>
  sortAscending: string
  sortDescending: string
  groupBy: string
  groupNone: string
  groupFields: Record<string, string>
  views: string
  customView: string

  editCard: string
  newCard: string
  fields: Record<string, string>
  addChecklistItem: string
  removeItem: (name: string) => string
  addComment: string
  commentPlaceholder: string
  attachFiles: string
  addDependency: string
  dependencyTypes: Record<string, string>
  blocks: string
  activity: string
  noActivity: string
  save: string
  cancel: string
  close: string
  create: string
  confirm: string
  unknownUser: string
  activityActions: Record<KanbanActivity['action'], string>

  /** What a change to an existing entity was, given the names of its fields. */
  activityChanges: (fields: string) => string
  activitySources: Partial<Record<KanbanActivity['source'], string>>
  discardTitle: string
  discardMessage: string
  discard: string

  loading: string
  loadError: string
  retry: string
  dismiss: string
  emptyBoard: string
  emptyBoardDescription: string
  emptyColumn: string
  noResults: string
  noResultsDescription: string
  loadMore: string
  loadingMore: string

  deleteCardsTitle: (count: number) => string
  deleteCardsMessage: (count: number) => string
  deleteColumnTitle: (title: string) => string
  deleteColumnMessage: (count: number) => string
  deleteSwimlaneTitle: (title: string) => string
  deleteSwimlaneMessage: (count: number) => string
  importError: string

  announcePickUp: (title: string, position: number, total: number, column: string) => string
  announceMove: (title: string, position: number, total: number, column: string) => string
  announceDrop: (title: string, position: number, total: number, column: string) => string
  announceRejected: (reason: string) => string
  announceCancel: (title: string) => string
  announceMoved: (title: string, column: string) => string

  rejections: Record<KanbanRejectionCode, string>
  requiredFields: (fields: string) => string
}

/** Nested groups of labels may be overridden key by key too. */
export type KanbanLabelsOverride = {
  [K in keyof KanbanLabels]?: KanbanLabels[K] extends (...args: any[]) => any
    ? KanbanLabels[K]
    : KanbanLabels[K] extends object
      ? Partial<KanbanLabels[K]>
      : KanbanLabels[K]
}

const plural = (count: number, one: string, other = `${one}s`) =>
  `${count} ${count === 1 ? one : other}`

export const DEFAULT_KANBAN_LABELS: KanbanLabels = {
  board: 'Kanban board',
  toolbar: 'Board toolbar',
  columns: 'Columns',
  selection: 'Selected cards',

  card: 'card',
  cardCount: (count) => plural(count, 'card'),
  addCard: 'Add card',
  addCardTo: (column) => `Add card to ${column}`,
  cardTitlePlaceholder: 'Card title',
  cardActions: (title) => `Actions for ${title}`,
  selectCard: (title) => `Select ${title}`,
  selected: 'Selected',
  untitledCard: 'Untitled card',
  locked: 'Locked',
  blocked: 'Blocked',
  overdue: 'Overdue',
  due: (date) => `Due ${date}`,
  priority: (label) => `Priority: ${label}`,
  progress: 'Progress',
  checklistProgress: (done, total) => `${done} of ${total} checklist items done`,
  commentCount: (count) => plural(count, 'comment'),
  attachmentCount: (count) => plural(count, 'attachment'),
  voteCount: (count) => plural(count, 'vote'),
  saving: 'Saving',
  fromTemplate: 'Create from template',
  dragHandle: (title) => `Drag ${title}`,
  dragInstructions:
    'Press space to pick up the card, arrow keys to move it, space to drop it and escape to cancel. Press enter to open the card.',

  addColumn: 'Add column',
  addSwimlane: 'Add swimlane',
  columnTitlePlaceholder: 'Column title',
  swimlaneTitlePlaceholder: 'Swimlane title',
  columnActions: (title) => `Actions for column ${title}`,
  swimlaneActions: (title) => `Actions for swimlane ${title}`,
  collapseColumn: (title) => `Collapse column ${title}`,
  expandColumn: (title) => `Expand column ${title}`,
  collapseSwimlane: (title) => `Collapse swimlane ${title}`,
  expandSwimlane: (title) => `Expand swimlane ${title}`,
  resizeColumn: (title) => `Resize column ${title}`,
  resizeSwimlane: (title) => `Resize swimlane ${title}`,
  unassigned: 'No swimlane',
  noValue: {
    assignee: 'Unassigned',
    label: 'No label',
    priority: 'No priority',
    type: 'No type',
  },
  limitAbove: (count, max) => `${count} cards, over the limit of ${max}`,
  limitBelow: (count, min) => `${count} cards, below the minimum of ${min}`,
  cell: (column, swimlane, count) =>
    `${swimlane ? `${column}, ${swimlane}` : column}, ${plural(count, 'card')}`,

  open: 'Open',
  rename: 'Rename',
  duplicate: 'Duplicate',
  delete: 'Delete',
  moveTo: 'Move to',
  moveUp: 'Move up',
  moveDown: 'Move down',
  moveToTop: 'Move to top',
  moveToBottom: 'Move to bottom',
  moveLeft: 'Move left',
  moveRight: 'Move right',
  select: 'Select',
  selectAll: 'Select all cards',
  clearSelection: 'Clear selection',
  lock: 'Lock',
  unlock: 'Unlock',
  hideColumn: 'Hide column',
  showHiddenColumns: 'Show hidden columns',
  collapseAll: 'Collapse all swimlanes',
  expandAll: 'Expand all swimlanes',
  undo: 'Undo',
  redo: 'Redo',
  refresh: 'Refresh',
  exportJson: 'Export as JSON',
  exportCsv: 'Export as CSV',
  import: 'Import from JSON',
  moreActions: 'More actions',
  vote: 'Vote',
  removeVote: 'Remove vote',
  assignTo: 'Assign to',
  setPriority: 'Set priority',
  setLabels: 'Set labels',

  search: 'Search cards',
  clearSearch: 'Clear search',
  filters: 'Filters',
  clearFilters: 'Clear filters',
  clearField: 'Clear',
  assignees: 'Assignees',
  labels: 'Labels',
  priorities: 'Priorities',
  types: 'Types',
  dueAfter: 'Due from',
  dueBefore: 'Due until',
  overdueOnly: 'Overdue only',
  blockedOnly: 'Blocked only',
  sort: 'Sort',
  sortManual: 'Manual order',
  sortFields: {
    title: 'Title',
    priority: 'Priority',
    dueDate: 'Due date',
    progress: 'Progress',
  },
  sortAscending: 'Ascending',
  sortDescending: 'Descending',
  groupBy: 'Group by',
  groupNone: 'No grouping',
  groupFields: {
    assignee: 'Assignee',
    label: 'Label',
    priority: 'Priority',
    type: 'Type',
  },
  views: 'Views',
  customView: 'Custom view',

  editCard: 'Edit card',
  newCard: 'New card',
  fields: {
    title: 'Title',
    description: 'Description',
    columnId: 'Status',
    swimlaneId: 'Swimlane',
    type: 'Type',
    priority: 'Priority',
    assigneeIds: 'Assignees',
    labelIds: 'Labels',
    startDate: 'Start date',
    dueDate: 'Due date',
    progress: 'Progress',
    color: 'Color',
    cover: 'Cover image URL',
    parentId: 'Parent card',
    checklist: 'Checklist',
    attachments: 'Attachments',
    dependencies: 'Dependencies',
    comments: 'Comments',
    votes: 'Votes',
    locked: 'Locked',
  },
  addChecklistItem: 'Add item',
  removeItem: (name) => `Remove ${name}`,
  addComment: 'Comment',
  commentPlaceholder: 'Write a comment',
  attachFiles: 'Attach files',
  addDependency: 'Add dependency',
  dependencyTypes: {
    'blocked-by': 'Blocked by',
    'relates-to': 'Relates to',
    duplicates: 'Duplicates',
  },
  blocks: 'Blocks',
  activity: 'Activity',
  noActivity: 'No activity yet',
  save: 'Save',
  cancel: 'Cancel',
  close: 'Close',
  create: 'Create',
  confirm: 'Confirm',
  unknownUser: 'Unknown user',
  activityActions: {
    created: 'created',
    updated: 'changed',
    moved: 'moved',
    deleted: 'deleted',
  },
  activityChanges: (fields) => `changed ${fields}`,
  activitySources: {
    undo: 'Undo',
    redo: 'Redo',
    remote: 'Remote',
  },
  discardTitle: 'Discard changes?',
  discardMessage: 'The card has changes that are not saved.',
  discard: 'Discard',

  loading: 'Loading board',
  loadError: 'The board could not be loaded',
  retry: 'Try again',
  dismiss: 'Dismiss',
  emptyBoard: 'This board has no columns',
  emptyBoardDescription: 'Add a column to get started.',
  emptyColumn: 'No cards',
  noResults: 'No cards match',
  noResultsDescription: 'Change the search or the filters to see more cards.',
  loadMore: 'Load more',
  loadingMore: 'Loading more cards',

  deleteCardsTitle: (count) => (count === 1 ? 'Delete card' : `Delete ${count} cards`),
  deleteCardsMessage: (count) =>
    count === 1
      ? 'The card is removed from the board.'
      : `${count} cards are removed from the board.`,
  deleteColumnTitle: (title) => `Delete column ${title}`,
  deleteColumnMessage: (count) =>
    count === 0
      ? 'The column is removed from the board.'
      : `The column is removed together with its ${plural(count, 'card')}.`,
  deleteSwimlaneTitle: (title) => `Delete swimlane ${title}`,
  deleteSwimlaneMessage: (count) =>
    count === 0
      ? 'The swimlane is removed from the board.'
      : `The swimlane is removed. Its ${plural(count, 'card')} stay on the board without a swimlane.`,
  importError: 'The file could not be imported',

  announcePickUp: (title, position, total, column) =>
    `Picked up ${title}. Position ${position} of ${total} in ${column}.`,
  announceMove: (title, position, total, column) =>
    `${title} is at position ${position} of ${total} in ${column}.`,
  announceDrop: (title, position, total, column) =>
    `${title} was dropped at position ${position} of ${total} in ${column}.`,
  announceRejected: (reason) => `Not possible. ${reason}`,
  announceCancel: (title) => `Moving ${title} was cancelled.`,
  announceMoved: (title, column) => `${title} was moved to ${column}.`,

  rejections: {
    'read-only': 'The board is read-only.',
    'permission-denied': 'You do not have permission to do this.',
    locked: 'This item is locked.',
    'not-found': 'This item no longer exists.',
    'drag-disabled': 'Cards cannot be moved out of this column.',
    'drop-disabled': 'Cards cannot be added here.',
    'transition-not-allowed': 'The workflow does not allow this move.',
    'required-fields': 'Some required fields are empty.',
    'max-limit': 'The limit of cards in progress is reached.',
    'min-limit': 'The number of cards would fall below the minimum.',
    blocked: 'Another card has to be finished first.',
    'dependency-cycle': 'The cards would wait for each other.',
    invalid: 'The value is not valid.',
    rule: 'A rule of this board prevents the change.',
    cancelled: 'The change was cancelled.',
    adapter: 'The change could not be saved and was reverted.',
  },
  requiredFields: (fields) => `Fill in first: ${fields}.`,
}

export function mergeKanbanLabels(overrides?: KanbanLabelsOverride): KanbanLabels {
  if (!overrides) {
    return DEFAULT_KANBAN_LABELS
  }

  const merged: Record<string, unknown> = { ...DEFAULT_KANBAN_LABELS }

  Object.entries(overrides).forEach(([key, value]) => {
    const current = merged[key]

    if (value !== undefined) {
      merged[key] =
        typeof current === 'object' && typeof value === 'object' ? { ...current, ...value } : value
    }
  })

  return merged as unknown as KanbanLabels
}

/** Heading of a field, for forms, messages and activity. */
export function getFieldLabel(labels: KanbanLabels, field: string): string {
  return labels.fields[field] ?? field.replace(/^data\./, '')
}

export function getRejectionMessage(labels: KanbanLabels, rejection: KanbanRejection): string {
  if (rejection.message) {
    return rejection.message
  }

  return rejection.fields?.length
    ? labels.requiredFields(
        rejection.fields.map((field) => getFieldLabel(labels, field)).join(', '),
      )
    : labels.rejections[rejection.code]
}
