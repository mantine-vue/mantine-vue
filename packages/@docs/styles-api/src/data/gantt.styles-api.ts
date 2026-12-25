import type { StylesApiData } from '../types'

const GANTT_VARS = {
  '--gantt-accent': 'Controls color of bars, selection and focus',
  '--gantt-accent-light': 'Controls background of selected rows and drop targets',
  '--gantt-radius': 'Controls `border-radius` of bars',
  '--gantt-bar-height': 'Controls `height` of bars',
}

export const GanttStylesApi: StylesApiData<
  | 'root'
  | 'portal'
  | 'toolbar'
  | 'toolbarEnd'
  | 'search'
  | 'filters'
  | 'filterRow'
  | 'filterFooter'
  | 'datePicker'
  | 'datePickerTime'
  | 'hint'
  | 'conflicts'
  | 'conflict'
  | 'conflictActions'
  | 'scenarioBar'
  | 'scenarioText'
  | 'scenarioMetric'
  | 'scenarioActions'
  | 'chart'
  | 'viewport'
  | 'content'
  | 'splitter'
  | 'empty'
  | 'loading'
  | 'grid'
  | 'gridHeader'
  | 'gridBody'
  | 'gridScrollbar'
  | 'headerGroups'
  | 'headerGroup'
  | 'headerRow'
  | 'headerCell'
  | 'sortIcon'
  | 'columnMenu'
  | 'columnResizer'
  | 'row'
  | 'rowControls'
  | 'rowHandle'
  | 'rowCheckbox'
  | 'rowIcon'
  | 'rowWarning'
  | 'pinnedCells'
  | 'cells'
  | 'cellTrack'
  | 'cell'
  | 'cellText'
  | 'cellEditor'
  | 'treeCell'
  | 'toggle'
  | 'toggleSpace'
  | 'dot'
  | 'count'
  | 'presence'
  | 'progress'
  | 'progressBar'
  | 'dropLine'
  | 'addRow'
  | 'timeline'
  | 'timelineHeader'
  | 'timelineBody'
  | 'scale'
  | 'tick'
  | 'tickLabel'
  | 'backdrop'
  | 'backdropContent'
  | 'gridLine'
  | 'nonWorkingTime'
  | 'timeRange'
  | 'timeRangeLabel'
  | 'markers'
  | 'marker'
  | 'markerLabel'
  | 'progressLine'
  | 'links'
  | 'link'
  | 'timelineRow'
  | 'bar'
  | 'barTrack'
  | 'barProgress'
  | 'barLabel'
  | 'barHandle'
  | 'progressHandle'
  | 'connector'
  | 'segment'
  | 'diamond'
  | 'outerLabel'
  | 'baseline'
  | 'slack'
  | 'deadline'
  | 'constraint'
  | 'indicator'
  | 'rollup'
  | 'ghost'
  | 'offscreen'
  | 'tooltip'
  | 'tooltipTitle'
  | 'tooltipList'
  | 'tooltipNote'
  | 'panel'
  | 'panelResizer'
  | 'panelHeader'
  | 'panelBody'
  | 'panelRows'
  | 'panelRow'
  | 'panelSide'
  | 'panelPlot'
  | 'panelTrack'
  | 'panelLine'
  | 'panelEmpty'
  | 'legend'
  | 'legendItem'
  | 'resource'
  | 'metrics'
  | 'load'
  | 'histogramBar'
  | 'curve'
  | 'selectionBar'
  | 'selectionCount'
  | 'notices'
  | 'noticeText'
  | 'editor'
  | 'editorFields'
  | 'editorField'
  | 'editorSection'
  | 'editorSectionTitle'
  | 'editorRow'
  | 'editorRowText'
  | 'editorFooter'
> = {
  selectors: {
    root: 'Root element',
    portal: 'Menus and dialogs that are rendered outside of the root',
    toolbar: 'Row above the chart',
    toolbarEnd: 'Controls at the end of the toolbar',
    search: 'Search field',
    filters: 'Content of the filter popover',
    filterRow: 'One condition of the filter',
    filterFooter: 'Buttons below the conditions',
    datePicker: 'Calendar below a date field',
    datePickerTime: 'Time below the calendar',
    hint: 'Explanation in an empty popover',
    conflicts: 'Content of the popover with conflicts',
    conflict: 'One conflict',
    conflictActions: 'Buttons that solve a conflict',
    scenarioBar: 'Bar above the chart while a scenario is open',
    scenarioText: 'Name of the scenario',
    scenarioMetric: 'One value that is compared with the plan',
    scenarioActions: 'Buttons of the bar',
    chart: 'Task list, timeline and panel',
    viewport: 'Scrolling element that contains the task list and the timeline',
    content: 'Element with the height of all rows',
    splitter: 'Line between the task list and the timeline',
    empty: 'Message of a plan without tasks or results',
    loading: 'Overlay while the plan is loading or could not be loaded',
    grid: 'Task list',
    gridHeader: 'Header of the task list',
    gridBody: 'Rows of the task list',
    gridScrollbar: 'Horizontal scrollbar of the task list',
    headerGroups: 'Row with the headings above several columns',
    headerGroup: 'Heading above several columns',
    headerRow: 'Row with the column headings',
    headerCell: 'Heading of a column',
    sortIcon: 'Direction of the sort',
    columnMenu: 'Button that opens the menu of a column',
    columnResizer: 'Handle that changes the width of a column',
    row: 'Row of the task list',
    rowControls: 'Handle and check box in front of a row',
    rowHandle: 'Handle that moves a row',
    rowCheckbox: 'Check box that selects a task',
    rowIcon: 'Icon in front of the name of a task',
    rowWarning: 'Icon of a task with a conflict',
    pinnedCells: 'Cells that stay in place',
    cells: 'Cells that scroll horizontally',
    cellTrack: 'Element that is moved while the cells scroll',
    cell: 'Cell of the task list',
    cellText: 'Text of a cell',
    cellEditor: 'Input in a cell',
    treeCell: 'Content of the cell with the name',
    toggle: 'Button that expands a task or group',
    toggleSpace: 'Space of the button in front of tasks without children',
    dot: 'Dot in the color of a group or resource',
    count: 'Number of tasks in a group',
    presence: 'Avatars of others who work on a task',
    progress: 'Cell with the progress',
    progressBar: 'Bar in the cell with the progress',
    dropLine: 'Line at the place a row or column is moved to',
    addRow: 'Row below the last task that adds one',
    timeline: 'Timeline',
    timelineHeader: 'Header of the timeline',
    timelineBody: 'Bars, dependencies and overlays',
    scale: 'One row of the header',
    tick: 'One cell of the header',
    tickLabel: 'Text of a cell of the header',
    backdrop: 'Layer behind the bars',
    backdropContent: 'Element that keeps the layer in place',
    gridLine: 'Vertical line',
    nonWorkingTime: 'Free days and nights',
    timeRange: 'Highlighted part of the timeline',
    timeRangeLabel: 'Label of a highlighted part',
    markers: 'Layer with vertical lines',
    marker: 'Vertical line at a date',
    markerLabel: 'Label of a vertical line',
    progressLine: 'Line that connects the progress of the tasks',
    links: 'Layer with the dependencies',
    link: 'Dependency',
    timelineRow: 'Row of the timeline',
    bar: 'Bar of a task',
    barTrack: 'Background of a bar',
    barProgress: 'Completed part of a bar',
    barLabel: 'Text inside of a bar',
    barHandle: 'Handle that changes the start or the end',
    progressHandle: 'Handle that changes the progress',
    connector: 'Circle that starts a dependency',
    segment: 'Part of a split or recurring task',
    diamond: 'Shape of a milestone',
    outerLabel: 'Text next to a bar',
    baseline: 'Dates of the baseline',
    slack: 'Time a task can move',
    deadline: 'Flag at a deadline',
    constraint: 'Mark at the date of a constraint',
    indicator: 'Mark of a task at a date',
    rollup: 'Task shown on its summary task',
    ghost: 'Place a dragged or changed bar comes from',
    offscreen: 'Button that scrolls to a bar outside of the screen',
    tooltip: 'Tooltip',
    tooltipTitle: 'Title of a tooltip',
    tooltipList: 'Values of a tooltip',
    tooltipNote: 'Note or conflict in a tooltip',
    panel: 'Panel below the chart',
    panelResizer: 'Handle that changes the height of the panel',
    panelHeader: 'Header of the panel',
    panelBody: 'Content of the panel',
    panelRows: 'Rows of the panel',
    panelRow: 'One resource',
    panelSide: 'Part of the panel below the task list',
    panelPlot: 'Part of the panel below the timeline',
    panelTrack: 'Element that follows the scroll position of the timeline',
    panelLine: 'Horizontal line with a label',
    panelEmpty: 'Message of a panel without data',
    legend: 'Explanation of the colors',
    legendItem: 'One color of the legend',
    resource: 'Name of a resource',
    metrics: 'Key figures of the panel',
    load: 'Utilization of a resource in a period',
    histogramBar: 'Bar of the histogram',
    curve: 'Line of the S-curve',
    selectionBar: 'Bar shown while several tasks are selected',
    selectionCount: 'Number of selected tasks',
    notices: 'Feedback messages',
    noticeText: 'Text of a message',
    editor: 'Content of the task form',
    editorFields: 'Grid with fields',
    editorField: 'One field',
    editorSection: 'Group of fields',
    editorSectionTitle: 'Heading of a group',
    editorRow: 'One dependency or resource',
    editorRowText: 'Name of a dependency or resource',
    editorFooter: 'Buttons of the form',
  },

  vars: {
    root: GANTT_VARS,
    portal: GANTT_VARS,
  },

  modifiers: [
    { modifier: 'data-compact', selector: 'root', condition: 'The compact layout is active' },
    { modifier: 'data-fullscreen', selector: 'root', condition: 'The chart fills the screen' },
    {
      modifier: 'data-kind',
      selector: 'bar',
      condition: 'Always, `task`, `summary` or `milestone`',
    },
    {
      modifier: 'data-critical',
      selector: ['bar', 'link'],
      condition: 'The task or dependency is on the critical path and the overlay is on',
    },
    { modifier: 'data-complete', selector: 'bar', condition: 'The progress is 100%' },
    { modifier: 'data-manual', selector: 'bar', condition: 'The task is scheduled manually' },
    { modifier: 'data-inactive', selector: ['bar', 'row'], condition: 'The task is inactive' },
    { modifier: 'data-split', selector: 'bar', condition: 'The task has several parts' },
    { modifier: 'data-editable', selector: 'bar', condition: 'The bar can be dragged' },
    { modifier: 'data-grabbed', selector: 'bar', condition: 'The bar is dragged' },
    {
      modifier: 'data-rejected',
      selector: 'bar',
      condition: 'The bar is dragged to a place that is not allowed',
    },
    {
      modifier: 'data-selected',
      selector: ['bar', 'row', 'timelineRow'],
      condition: 'The task is selected',
    },
    {
      modifier: 'data-hovered',
      selector: ['row', 'timelineRow'],
      condition: 'The pointer is over the row',
    },
    {
      modifier: 'data-dimmed',
      selector: ['bar', 'row'],
      condition: 'The task is only shown because of what is inside',
    },
    {
      modifier: 'data-odd',
      selector: ['row', 'timelineRow'],
      condition: 'The row has an odd index',
    },
    {
      modifier: 'data-group',
      selector: ['row', 'timelineRow'],
      condition: 'The row is the heading of a group',
    },
    { modifier: 'data-summary', selector: 'row', condition: 'The task has children' },
    {
      modifier: 'data-side',
      selector: ['barHandle', 'connector', 'outerLabel'],
      condition: 'Always, `start` or `end`',
    },
    {
      modifier: 'data-missed',
      selector: 'deadline',
      condition: 'The task finishes after its deadline',
    },
  ],
}
