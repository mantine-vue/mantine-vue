import type { StylesApiData } from '../types'

const KANBAN_VARS = {
  '--kb-accent': 'Controls color of selection, focus and drop targets',
  '--kb-accent-light': 'Controls background of selected cards and drop targets',
  '--kb-radius': 'Controls `border-radius` of cards and columns',
  '--kb-gap': 'Controls space between cards',
  '--kb-card-padding': 'Controls `padding` of cards',
  '--kb-compact-column-width': 'Controls width of columns in the compact layout',
}

export const KanbanStylesApi: StylesApiData<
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
> = {
  selectors: {
    root: 'Root element',
    portal: 'Dialogs that are rendered outside of the root',
    toolbar: 'Row above the board',
    toolbarEnd: 'Controls at the end of the toolbar',
    search: 'Search field',
    filters: 'Content of the filter popover',
    filterDates: 'Pair of date fields of the filters',
    viewport: 'Scrolling element that contains the board',
    board: 'Element with the width of all columns',
    header: 'Row with the column headers',
    columnHeader: 'Header of a column',
    columnHeaderMain: 'Title, dot and count of a column',
    columnDot: 'Dot in the color of the column',
    columnTitle: 'Title of a column',
    columnActions: 'Buttons of a column or swimlane',
    count: 'Number of cards',
    aggregations: 'Aggregated values',
    resizeHandle: 'Handle that resizes a column or swimlane',
    addColumn: 'Place of the button behind the last column',
    addSwimlane: 'Place of the button below the last swimlane',
    lane: 'Swimlane or group, and the only row of a board without them',
    laneHeader: 'Header of a swimlane',
    laneHeaderContent: 'Content of the header, which stays visible while scrolling sideways',
    laneTitle: 'Title of a swimlane',
    laneToggle: 'Button that collapses a swimlane',
    laneCells: 'Row of cells',
    cell: 'Cards of one column in one swimlane',
    cellScroller: 'Scrolling part of a cell',
    cellList: 'List of cards',
    cellLimit: 'Limit of a single cell',
    cellEmpty: 'Text of a cell without cards',
    collapsedCell: 'Cell of a collapsed column',
    collapsedTitle: 'Title inside of a collapsed column',
    loadMore: 'Place of the control that loads more cards',
    addCard: 'Button that adds a card',
    composer: 'Inline form for a new card',
    composerActions: 'Buttons of the inline form',
    placeholder: 'Place where a dragged card would land',
    rejection: 'Reason why a card cannot be dropped',
    card: 'Card',
    cardItem: 'List item around a card',
    cardCover: 'Image of a card',
    cardContent: 'Everything below the image',
    cardLabels: 'Row of labels',
    cardLabel: 'Label',
    cardType: 'Type of a card',
    cardTitle: 'Title of a card',
    cardDescription: 'Description of a card',
    cardField: 'Custom field',
    cardFieldLabel: 'Name of a custom field',
    cardFooter: 'Row with the metadata',
    cardMeta: 'Piece of metadata, for example the due date',
    cardAssignees: 'Avatars',
    cardControls: 'Checkbox and menu of a card',
    cardHandle: 'Drag handle',
    dragOverlay: 'Preview that follows the pointer',
    dragTitle: 'Title of a dragged column or swimlane',
    dragCount: 'Number of dragged cards',
    selectionBar: 'Bar shown while cards are selected',
    selectionCount: 'Number of selected cards',
    notices: 'Region with feedback messages',
    noticeText: 'Text of a message',
    state: 'Loading, error and empty state',
    skeleton: 'Placeholder of a card while loading',
    empty: 'Message of an empty board',
    noResults: 'Message shown when no card matches',
    editor: 'Form of a card',
    editorFields: 'Grid of fields',
    editorField: 'Field',
    editorSection: 'Checklist, attachments, dependencies, comments or activity',
    editorSectionTitle: 'Heading of a section',
    editorRow: 'Row of a section',
    editorFooter: 'Buttons of the form',
    comment: 'Comment',
    commentHeader: 'Author and date of a comment',
    commentBody: 'Text of a comment',
    activity: 'Activity feed',
    activityItem: 'Entry of the activity feed',
    activityEmpty: 'Text of an empty activity feed',
  },

  vars: {
    root: KANBAN_VARS,
    portal: KANBAN_VARS,
  },

  modifiers: [
    { modifier: 'data-compact', selector: 'root', condition: 'The compact layout is active' },
    { modifier: 'data-scroll', selector: 'viewport', condition: 'Always, `column` or `board`' },
    {
      modifier: 'data-dragging',
      selector: ['viewport', 'card', 'columnHeader'],
      condition: 'A drag is in progress, or the element is dragged',
    },
    {
      modifier: 'data-collapsed',
      selector: ['cell', 'columnHeader', 'lane'],
      condition: 'The column or swimlane is collapsed',
    },
    {
      modifier: 'data-group',
      selector: 'columnHeader',
      condition: 'The column contains other columns',
    },
    {
      modifier: 'data-colored',
      selector: ['columnHeader', 'laneHeader', 'card'],
      condition: 'A color is set',
    },
    {
      modifier: 'data-limit',
      selector: ['columnHeader', 'cell'],
      condition: 'Counts are shown, the state of the limit: `ok`, `reached`, `above` or `below`',
    },
    { modifier: 'data-state', selector: 'count', condition: 'Always, the state of the limit' },
    { modifier: 'data-over', selector: 'cell', condition: 'Something is dragged over the cell' },
    {
      modifier: 'data-rejected',
      selector: 'cell',
      condition: 'What is dragged cannot be dropped here',
    },
    { modifier: 'data-selected', selector: 'card', condition: 'The card is selected' },
    {
      modifier: 'data-draggable',
      selector: ['card', 'columnHeader', 'laneHeader'],
      condition: 'The element can be dragged',
    },
    {
      modifier: 'data-blocked',
      selector: 'card',
      condition: 'An unfinished card has to be finished first',
    },
    { modifier: 'data-overdue', selector: 'card', condition: 'The due date has passed' },
    { modifier: 'data-locked', selector: 'card', condition: 'The card is locked' },
    {
      modifier: 'data-pending',
      selector: 'card',
      condition: 'The backend did not confirm a change yet',
    },
    { modifier: 'data-type', selector: 'card', condition: 'Always, `card.type`' },
    {
      modifier: 'data-insert',
      selector: ['columnHeader', 'laneHeader'],
      condition: 'Something would be dropped `before` or `after` it',
    },
    {
      modifier: 'data-field',
      selector: ['cardField', 'cardMeta'],
      condition: 'Always, the name of the field',
    },
    { modifier: 'data-alert', selector: 'cardMeta', condition: 'The value needs attention' },
    {
      modifier: 'data-variant',
      selector: 'placeholder',
      condition: 'Always, `dropIndicator` prop',
    },
    { modifier: 'data-axis', selector: 'resizeHandle', condition: 'Always, `x` or `y`' },
  ],
}
