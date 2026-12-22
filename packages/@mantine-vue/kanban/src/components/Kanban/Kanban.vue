<script lang="ts">
import { createVarsResolver, getRadius, getThemeColor } from '@mantine-vue/core'

const defaultProps = {
  density: 'normal',
  layout: 'auto',
  compactBreakpoint: 640,
  scroll: 'column',
  columnWidth: 288,
  minColumnWidth: 200,
  maxColumnWidth: 640,
  headingOrder: 3,
  editor: 'drawer',
  addCardMode: 'inline',
  inlineEditing: true,
  confirmDelete: true,
  cardClick: 'open',
  selectable: true,
  collapsible: true,
  resizable: true,
  draggable: true,
  dropIndicator: 'placeholder',
  virtualize: 'auto',
  virtualizeThreshold: 40,
  estimatedCardHeight: 104,
  locale: 'en',
  withNotices: true,
} as const

/** Number of cards or cells from which `virtualize="auto"` skips whole swimlanes and columns. */
const LARGE_BOARD = 200

/** Space between cards and inside of them, in px. */
const DENSITY = {
  compact: { gap: 6, padding: 8 },
  normal: { gap: 8, padding: 12 },
  comfortable: { gap: 12, padding: 16 },
} as const

const varsResolver = createVarsResolver<any>((theme, { color, radius, density }) => {
  const accent = color ? theme.variantColorResolver({ color, theme, variant: 'light' }) : undefined
  const { gap, padding } = DENSITY[density as keyof typeof DENSITY]
  const vars = {
    '--kb-accent': color ? getThemeColor(color, theme) : undefined,
    '--kb-accent-light': accent?.background,
    '--kb-radius': radius !== undefined ? getRadius(radius) : undefined,
    '--kb-gap': `${gap}px`,
    '--kb-card-padding': `${padding}px`,
  }

  return { root: vars, portal: vars }
})

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, useAttrs, useSlots, watch } from 'vue'
import {
  Box,
  useDirection,
  useMantineTheme,
  useProps,
  useStyles,
  VisuallyHidden,
} from '@mantine-vue/core'
import { getHotkeyHandler, useId, useResizeObserver } from '@mantine-vue/hooks'
import {
  BUILT_IN_KANBAN_ACTION_MAP,
  DEFAULT_BOARD_MENU,
  DEFAULT_CARD_MENU,
  DEFAULT_COLUMN_MENU,
  DEFAULT_KANBAN_SHORTCUTS,
  DEFAULT_SELECTION_ACTIONS,
  DEFAULT_SWIMLANE_MENU,
} from '../../actions'
import { useBoardViewport } from '../../composables/use-board-viewport'
import { useKanban } from '../../composables/use-kanban'
import { useKanbanDnd } from '../../composables/use-kanban-dnd'
import { useKanbanUi } from '../../composables/use-kanban-ui'
import { isSameArray, toArray, toDay } from '../../core/utils'
import {
  createActionContext,
  getCardLayout,
  provideKanbanContext,
  type KanbanConfig,
  type KanbanContextValue,
  type KanbanView,
} from '../../Kanban.context'
import KanbanBoard from '../parts/KanbanBoard.vue'
import KanbanCardEditor from '../parts/KanbanCardEditor.vue'
import KanbanContextMenu from '../parts/KanbanContextMenu.vue'
import KanbanDialogs from '../parts/KanbanDialogs.vue'
import KanbanDragOverlay from '../parts/KanbanDragOverlay.vue'
import KanbanNotices from '../parts/KanbanNotices.vue'
import KanbanSelectionBar from '../parts/KanbanSelectionBar.vue'
import KanbanToolbar from '../parts/KanbanToolbar.vue'
import type { KanbanEmits, KanbanExposed, KanbanOwnProps, KanbanSlots } from './Kanban.types'
import classes from './Kanban.module.css'

defineOptions({
  name: 'Kanban',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<KanbanOwnProps<any>>(), {
  cards: undefined,
  defaultCards: undefined,
  columns: undefined,
  defaultColumns: undefined,
  swimlanes: undefined,
  defaultSwimlanes: undefined,
  controller: undefined,
  adapter: undefined,
  autoLoad: undefined,
  serverSide: undefined,
  optimistic: undefined,
  users: undefined,
  labelOptions: undefined,
  priorities: undefined,
  templates: undefined,
  currentUser: undefined,
  readOnly: undefined,
  disabled: undefined,
  permissions: undefined,
  rules: undefined,
  transitions: undefined,
  beforeChange: undefined,
  aggregations: undefined,
  groupings: undefined,
  hideEmptySwimlanes: undefined,
  cardFilter: undefined,
  getSearchText: undefined,
  sorters: undefined,
  search: undefined,
  filters: undefined,
  sort: undefined,
  groupBy: undefined,
  selectedIds: undefined,
  defaultView: undefined,
  views: undefined,
  persistKey: undefined,
  viewStorage: undefined,
  historyLimit: undefined,
  generateId: undefined,
  color: undefined,
  radius: undefined,
  density: undefined,
  layout: undefined,
  compactBreakpoint: undefined,
  scroll: undefined,
  columnWidth: undefined,
  minColumnWidth: undefined,
  maxColumnWidth: undefined,
  fluidColumns: undefined,
  headingOrder: undefined,
  sections: undefined,
  cardFields: undefined,
  editor: undefined,
  editorFields: undefined,
  addCardMode: undefined,
  inlineEditing: undefined,
  confirmDelete: undefined,
  cardClick: undefined,
  selectable: undefined,
  collapsible: undefined,
  resizable: undefined,
  draggable: undefined,
  isCardDraggable: undefined,
  withDragHandle: undefined,
  dropIndicator: undefined,
  dragGroup: undefined,
  mapIncomingCard: undefined,
  externalDrop: undefined,
  collisionDetection: undefined,
  autoScroll: undefined,
  activation: undefined,
  dropAnimation: undefined,
  virtualize: undefined,
  virtualizeThreshold: undefined,
  estimatedCardHeight: undefined,
  sortOptions: undefined,
  cardMenu: undefined,
  columnMenu: undefined,
  swimlaneMenu: undefined,
  boardMenu: undefined,
  selectionActions: undefined,
  actions: undefined,
  resolveMenu: undefined,
  shortcuts: undefined,
  icons: undefined,
  labels: undefined,
  locale: undefined,
  formatDate: undefined,
  loading: undefined,
  withNotices: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
})

const emit = defineEmits<KanbanEmits<any>>()
defineSlots<KanbanSlots<any>>()

const slots = useSlots()
const attrs = useAttrs()
const theme = useMantineTheme()
const { dir } = useDirection()
const props = useProps('Kanban', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'Kanban',
  props,
  classes,
  get className() {
    return attrs.class
  },
  get style() {
    return attrs.style as any
  },
  classNames: props.classNames as any,
  styles: props.styles as any,
  unstyled: props.unstyled,
  vars: props.vars as any,
  varsResolver,
})

const controller =
  props.controller ??
  useKanban<any>({
    cards: () => props.cards,
    defaultCards: props.defaultCards,
    onCardsChange: (cards) => emit('update:cards', cards),
    columns: () => props.columns,
    defaultColumns: props.defaultColumns,
    onColumnsChange: (columns) => emit('update:columns', columns),
    swimlanes: () => props.swimlanes,
    defaultSwimlanes: props.defaultSwimlanes,
    onSwimlanesChange: (swimlanes) => emit('update:swimlanes', swimlanes),
    adapter: () => props.adapter,
    autoLoad: props.autoLoad,
    serverSide: () => props.serverSide,
    optimistic: () => props.optimistic,
    users: () => props.users,
    labelOptions: () => props.labelOptions,
    priorities: () => props.priorities,
    templates: () => props.templates,
    currentUser: () => props.currentUser,
    readOnly: () => props.readOnly || props.disabled,
    permissions: computed(() => props.permissions),
    rules: () => props.rules,
    transitions: () => props.transitions,
    aggregations: () => props.aggregations,
    groupings: () => props.groupings,
    hideEmptySwimlanes: () => props.hideEmptySwimlanes,
    cardFilter: computed(() => props.cardFilter),
    getSearchText: (card) => props.getSearchText?.(card) ?? [],
    sorters: props.sorters,
    initialView: {
      ...props.defaultView,
      ...(props.search === undefined ? undefined : { search: props.search }),
      ...(props.filters === undefined ? undefined : { filters: props.filters }),
      ...(props.sort === undefined ? undefined : { sort: props.sort }),
      ...(props.groupBy === undefined ? undefined : { groupBy: props.groupBy }),
    },
    persistKey: props.persistKey,
    viewStorage: props.viewStorage,
    initialSelection: props.selectedIds,
    historyLimit: props.historyLimit,
    onBeforeChange: (operation) => props.beforeChange?.(operation),
    generateId: props.generateId,
    labels: () => props.labels,
  })

const { labels } = controller

const unsubscribe = [
  controller.on('change', (event) => emit('change', event)),
  controller.on('reject', (event) => emit('reject', event)),
  controller.on('error', (event) => emit('error', event)),
  controller.on('load', (event) => emit('load', event)),
  controller.on('activity', (record) => emit('activity', record)),
  controller.on('dragStart', (info) => emit('dragStart', info)),
  controller.on('dragEnd', (info) => emit('dragEnd', info)),
]

onBeforeUnmount(() => unsubscribe.forEach((stop) => stop()))

function syncProp<T>(
  source: () => T | undefined,
  state: { value: T },
  notify: (value: T) => void,
  isSame: (a: T, b: T) => boolean = Object.is,
) {
  watch(source, (value) => {
    if (value !== undefined && !isSame(value, state.value)) {
      state.value = value
    }
  })
  watch(
    () => state.value,
    (value) => {
      const current = source()

      if (current === undefined || !isSame(current, value)) {
        notify(value)
      }
    },
  )
}

syncProp(
  () => props.search,
  controller.search,
  (value) => emit('update:search', value),
)
syncProp(
  () => props.filters,
  controller.filters,
  (value) => emit('update:filters', value),
)
syncProp(
  () => props.sort,
  controller.sort,
  (value) => emit('update:sort', value),
)
syncProp(
  () => props.groupBy,
  controller.groupBy,
  (value) => emit('update:groupBy', value),
  isSameArray,
)
watch(
  () => props.selectedIds,
  (ids) => {
    if (ids) {
      controller.setSelection(ids)
    }
  },
)
watch(controller.selectedIds, (ids) => {
  if (!props.selectedIds || !isSameArray(props.selectedIds, [...ids])) {
    emit('update:selectedIds', [...ids])
  }
})

const { ref: root, rect } = useResizeObserver<HTMLElement>()
const viewportElement = shallowRef<HTMLElement | null>(null)

const setRootElement = (node: unknown) => {
  root.value = ((node as any)?.$el ?? node) as HTMLElement | null
}

/** A width of `0` means nothing was measured yet. The desktop layout is the safer assumption. */
const compact = computed(() => {
  if (props.layout !== 'auto') {
    return props.layout === 'compact'
  }

  return rect.value.width > 0 && rect.value.width < props.compactBreakpoint!
})

const rootVars = computed(() =>
  compact.value
    ? {
        // The next column peeks in, which shows that there is one.
        '--kb-compact-column-width': rect.value.width
          ? `${Math.round(Math.min(rect.value.width * 0.86, 420))}px`
          : '86vw',
      }
    : undefined,
)

const isRtl = () => dir.value === 'rtl'

/**
 * Whether swimlanes and columns outside of the visible area are skipped. A small board is always
 * complete, so that the browser and screen readers find every card.
 */
const isLargeBoard = computed(() => {
  if (props.virtualize !== 'auto') {
    return !!props.virtualize
  }

  const cells = controller.visibleLanes.value.length * controller.columnLayout.value.tracks.length

  return cells > LARGE_BOARD || controller.visibleCards.value.length > LARGE_BOARD
})

const viewport = useBoardViewport({
  viewport: viewportElement,
  enabled: () => isLargeBoard.value,
})

const ui = useKanbanUi(controller, {
  root,
  confirmDelete: () => props.confirmDelete!,
  addCardMode: () => props.addCardMode!,
  hasEditor: () => props.editor !== 'none',
  withNotices: () => props.withNotices!,
  updateViewport: viewport.update,
  onNotice: (notice) => emit('notice', notice),
  onOpenCard: (card) => emit('cardOpen', card),
})

const dnd = useKanbanDnd(controller, {
  root,
  viewport: viewportElement,
  enabled: () => props.draggable! && !props.disabled,
  group: () => props.dragGroup,
  withHandle: () => !!props.withDragHandle,
  isCardDraggable: () => props.isCardDraggable,
  collisionDetection: () => props.collisionDetection,
  autoScroll: () => props.autoScroll,
  activation: () => props.activation,
  dropAnimation: () => props.dropAnimation,
  externalDrop: () => props.externalDrop,
  mapIncomingCard: () => props.mapIncomingCard,
  isRtl,
  announce: ui.announce,
  focusCard: (id) => void ui.focusCard(id),
})

/** Days have no time zone, so they are not shifted by the one of the browser. */
function parseDay(value: string) {
  const day = toDay(value)

  return new Date(day ? `${day}T00:00:00` : value)
}

const dateFormat = computed(
  () => new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' }),
)
const dateTimeFormat = computed(
  () => new Intl.DateTimeFormat(props.locale, { dateStyle: 'medium', timeStyle: 'short' }),
)

function format(formatter: Intl.DateTimeFormat, date: Date, fallback: string) {
  return Number.isNaN(date.getTime()) ? fallback : formatter.format(date)
}

const DEFAULT_CARD_FIELDS: NonNullable<KanbanOwnProps['cardFields']> = [
  'cover',
  'labels',
  'title',
  'description',
  'progress',
  'priority',
  'dueDate',
  'checklist',
  'comments',
  'attachments',
  'dependencies',
  'votes',
  'assignees',
]

const DEFAULT_EDITOR_FIELDS: NonNullable<KanbanOwnProps['editorFields']> = [
  'title',
  'description',
  'columnId',
  'swimlaneId',
  'priority',
  'assigneeIds',
  'labelIds',
  'startDate',
  'dueDate',
  'checklist',
  'attachments',
  'dependencies',
  'comments',
  'activity',
]

const DEFAULT_SORT_OPTIONS = [
  { field: 'title' },
  { field: 'priority' },
  { field: 'dueDate' },
  { field: 'progress' },
]

const withoutItems = <T>(items: readonly T[], excluded: readonly T[]) =>
  items.filter((item) => !excluded.includes(item))

const config = computed<KanbanConfig>(() => ({
  sections: {
    toolbar: true,
    search: true,
    filters: true,
    sort: true,
    groupBy: true,
    views: true,
    history: true,
    boardMenu: true,
    selectionBar: true,
    columnHeaders: true,
    counts: true,
    addColumn: false,
    addSwimlane: false,
    addCard: true,
    cardMenu: true,
    ...props.sections,
  },
  cardLayout: getCardLayout(props.cardFields ?? DEFAULT_CARD_FIELDS),
  editorFields: props.editorFields ?? DEFAULT_EDITOR_FIELDS,
  editor: props.editor!,
  sortOptions: props.sortOptions ?? DEFAULT_SORT_OPTIONS,
  views: props.views ?? [],
  loading: !!props.loading,
  selectable: props.selectable!,
  collapsible: props.collapsible!,
  resizable: props.resizable!,
  inlineEditing: props.inlineEditing!,
  draggable: props.draggable!,
  withDragHandle: !!props.withDragHandle,
  dropIndicator: props.dropIndicator!,
  cardClick: props.cardClick!,
  scroll: props.scroll!,
  virtualize: props.virtualize!,
  virtualizeThreshold: props.virtualizeThreshold!,
  estimatedCardHeight: props.estimatedCardHeight!,
  columnWidth: props.columnWidth!,
  fluidColumns: !!props.fluidColumns,
  minColumnWidth: props.minColumnWidth!,
  maxColumnWidth: props.maxColumnWidth!,
  headingOrder: props.headingOrder!,
  cardMenu:
    props.cardMenu ??
    withoutItems(DEFAULT_CARD_MENU, [
      ...(props.selectable ? [] : ['select']),
      ...(props.inlineEditing ? [] : ['rename']),
    ]),
  columnMenu:
    props.columnMenu ??
    withoutItems(DEFAULT_COLUMN_MENU, [
      ...(props.selectable ? [] : ['selectColumn']),
      ...(props.collapsible ? [] : ['collapseColumn']),
    ]),
  swimlaneMenu:
    props.swimlaneMenu ??
    withoutItems(DEFAULT_SWIMLANE_MENU, props.collapsible ? [] : ['collapseSwimlane']),
  boardMenu:
    props.boardMenu ??
    withoutItems(DEFAULT_BOARD_MENU, props.collapsible ? [] : ['collapseAll', 'expandAll']),
  selectionActions: props.selectionActions ?? DEFAULT_SELECTION_ACTIONS,
  actions: new Map([
    ...BUILT_IN_KANBAN_ACTION_MAP,
    ...(props.actions ?? []).map((action) => [action.id, action] as const),
  ]),
  resolveMenu: props.resolveMenu,
  icons: props.icons ?? {},
  formatDate: props.formatDate ?? ((value) => format(dateFormat.value, parseDay(value), value)),
  formatDateTime: (value) => format(dateTimeFormat.value, new Date(value), value),
}))

/** Parts of a card. Their styles are the same for every card. */
const CARD_SELECTORS = [
  'card',
  'cardItem',
  'cardCover',
  'cardContent',
  'cardLabels',
  'cardLabel',
  'cardType',
  'cardTitle',
  'cardDescription',
  'cardField',
  'cardFieldLabel',
  'cardFooter',
  'cardMeta',
  'cardAssignees',
  'cardControls',
  'cardHandle',
] as const

const cardStyles = computed(() =>
  Object.fromEntries(
    CARD_SELECTORS.map((selector) => [
      selector,
      getStyles(selector, { focusable: selector === 'card' }),
    ]),
  ),
)

const initialView = controller.getViewState()

/** Presentation that a view stands for. Sizes stay as they are unless the view has its own. */
function getViewTarget({ state }: KanbanView) {
  const { columnWidths: _widths, swimlaneHeights: _heights, ...view } = initialView

  return { ...view, ...state }
}

const activeViewId = computed(() => {
  const current: Record<string, unknown> = controller.getViewState() as any
  const match = config.value.views.find((view) =>
    Object.entries(getViewTarget(view)).every(
      ([key, value]) => JSON.stringify(value) === JSON.stringify(current[key]),
    ),
  )

  return match?.id ?? null
})

function applyView(view: KanbanView) {
  controller.setViewState(getViewTarget(view))
  emit('viewChange', view)
}

const instructionsId = `${useId().value}-instructions`

const context: KanbanContextValue = {
  controller,
  labels,
  config,
  ui,
  dnd,
  viewport,
  viewportElement,
  getStyles,
  cardStyles,
  compact,
  isRtl,
  // The filled shade of gray cannot be told from a dark background.
  getColor: (color) =>
    color === 'gray' ? 'var(--kb-neutral)' : color ? getThemeColor(color, theme.value) : undefined,
  gap: computed(() => DENSITY[props.density!].gap),
  activeViewId,
  applyView,
  onCardClick: (card, event) => emit('cardClick', card, event),
  instructionsId,
  slots,
}

provideKanbanContext(context)

const onHotkey = computed(() => {
  if (props.shortcuts === false) {
    return () => {}
  }

  const run = (id: string) => (event: KeyboardEvent) => {
    if ((id === 'rename' && !props.inlineEditing) || (id === 'selectColumn' && !props.selectable)) {
      return
    }

    const action = config.value.actions.get(id)
    const element = event.target as HTMLElement
    const cardId = element.closest<HTMLElement>('[data-card-id]')?.dataset.cardId
    const cards = cardId ? ui.getActionIds(cardId) : []
    const [first] = cards.flatMap((item) => controller.getCard(item) ?? [])
    const actionContext = createActionContext(context, 'card', {
      cards: cards.flatMap((item) => controller.getCard(item) ?? []),
      column: first ? controller.getColumn(first.columnId) : undefined,
    })

    if (
      action &&
      (action.visible?.(actionContext) ?? true) &&
      (action.enabled?.(actionContext) ?? true)
    ) {
      event.preventDefault()
      void ui.keepFocus(cards, () => action.run?.(actionContext))
    }
  }

  return getHotkeyHandler(
    Object.entries({ ...DEFAULT_KANBAN_SHORTCUTS, ...props.shortcuts }).flatMap(([id, hotkeys]) =>
      toArray(hotkeys).map(
        (hotkey) =>
          [hotkey, run(id), { preventDefault: false }] as [
            string,
            (event: KeyboardEvent) => void,
            { preventDefault: boolean },
          ],
      ),
    ),
  )
})

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement

  // Typing in a field belongs to the field, including `Delete` and undo.
  if (
    !event.defaultPrevented &&
    !target.closest?.('input, textarea, select, [contenteditable="true"]')
  ) {
    onHotkey.value(event)
  }
}

const setImportInput = (element: unknown) => {
  ui.importInput.value = element as HTMLInputElement | null
}

function onImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  // The same file can be chosen again.
  input.value = ''

  if (file) {
    void ui.importFile(file)
  }
}

const rootAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})

const exposed: KanbanExposed<any> = {
  controller,
  openCard: ui.actions.openCard,
  openNewCard: ui.actions.openNewCard,
  focusCard: ui.focusCard,
}

defineExpose(exposed)
</script>

<template>
  <Box
    v-bind="{ ...rootAttrs, ...getStyles('root') }"
    :ref="setRootElement"
    :style="[getStyles('root').style, rootVars]"
    role="region"
    :aria-label="(rootAttrs['aria-label'] as string | undefined) ?? labels.board"
    :aria-disabled="props.disabled || undefined"
    :inert="props.disabled || undefined"
    :mod="{
      compact,
      disabled: props.disabled,
      'read-only': controller.readOnly.value,
      selecting: controller.selectedIds.value.size > 0,
      dragging: !!dnd.drag.value,
    }"
    @keydown="onKeydown"
  >
    <slot :controller="controller" :compact="compact">
      <KanbanToolbar v-if="config.sections.toolbar" />
      <KanbanBoard />
      <KanbanSelectionBar v-if="config.sections.selectionBar && config.selectable" />
    </slot>

    <KanbanNotices />
    <KanbanDragOverlay />
    <KanbanContextMenu />
    <KanbanCardEditor v-if="config.editor !== 'none'" />
    <KanbanDialogs />

    <VisuallyHidden :id="instructionsId">{{ labels.dragInstructions }}</VisuallyHidden>
    <VisuallyHidden role="status" aria-live="assertive">{{ ui.message.value }}</VisuallyHidden>
    <input
      v-if="controller.can('board:import')"
      :ref="setImportInput"
      type="file"
      accept="application/json,.json"
      hidden
      @change="onImport"
    />
  </Box>
</template>
