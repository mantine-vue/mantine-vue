import type { GanttResolutionId } from './core/conflicts'
import type {
  GanttFeatures,
  GanttFilterOperator,
  GanttRejection,
  GanttRejectionCode,
  GanttConflictType,
  GanttConstraintType,
  GanttDependencyType,
  GanttTimeUnit,
  GanttEffortMode,
  GanttPanel,
  GanttRecurrence,
} from './types'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/**
 * Every user-visible string the extension renders on its own.
 *
 * Localize the chart by passing one `labels` object with the keys to replace.
 */
export const DEFAULT_GANTT_LABELS = {
  chart: 'Gantt chart',
  grid: 'Tasks',
  timeline: 'Timeline',
  toolbar: 'Toolbar',
  columns: {
    sequence: '#',
    wbs: 'WBS',
    name: 'Name',
    type: 'Type',
    start: 'Start',
    end: 'Finish',
    duration: 'Duration',
    progress: 'Progress',
    predecessors: 'Predecessors',
    successors: 'Successors',
    resources: 'Resources',
    scheduling: 'Scheduling',
    constraint: 'Constraint',
    constraintDate: 'Constraint date',
    deadline: 'Deadline',
    calendar: 'Calendar',
    effort: 'Work',
    priority: 'Priority',
    cost: 'Cost',
    fixedCost: 'Fixed cost',
    actualCost: 'Actual cost',
    budget: 'Budget',
    actualStart: 'Actual start',
    actualEnd: 'Actual finish',
    earlyStart: 'Early start',
    earlyEnd: 'Early finish',
    lateStart: 'Late start',
    lateEnd: 'Late finish',
    totalSlack: 'Total slack',
    freeSlack: 'Free slack',
    critical: 'Critical',
    baselineStart: 'Baseline start',
    baselineEnd: 'Baseline finish',
    startVariance: 'Start variance',
    endVariance: 'Finish variance',
    costVariance: 'Cost variance',
    project: 'Project',
    inactive: 'Inactive',
    note: 'Notes',
    level: 'Level',
  } as Record<string, string>,

  /* Values */
  taskTypes: { task: 'Task', milestone: 'Milestone', summary: 'Summary' } as Record<string, string>,
  schedulingModes: { auto: 'Automatic', manual: 'Manual' },
  constraints: {
    asap: 'As soon as possible',
    alap: 'As late as possible',
    snet: 'Start no earlier than',
    snlt: 'Start no later than',
    fnet: 'Finish no earlier than',
    fnlt: 'Finish no later than',
    mso: 'Must start on',
    mfo: 'Must finish on',
  } as Record<GanttConstraintType, string>,
  dependencyTypes: {
    FS: 'Finish to start',
    SS: 'Start to start',
    FF: 'Finish to finish',
    SF: 'Start to finish',
  } as Record<GanttDependencyType, string>,
  units: {
    minute: 'Minutes',
    hour: 'Hours',
    day: 'Days',
    week: 'Weeks',
    month: 'Months',
  } as Record<GanttTimeUnit, string>,

  /** Short units behind a number. */
  unitSuffixes: {
    minute: 'min',
    hour: 'h',
    day: 'd',
    week: 'w',
    month: 'mo',
  } as Record<GanttTimeUnit, string>,
  effortModes: {
    'fixed-duration': 'Fixed duration',
    'fixed-units': 'Fixed units',
    'fixed-effort': 'Fixed work',
  } as Record<GanttEffortMode, string>,
  frequencies: {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
    yearly: 'Yearly',
  } as Record<GanttRecurrence['frequency'], string>,
  zoomLevels: {
    years: 'Years',
    quarters: 'Quarters',
    months: 'Months',
    weeks: 'Weeks',
    days: 'Days',
    hours: 'Hours',
    minutes: 'Minutes',
  } as Record<string, string>,
  quarter: (quarter: number) => `Q${quarter}`,
  week: (week: number) => `W${week}`,
  yes: 'Yes',
  no: 'No',
  none: 'None',
  unnamed: 'Unnamed task',
  newTask: 'New task',
  newMilestone: 'New milestone',

  /* Toolbar and menus */
  addTask: 'Add task',
  addSubtask: 'Add subtask',
  addAbove: 'Add task above',
  addBelow: 'Add task below',
  addMilestone: 'Add milestone',
  addRow: 'Add a task',
  search: 'Search',
  clearSearch: 'Clear search',
  filter: 'Filter',
  addCondition: 'Add condition',
  removeCondition: 'Remove condition',
  clearFilters: 'Clear all',
  noConditions: 'Show only tasks that meet conditions.',
  filterField: 'Column',
  filterOperator: 'Condition',
  filterValue: 'Value',
  operators: {
    contains: 'contains',
    equals: 'is',
    'not-equals': 'is not',
    gt: 'is greater than',
    gte: 'is at least',
    lt: 'is less than',
    lte: 'is at most',
    empty: 'is empty',
    'not-empty': 'is not empty',
  } as Record<GanttFilterOperator, string>,
  dateOperators: { equals: 'is on', gte: 'is on or after', lte: 'is on or before' } as Partial<
    Record<GanttFilterOperator, string>
  >,
  sort: 'Sort',
  sortAscending: 'Sort ascending',
  sortDescending: 'Sort descending',
  clearSort: 'Clear sort',
  groupBy: 'Group',
  noGrouping: 'No grouping',
  groupByColumn: 'Group by this column',
  noValue: 'No value',
  columnSettings: 'Columns',
  hideColumn: 'Hide column',
  pinColumn: 'Pin column',
  unpinColumn: 'Unpin column',
  moveColumnLeft: 'Move left',
  moveColumnRight: 'Move right',
  columnMenu: (name: string) => `Options of ${name}`,
  resetColumns: 'Reset columns',
  zoom: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  zoomToFit: 'Zoom to fit',
  today: 'Today',
  goToToday: 'Go to today',
  view: 'View',
  layouts: { split: 'Grid and timeline', grid: 'Grid', timeline: 'Timeline' },
  layout: 'Layout',
  features: {
    dependencies: 'Dependencies',
    critical: 'Critical path',
    slack: 'Slack',
    baseline: 'Baseline',
    progressLine: 'Progress line',
    rollups: 'Rollups',
    deadlines: 'Deadlines',
    indicators: 'Indicators',
    labels: 'Labels',
    nonWorkingTime: 'Non-working time',
  } as Record<keyof GanttFeatures, string>,
  hideNonWorkingTime: 'Skip non-working time',
  panels: {
    none: 'No panel',
    histogram: 'Resource histogram',
    utilization: 'Resource utilization',
    's-curve': 'Progress curve',
  } as Record<GanttPanel, string>,
  panel: 'Panel',
  resizePanel: 'Resize panel',
  resizeGrid: 'Resize task list',
  fullscreen: 'Full screen',
  exitFullscreen: 'Exit full screen',
  undo: 'Undo',
  redo: 'Redo',
  plan: 'Plan',
  more: 'More',
  refresh: 'Reload',
  expandAll: 'Expand all',
  collapseAll: 'Collapse all',
  export: 'Export',
  import: 'Import',
  print: 'Print',
  exportFormats: {
    xlsx: 'Excel',
    csv: 'CSV',
    pdf: 'PDF',
    png: 'PNG image',
    svg: 'SVG image',
    xml: 'Microsoft Project XML',
    ics: 'Calendar (ICS)',
    json: 'JSON',
  } as Record<string, string>,

  /* Baselines, scenarios, leveling */
  baselines: 'Baselines',
  saveBaseline: 'Save baseline',
  baselineName: (count: number) => `Baseline ${count}`,
  noBaseline: 'No baseline',
  deleteBaseline: 'Delete baseline',
  scenarios: 'Scenarios',
  livePlan: 'Current plan',
  newScenario: 'New scenario',
  scenarioName: (count: number) => `Scenario ${count}`,
  scenarioActive: (name: string) =>
    `You are editing the scenario ${name}. The plan stays as it is.`,
  applyScenario: 'Apply to plan',
  leaveScenario: 'Back to plan',
  deleteScenario: 'Delete scenario',
  leveling: 'Resource leveling',
  levelResources: 'Level resources',
  levelWithinSlack: 'Level within slack',
  clearLeveling: 'Clear leveling',
  leveled: (count: number) =>
    count === 0 ? 'There was nothing to level.' : `${plural(count, 'task')} moved.`,

  /* Tasks */
  openTask: 'Edit task',
  duplicate: 'Duplicate',
  copy: 'Copy',
  cut: 'Cut',
  paste: 'Paste',
  delete: 'Delete',
  indent: 'Indent',
  outdent: 'Outdent',
  moveUp: 'Move up',
  moveDown: 'Move down',
  convertToMilestone: 'Convert to milestone',
  convertToTask: 'Convert to task',
  split: 'Split task',
  join: 'Join parts',
  merge: 'Merge tasks',
  link: 'Link tasks',
  unlink: 'Unlink tasks',
  setProgress: 'Progress',
  activate: 'Activate',
  deactivate: 'Deactivate',
  scheduleManually: 'Schedule manually',
  scheduleAutomatically: 'Schedule automatically',
  scrollToTask: 'Scroll to task',
  color: 'Color',
  defaultColor: 'Default',
  moreActions: 'Actions',
  selectTask: (name: string) => `Select ${name}`,
  selectAll: 'Select all',
  expand: (name: string) => `Expand ${name}`,
  collapse: (name: string) => `Collapse ${name}`,
  selection: (count: number) => `${count} selected`,
  clearSelection: 'Clear selection',
  taskCount: (count: number) => plural(count, 'task'),
  loadingChildren: 'Loading',
  readOnlyTask: 'Read-only',
  editing: (name: string) => `${name} is working on this task`,
  deleteDependency: 'Delete dependency',
  dependencyLabel: (from: string, to: string, type: string) => `${from} to ${to}, ${type}`,

  /* Editor */
  editTask: 'Edit task',
  editMilestone: 'Edit milestone',
  createTask: 'New task',
  tabs: {
    general: 'General',
    dependencies: 'Dependencies',
    resources: 'Resources',
    advanced: 'Advanced',
    notes: 'Notes',
  } as Record<string, string>,
  save: 'Save',
  cancel: 'Cancel',
  close: 'Close',
  dismiss: 'Dismiss',
  retry: 'Try again',
  unit: 'Unit',
  task: 'Task',
  lag: 'Lag',
  elapsed: 'Elapsed',
  addPredecessor: 'Add predecessor',
  addSuccessor: 'Add successor',
  removePredecessor: 'Remove predecessor',
  removeSuccessor: 'Remove successor',
  addResource: 'Add resource',
  removeResource: 'Remove resource',
  resource: 'Resource',
  units100: 'Units %',
  quantity: 'Quantity',
  amount: 'Amount',
  effortMode: 'Keep fixed',
  recurrence: 'Repeats',
  interval: 'Every',
  occurrences: 'Occurrences',
  until: 'Until',
  noRecurrence: 'Does not repeat',
  ignoreResourceCalendars: 'Ignore calendars of resources',
  rollup: 'Show on summary bar',
  projectCalendar: 'Calendar of the project',
  discardTitle: 'Discard changes',
  discardMessage: 'The changes in the form are lost.',
  discard: 'Discard',
  invalidDate: 'Enter a valid date or choose one from the calendar.',
  previousColumns: 'Show previous columns',
  nextColumns: 'Show next columns',
  peakAllocation: (load: string, capacity: string) => `Peak load ${load} · Capacity ${capacity}`,
  levelingHint: 'Leveling may delay tasks and move the project finish.',
  invalidValue: 'This value is not valid.',
  required: 'This field is required.',
  endBeforeStart: 'The finish is before the start.',

  /* Timeline */
  progressOf: (progress: number) => `${progress}% complete`,
  bar: (name: string, dates: string, details: string) =>
    [name, dates, details].filter(Boolean).join(', '),
  criticalTask: 'Critical',
  overdue: 'Past its deadline',
  statusDate: 'Status date',
  projectStart: 'Project start',
  projectEnd: 'Project finish',
  resizeStart: 'Change start',
  resizeEnd: 'Change finish',
  changeProgress: 'Change progress',
  createDependency: 'Create dependency',

  /* Resources */
  resourceLoad: (name: string, load: string, period: string) => `${name}, ${period}: ${load}`,
  capacity: 'Capacity',
  allocated: 'Allocated',
  overallocated: 'Overallocated',
  hours: (hours: string) => `${hours} h`,
  noResources: 'There are no resources to show.',
  planned: 'Planned',
  completed: 'Completed',
  budget: 'Budget',
  plannedValue: 'Planned value',
  earnedValue: 'Earned value',
  actualCost: 'Actual cost',
  schedulePerformance: 'SPI',
  costPerformance: 'CPI',
  estimateAtCompletion: 'Forecast',

  /* Conflicts */
  conflicts: 'Conflicts',
  noConflicts: 'There are no conflicts.',
  conflictCount: (count: number) => plural(count, 'conflict'),
  moreConflicts: (count: number) => `and ${count} more`,
  showTask: 'Show',
  conflictMessages: {
    cycle: (task: string) => `${task} waits for itself. One dependency is ignored.`,
    dependency: (task: string, other: string) =>
      `${task} is planned against its dependency on ${other}.`,
    constraint: (task: string) => `${task} does not meet its constraint.`,
    deadline: (task: string) => `${task} finishes after its deadline.`,
    'project-start': (task: string) => `${task} starts before the project.`,
    'project-end': (task: string) => `${task} finishes after the end of the project.`,
    'unsupported-dependency': (task: string) =>
      `${task} is a summary task. Its finish cannot depend on another task.`,
    overallocation: (_task: string, other: string) => `${other} is overallocated.`,
  } as Record<GanttConflictType, (task: string, other: string) => string>,
  resolutions: {
    'remove-dependency': 'Remove dependency',
    'deactivate-dependency': 'Deactivate dependency',
    'schedule-automatically': 'Schedule automatically',
    'remove-constraint': 'Remove constraint',
    'move-deadline': 'Move deadline',
    'follow-dependency': 'Move task',
    'level-resource': 'Level resource',
  } as Record<GanttResolutionId, string>,

  /* States */
  empty: 'There are no tasks yet',
  noResults: 'No task matches the search and filters',
  loading: 'Loading',
  loadError: 'The plan could not be loaded',
  importError: 'The file could not be imported',
  imported: (count: number, problems: number) =>
    `${plural(count, 'task')} imported.${problems > 0 ? ` ${plural(problems, 'value')} could not be read.` : ''}`,
  exportError: 'The file could not be created',
  deleteTitle: (count: number) => (count === 1 ? 'Delete task' : `Delete ${count} tasks`),
  deleteMessage: (count: number, nested: number) =>
    nested > 0
      ? `This also deletes ${plural(nested, 'subtask')}.`
      : count === 1
        ? 'The task is removed from the plan.'
        : `${count} tasks are removed from the plan.`,

  /* Screen readers */
  instructions:
    'Use the arrow keys to move between cells, Enter or F2 to edit, Space to select, and Shift F10 for actions.',
  announceSaved: (name: string) => `${name} was changed.`,
  announceMoved: (name: string, dates: string) => `${name}: ${dates}.`,
  announceDeleted: (count: number) => `${plural(count, 'task')} deleted.`,
  announceRows: (count: number) => `${plural(count, 'row')} shown.`,

  rejections: {
    'read-only': 'The plan is read-only.',
    'permission-denied': 'You do not have permission to do this.',
    'not-found': 'This task no longer exists.',
    'dependency-exists': 'These tasks are linked already.',
    'dependency-cycle': 'The tasks would wait for each other.',
    'dependency-self': 'A task cannot depend on itself.',
    'dependency-summary': 'The finish of a summary task cannot depend on another task.',
    'invalid-parent': 'A task cannot be moved into itself.',
    invalid: 'The value is not valid.',
    rule: 'A rule of this plan prevents the change.',
    cancelled: 'The change was cancelled.',
  } as Record<GanttRejectionCode, string>,
  saveError: 'The change could not be saved and was reverted.',
}

export type GanttLabels = typeof DEFAULT_GANTT_LABELS

export type GanttLabelsOverride = {
  [K in keyof GanttLabels]?: GanttLabels[K] extends (...args: any[]) => any
    ? GanttLabels[K]
    : GanttLabels[K] extends object
      ? Partial<GanttLabels[K]>
      : GanttLabels[K]
}

export function mergeGanttLabels(overrides?: GanttLabelsOverride): GanttLabels {
  if (!overrides) {
    return DEFAULT_GANTT_LABELS
  }

  const merged: Record<string, unknown> = { ...DEFAULT_GANTT_LABELS }

  Object.entries(overrides).forEach(([key, value]) => {
    const current = merged[key]

    if (value !== undefined) {
      merged[key] =
        typeof current === 'object' && typeof value === 'object' ? { ...current, ...value } : value
    }
  })

  return merged as GanttLabels
}

export const getRejectionMessage = (labels: GanttLabels, rejection: GanttRejection): string =>
  rejection.message ?? labels.rejections[rejection.code]
