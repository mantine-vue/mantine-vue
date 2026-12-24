import type { Frontmatter } from '@/types'

const PACKAGE = '@mantine-vue/gantt'

export const GANTT_MDX_DATA: Record<string, Frontmatter> = {
  GanttGettingStarted: {
    title: 'Getting started with the Vue Gantt chart',
    package: PACKAGE,
    slug: '/gantt/getting-started',
    description:
      'Install the Mantine Vue Gantt chart, render a Vue 3 project plan with dependencies and bind its tasks with v-model.',
    docs: 'gantt/getting-started.mdx',
    searchTags: 'vue gantt, vue 3 gantt chart, project plan, installation, getting started',
  },
  Gantt: {
    title: 'Gantt component',
    package: PACKAGE,
    slug: '/gantt/gantt',
    props: ['Gantt'],
    styles: ['Gantt'],
    description:
      'Vue 3 Gantt chart component with controlled state, events, compound parts, read-only and loading states and methods.',
    source: '@mantine-vue/gantt/src/components/Gantt/Gantt.ts',
    docs: 'gantt/gantt.mdx',
    searchTags: 'gantt component, props, events, slots, methods, v-model, parts',
  },
  GanttTasks: {
    title: 'Gantt tasks and projects',
    package: PACKAGE,
    slug: '/gantt/tasks',
    description:
      'Summary tasks, milestones, recurring and split tasks, custom task types, hierarchy and several projects in one Gantt chart.',
    docs: 'gantt/tasks.mdx',
    searchTags:
      'tasks, subtasks, summary, milestone, recurring, split, merge, wbs, portfolio, cross-project',
  },
  GanttScheduling: {
    title: 'Gantt scheduling engine',
    package: PACKAGE,
    slug: '/gantt/scheduling',
    description:
      'Schedule a Gantt chart with dependencies, lag, constraints, working calendars, critical path, slack and conflict resolution.',
    docs: 'gantt/scheduling.mdx',
    searchTags:
      'scheduling, dependencies, constraints, calendar, holidays, critical path, slack, backward, lag, lead',
  },
  GanttResources: {
    title: 'Gantt resources and costs',
    package: PACKAGE,
    slug: '/gantt/resources',
    description:
      'Assign people, machines and materials to Gantt tasks, find and level overallocation and follow costs and earned value.',
    docs: 'gantt/resources.mdx',
    searchTags:
      'resources, assignments, workload, histogram, utilization, leveling, overallocation, cost, budget, earned value, s-curve',
  },
  GanttTimeline: {
    title: 'Gantt timeline',
    package: PACKAGE,
    slug: '/gantt/timeline',
    description:
      'Zoom and scales, markers, highlighted ranges, overlays, custom bars, tooltips and drawings on the timeline of a Gantt chart.',
    docs: 'gantt/timeline.mdx',
    searchTags:
      'timeline, zoom, scale, markers, bars, tooltip, today, non-working time, infinite scroll',
  },
  GanttTaskList: {
    title: 'Gantt task list and columns',
    package: PACKAGE,
    slug: '/gantt/task-list',
    description:
      'Configure columns with custom fields, sort, filter, search and group the tree grid of a Gantt chart and save its views.',
    docs: 'gantt/task-list.mdx',
    searchTags:
      'tree grid, columns, custom fields, filter, sort, search, group, pin, reorder, aggregate, saved views',
  },
  GanttEditing: {
    title: 'Edit a Gantt chart',
    package: PACKAGE,
    slug: '/gantt/editing',
    description:
      'Edit cells and forms, change several tasks at once, copy and paste, undo and redo, and add menu actions and shortcuts.',
    docs: 'gantt/editing.mdx',
    searchTags:
      'inline editing, dialog, form, bulk, clipboard, undo, redo, context menu, shortcuts, actions',
  },
  GanttBaselines: {
    title: 'Gantt baselines and scenarios',
    package: PACKAGE,
    slug: '/gantt/baselines-and-scenarios',
    description:
      'Compare a Gantt chart with baselines, see progress against the status date and simulate what-if scenarios.',
    docs: 'gantt/baselines-and-scenarios.mdx',
    searchTags: 'baseline, variance, progress line, scenario, what-if, simulation, compare',
  },
  GanttRules: {
    title: 'Gantt rules and permissions',
    package: PACKAGE,
    slug: '/gantt/rules',
    description:
      'Validate changes of a Gantt chart with business rules, restrict them by role, confirm them and record who changed what.',
    docs: 'gantt/rules.mdx',
    searchTags:
      'rules, validation, permissions, roles, rbac, read only, audit, activity, interceptor',
  },
  GanttBackend: {
    title: 'Connect the Gantt chart to a backend',
    package: PACKAGE,
    slug: '/gantt/backend',
    description:
      'Load a plan, save changes with rollback, load subtasks on demand and receive real-time updates through a typed adapter.',
    docs: 'gantt/backend.mdx',
    searchTags:
      'backend, adapter, rest api, optimistic update, rollback, lazy loading, real time, websocket, presence, server side',
  },
  GanttImportExport: {
    title: 'Gantt import and export',
    package: PACKAGE,
    slug: '/gantt/import-export',
    description:
      'Export a Gantt chart to PDF, PNG, SVG, Excel, CSV, Microsoft Project, iCalendar and JSON, and import plans in the browser.',
    docs: 'gantt/import-export.mdx',
    searchTags: 'export, import, excel, xlsx, csv, pdf, png, microsoft project, mspdi, ical, print',
  },
  GanttUseGantt: {
    title: 'use-gantt',
    package: PACKAGE,
    slug: '/gantt/use-gantt',
    description:
      'Control a Gantt chart from outside or build your own interface with the headless useGantt composable.',
    docs: 'gantt/use-gantt.mdx',
    searchTags: 'useGantt, headless gantt, composable, controller, programmatic control',
  },
  GanttCustomization: {
    title: 'Customize the Gantt chart',
    package: PACKAGE,
    slug: '/gantt/customization',
    description:
      'Style the Gantt chart with the Mantine theme and Styles API, replace its content with slots and add your own parts.',
    docs: 'gantt/customization.mdx',
    searchTags: 'theme, styles api, slots, icons, compound components, labels',
  },
  GanttAccessibility: {
    title: 'Gantt accessibility, mobile and RTL',
    package: PACKAGE,
    slug: '/gantt/accessibility',
    description:
      'Use the Gantt chart with the keyboard, a screen reader or touch, and adapt it to small screens, right-to-left text and other languages.',
    docs: 'gantt/accessibility.mdx',
    searchTags:
      'accessibility, wcag, keyboard, screen reader, touch, mobile, responsive, rtl, localization, i18n',
  },
  GanttPerformance: {
    title: 'Gantt architecture and performance',
    package: PACKAGE,
    slug: '/gantt/performance',
    description:
      'How the Gantt chart renders 10,000 tasks, benchmarks of the scheduling engine, server rendering and bundle size.',
    docs: 'gantt/performance.mdx',
    searchTags:
      'performance, virtualization, large plans, benchmark, architecture, ssr, tree shaking',
  },
  GanttExamples: {
    title: 'Gantt chart examples',
    package: PACKAGE,
    slug: '/gantt/examples',
    description:
      'Complete Vue Gantt examples: a construction schedule, production planning in an ERP, a software release and resource planning.',
    docs: 'gantt/examples.mdx',
    searchTags:
      'examples, construction, erp, production planning, manufacturing, software, resource planning, project management',
  },
  GanttFeatures: {
    title: 'Gantt features and limitations',
    package: PACKAGE,
    slug: '/gantt/features',
    description:
      'Review the built-in features of the Gantt chart, what a backend has to provide and known limitations.',
    docs: 'gantt/features.mdx',
    searchTags:
      'features, limitations, backend requirements, comparison, microsoft project, primavera',
  },
}
