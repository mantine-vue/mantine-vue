import type { Frontmatter } from '@/types'

const PACKAGE = '@mantine-vue/kanban'

export const KANBAN_MDX_DATA: Record<string, Frontmatter> = {
  KanbanGettingStarted: {
    title: 'Getting started with the Vue Kanban board',
    package: PACKAGE,
    slug: '/kanban/getting-started',
    description:
      'Install the Mantine Vue Kanban board, render a Vue 3 board with drag and drop and bind its cards and columns with v-model.',
    docs: 'kanban/getting-started.mdx',
    searchTags: 'vue kanban, vue 3 kanban board, trello, task board, installation, getting started',
  },
  Kanban: {
    title: 'Kanban component',
    package: PACKAGE,
    slug: '/kanban/kanban',
    props: ['Kanban'],
    styles: ['Kanban'],
    description:
      'Vue 3 Kanban component with controlled state, search, filters, sorting, saved views, undo and redo, events, slots and compound parts.',
    source: '@mantine-vue/kanban/src/components/Kanban/Kanban.ts',
    docs: 'kanban/kanban.mdx',
    searchTags:
      'kanban component, board, props, events, slots, views, filters, search, sort, undo, redo',
  },
  KanbanColumns: {
    title: 'Kanban columns and swimlanes',
    package: PACKAGE,
    slug: '/kanban/columns-and-swimlanes',
    description:
      'Nest, collapse, resize and reorder Kanban columns and swimlanes, group cards by any field, set WIP limits and show aggregated values.',
    docs: 'kanban/columns-and-swimlanes.mdx',
    searchTags: 'columns, swimlanes, nested columns, grouping, wip limit, aggregation, summary',
  },
  KanbanCards: {
    title: 'Kanban cards and forms',
    package: PACKAGE,
    slug: '/kanban/cards',
    description:
      'Show custom fields on Kanban cards, edit them in a configurable form, and use templates, checklists, comments and dependencies.',
    docs: 'kanban/cards.mdx',
    searchTags:
      'card fields, card editor, form, templates, checklist, comments, attachments, dependencies, bulk',
  },
  KanbanDragAndDrop: {
    title: 'Kanban drag and drop',
    package: PACKAGE,
    slug: '/kanban/drag-and-drop',
    description:
      'Drag cards, columns and swimlanes, move cards with the keyboard and transfer cards between Kanban boards.',
    docs: 'kanban/drag-and-drop.mdx',
    searchTags:
      'drag and drop, multi drag, touch, keyboard, drag handle, auto scroll, collision detection, multiple boards',
  },
  KanbanWorkflow: {
    title: 'Kanban workflow, rules and permissions',
    package: PACKAGE,
    slug: '/kanban/workflow',
    description:
      'Restrict Kanban transitions, enforce business rules, automate field changes, set role-based permissions and keep an activity history.',
    docs: 'kanban/workflow.mdx',
    searchTags:
      'workflow, transitions, rules, validation, permissions, rbac, roles, read only, audit, activity, interceptor',
  },
  KanbanBackend: {
    title: 'Connect the Kanban board to a backend',
    package: PACKAGE,
    slug: '/kanban/backend',
    description:
      'Load Kanban cards page by page, save changes optimistically with rollback and receive real-time updates through a typed adapter.',
    docs: 'kanban/backend.mdx',
    searchTags:
      'backend, adapter, rest api, optimistic update, rollback, real time, websocket, server side, import, export',
  },
  KanbanUseKanban: {
    title: 'use-kanban',
    package: PACKAGE,
    slug: '/kanban/use-kanban',
    description:
      'Control a Kanban board from outside or build your own interface with the headless useKanban composable, its state, actions and checks.',
    docs: 'kanban/use-kanban.mdx',
    searchTags: 'useKanban, headless kanban, composable, controller, programmatic control',
  },
  KanbanCustomization: {
    title: 'Customize the Kanban board',
    package: PACKAGE,
    slug: '/kanban/customization',
    description:
      'Style the Kanban board with the Mantine theme and Styles API, replace its content with slots and add menu actions and shortcuts.',
    docs: 'kanban/customization.mdx',
    searchTags:
      'theme, styles api, slots, compound components, context menu, actions, shortcuts, icons, labels, i18n',
  },
  KanbanAccessibility: {
    title: 'Kanban accessibility, mobile and RTL',
    package: PACKAGE,
    slug: '/kanban/accessibility',
    description:
      'Use the Kanban board with the keyboard, a screen reader or touch, and adapt it to small screens, right-to-left text and other languages.',
    docs: 'kanban/accessibility.mdx',
    searchTags:
      'accessibility, wcag, keyboard, screen reader, touch, mobile, responsive, rtl, localization',
  },
  KanbanPerformance: {
    title: 'Kanban architecture and performance',
    package: PACKAGE,
    slug: '/kanban/performance',
    description:
      'Configure Kanban virtualization, tune card height estimates and render large boards on the server.',
    docs: 'kanban/performance.mdx',
    searchTags:
      'performance, virtualization, large boards, benchmark, architecture, ssr, tree shaking',
  },
  KanbanExamples: {
    title: 'Kanban board examples',
    package: PACKAGE,
    slug: '/kanban/examples',
    description:
      'Complete Vue Kanban examples: a CRM sales pipeline, an ERP purchase order workflow, project management and an issue tracker.',
    docs: 'kanban/examples.mdx',
    searchTags:
      'examples, crm, sales pipeline, erp, purchase orders, approval, project management, issue tracker',
  },
  KanbanFeatures: {
    title: 'Kanban features and limitations',
    package: PACKAGE,
    slug: '/kanban/features',
    description:
      'Review built-in Kanban features, optional adapter methods and limits of pagination, transfers and exports.',
    docs: 'kanban/features.mdx',
    searchTags: 'features, limitations, backend requirements, pagination, import, export',
  },
}
