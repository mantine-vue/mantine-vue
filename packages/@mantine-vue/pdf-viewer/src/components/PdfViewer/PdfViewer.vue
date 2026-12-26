<script lang="ts">
import { createVarsResolver, getRadius, getThemeColor } from '@mantine-vue/core'

const defaultProps = {
  enforceDocumentPermissions: true,
  confirmLinks: true,
  withDropzone: true,
  locale: 'en',
  layout: 'auto',
  compactBreakpoint: 720,
  maxCanvasPixels: 16_000_000,
  maxCachePixels: 32_000_000,
} as const

const varsResolver = createVarsResolver<any>((theme, { color, radius }) => {
  const accent = color ? theme.variantColorResolver({ color, theme, variant: 'light' }) : undefined
  const vars = {
    '--pdf-accent': color ? getThemeColor(color, theme) : undefined,
    '--pdf-accent-light': accent?.background,
    '--pdf-radius': radius !== undefined ? getRadius(radius) : undefined,
  }

  return { root: vars, portal: vars }
})

export { defaultProps, varsResolver }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useAttrs, useSlots, watch } from 'vue'
import { Box, useDirection, useProps, useStyles, VisuallyHidden } from '@mantine-vue/core'
import { getHotkeyHandler, useId, useResizeObserver } from '@mantine-vue/hooks'
import {
  BUILT_IN_PDF_ACTION_MAP,
  DEFAULT_PDF_MORE_MENU,
  DEFAULT_PDF_SHORTCUTS,
  isActionVisible,
  type PdfActionContext,
} from '../../actions'
import { downloadBlob } from '../../composables/create-output'
import { pickFile } from '../../composables/create-files'
import { createPdfTools } from '../../composables/create-tools'
import { createPdfUi, type PdfMode, type PdfTool } from '../../composables/create-ui'
import { usePdfFullscreen } from '../../composables/use-pdf-fullscreen'
import { usePdfViewer, type PdfDraft } from '../../composables/use-pdf-viewer'
import { applyMatrix, getBounds, getCorners } from '../../core/geometry'
import { createCanvasCache, createQueue } from '../../core/queue'
import { getSafeUrl, toArray } from '../../core/utils'
import { mergePdfLabels } from '../../labels'
import { providePdfContext, type PdfConfig, type PdfContextValue } from '../../PdfViewer.context'
import { providePdfRenderContext } from '../../render-context'
import type { PdfRect } from '../../types'
import PdfBody from '../parts/PdfBody.vue'
import PdfDialogs from '../parts/PdfDialogs.vue'
import PdfNotices from '../parts/PdfNotices.vue'
import PdfToolbar from '../parts/PdfToolbar.vue'
import PdfToolRow from '../parts/PdfToolRow.vue'
import type {
  PdfViewerEmits,
  PdfViewerExposed,
  PdfViewerOwnProps,
  PdfViewerSlots,
} from './PdfViewer.types'
import classes from './PdfViewer.module.css'

defineOptions({
  name: 'PdfViewer',
  inheritAttrs: false,
})

const rawProps = withDefaults(defineProps<PdfViewerOwnProps>(), {
  source: undefined,
  fileName: undefined,
  password: undefined,
  controller: undefined,
  engine: undefined,
  processor: undefined,
  contentEngine: undefined,
  ocr: undefined,
  fonts: undefined,
  plugins: undefined,
  user: undefined,
  users: undefined,
  permissions: undefined,
  readOnly: undefined,
  enforceDocumentPermissions: undefined,
  maxFileSize: undefined,
  historyLimit: undefined,
  resolveSource: undefined,
  drafts: undefined,
  draftDelay: undefined,
  signatureStorage: undefined,
  trustedCertificates: undefined,
  signOptions: undefined,
  page: undefined,
  zoom: undefined,
  rotation: undefined,
  spread: undefined,
  scrollMode: undefined,
  nightMode: undefined,
  defaultView: undefined,
  mode: undefined,
  sidebar: undefined,
  panel: undefined,
  fullscreen: undefined,
  color: undefined,
  radius: undefined,
  sections: undefined,
  modes: undefined,
  tools: undefined,
  stamps: undefined,
  colors: undefined,
  icons: undefined,
  moreMenu: undefined,
  actions: undefined,
  shortcuts: undefined,
  detector: undefined,
  languages: undefined,
  confirmLinks: undefined,
  openLink: undefined,
  withDropzone: undefined,
  labels: undefined,
  locale: undefined,
  layout: undefined,
  compactBreakpoint: undefined,
  maxCanvasPixels: undefined,
  maxCachePixels: undefined,
  classNames: undefined,
  styles: undefined,
  vars: undefined,
  unstyled: undefined,
})

const emit = defineEmits<PdfViewerEmits>()
defineSlots<PdfViewerSlots>()

const slots = useSlots()
const attrs = useAttrs()
const { dir } = useDirection()
const props = useProps('PdfViewer', defaultProps, rawProps)

const getStyles = useStyles({
  name: 'PdfViewer',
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

const isRtl = () => dir.value === 'rtl'
const labels = computed(() => mergePdfLabels(props.labels))

const controller =
  props.controller ??
  usePdfViewer({
    source: () => props.source,
    fileName: () => props.fileName,
    password: () => props.password,
    engine: props.engine,
    processor: props.processor,
    contentEngine: props.contentEngine,
    ocr: props.ocr,
    fonts: props.fonts,
    plugins: props.plugins,
    user: () => props.user,
    permissions: () => props.permissions,
    readOnly: () => props.readOnly,
    enforceDocumentPermissions: () => props.enforceDocumentPermissions,
    maxFileSize: props.maxFileSize,
    historyLimit: props.historyLimit,
    resolveSource: props.resolveSource,
    drafts: props.drafts,
    draftDelay: props.draftDelay,
    signatureStorage: props.signatureStorage,
    trustedCertificates: () => props.trustedCertificates,
    isRtl,
    defaultView: {
      ...props.defaultView,
      ...(props.page === undefined ? undefined : { page: props.page }),
      ...(props.zoom === undefined ? undefined : { zoom: props.zoom }),
      ...(props.rotation === undefined ? undefined : { rotation: props.rotation }),
      ...(props.spread === undefined ? undefined : { spread: props.spread }),
      ...(props.scrollMode === undefined ? undefined : { scrollMode: props.scrollMode }),
    },
  })

const { view, annotations, forms } = controller
const id = useId().value
const ui = createPdfUi(controller, () => labels.value, id)

if (props.mode) {
  ui.mode.value = props.mode
}

ui.sidebar.value = props.sidebar ?? null
ui.panel.value = props.panel ?? null

if (props.nightMode !== undefined) {
  view.nightMode.value = props.nightMode
}

/* Events */

const draft = shallowRef<PdfDraft | null>(null)

async function findDraft() {
  draft.value = null
  draft.value = await controller.drafts.find()
}

// A controller from outside may have opened its document already.
if (controller.status.value === 'ready' && !controller.isDirty.value) {
  void findDraft()
}

const unsubscribe = [
  controller.on('open', (event) => {
    emit('open', event)
    void findDraft()
  }),
  controller.on('close', () => {
    draft.value = null
    cache.clear()
    emit('close')
  }),
  controller.on('change', (event) => emit('change', event)),
  controller.on('activity', (event) => emit('activity', event)),
  controller.on('error', (event) => emit('error', event)),
  controller.on('save', (event) => emit('save', event)),
  controller.on('fieldClick', (event) => emit('fieldClick', event)),
]

onBeforeUnmount(() => {
  unsubscribe.forEach((stop) => stop())
  cache.clear()
})

watch(ui.notices, (list, before) => {
  const latest = list.at(-1)

  if (latest && latest.id !== before.at(-1)?.id) {
    emit('notice', latest)
  }
})
watch(annotations.selected, (list, before) => {
  if (list.length > 0 || before.length > 0) {
    emit('selectionChange', list)
  }
})

/* Props with `v-model` */

function syncProp<T>(
  source: () => T | undefined,
  state: () => T,
  apply: (value: T) => void,
  notify: (value: T) => void,
) {
  watch(source, (value) => {
    if (value !== undefined && value !== state()) {
      apply(value)
    }
  })
  watch(state, (value) => {
    if (source() !== value) {
      notify(value)
    }
  })
}

syncProp(
  () => props.page,
  () => view.pageIndex.value + 1,
  (page) => view.goTo(page - 1),
  (page) => emit('update:page', page),
)
syncProp(
  () => props.zoom,
  () => view.zoom.value,
  (zoom) => view.setZoom(zoom),
  (zoom) => emit('update:zoom', zoom),
)
syncProp(
  () => props.rotation,
  () => view.rotation.value,
  (rotation) => {
    view.rotation.value = rotation
  },
  (rotation) => emit('update:rotation', rotation),
)
syncProp(
  () => props.spread,
  () => view.spread.value,
  view.setSpread,
  (spread) => emit('update:spread', spread),
)
syncProp(
  () => props.scrollMode,
  () => view.scrollMode.value,
  view.setScrollMode,
  (mode) => emit('update:scrollMode', mode),
)
syncProp(
  () => props.nightMode,
  () => view.nightMode.value,
  (active) => {
    view.nightMode.value = active
  },
  (active) => emit('update:nightMode', active),
)
syncProp(
  () => props.mode,
  () => ui.mode.value,
  ui.setMode,
  (mode) => emit('update:mode', mode),
)
syncProp(
  () => props.sidebar,
  () => ui.sidebar.value,
  (panel) => {
    ui.sidebar.value = panel
  },
  (panel) => emit('update:sidebar', panel),
)
syncProp(
  () => props.panel,
  () => ui.panel.value,
  (panel) => {
    ui.panel.value = panel
  },
  (panel) => emit('update:panel', panel),
)

const fullscreen = usePdfFullscreen(props.fullscreen)

syncProp(
  () => props.fullscreen,
  () => fullscreen.value,
  (active) => {
    fullscreen.value = active
  },
  (active) => emit('update:fullscreen', active),
)

const toggleFullscreen = () => {
  fullscreen.value = !fullscreen.value
}

/* A presentation fills the screen, and ends together with it. */

let wasFullscreen = false

watch(view.presenting, (active) => {
  if (active) {
    wasFullscreen = fullscreen.value
    fullscreen.value = true
    ui.setTool('select')
    ui.announce(labels.value.exitPresentation)
  } else if (!wasFullscreen) {
    fullscreen.value = false
  }
})
watch(fullscreen, (active) => {
  if (!active) {
    view.presenting.value = false
  }
})

/* Layout */

const { ref: root, rect } = useResizeObserver<HTMLElement>()

const setRootElement = (node: unknown) => {
  root.value = ((node as any)?.$el ?? node) as HTMLElement | null
}

/** A width of `0` means nothing was measured yet. The desktop layout is the safer assumption. */
const compact = computed(() =>
  props.layout === 'auto'
    ? rect.value.width > 0 && rect.value.width < props.compactBreakpoint!
    : props.layout === 'compact',
)

const DEFAULT_COLORS = [
  '#212529',
  '#868e96',
  '#e03131',
  '#e8590c',
  '#ffd43b',
  '#2f9e44',
  '#1971c2',
  '#9c36b5',
]
const DEFAULT_LANGUAGES = [
  { value: 'eng', label: 'English' },
  { value: 'deu', label: 'Deutsch' },
  { value: 'fra', label: 'Français' },
  { value: 'spa', label: 'Español' },
  { value: 'ita', label: 'Italiano' },
  { value: 'por', label: 'Português' },
  { value: 'ara', label: 'العربية' },
  { value: 'heb', label: 'עברית' },
  { value: 'rus', label: 'Русский' },
  { value: 'chi_sim', label: '简体中文' },
  { value: 'jpn', label: '日本語' },
]
const ALL_MODES: PdfMode[] = ['view', 'annotate', 'forms', 'edit', 'pages', 'sign', 'protect']

/** Groups of tools with at least one that may be used. */
const isModeUsable = (mode: PdfMode) =>
  ({
    view: () => true,
    annotate: () => controller.can('annotate'),
    forms: () =>
      controller.can('designForms') ||
      (controller.can('fillForms') && forms.fields.value.length > 0),
    edit: () => controller.can('editContent') || controller.can('metadata'),
    pages: () => controller.can('organizePages') || controller.can('export'),
    sign: () =>
      controller.can('sign') || !!controller.core.file.value?.inspection?.signedFields.length,
    protect: () => controller.can('redact') || controller.can('protect'),
  })[mode]()

const modes = computed(() => (props.modes ?? ALL_MODES).filter(isModeUsable))

// A permission may be taken away while its tools are in use.
watch(modes, (list) => {
  if (controller.status.value === 'ready' && !list.includes(ui.mode.value)) {
    ui.setMode(list[0] ?? 'view')
  }
})

const config = computed<PdfConfig>(() => ({
  sections: {
    toolbar: true,
    tools: true,
    sidebar: true,
    thumbnails: true,
    outline: true,
    attachments: true,
    layers: true,
    signatures: true,
    search: true,
    comments: true,
    pageNavigation: true,
    zoom: true,
    viewMenu: true,
    history: true,
    modes: true,
    open: true,
    download: true,
    print: true,
    more: true,
    fullscreen: true,
    selectionMenu: true,
    ...props.sections,
  },
  modes: modes.value,
  tools: props.tools,
  stamps: props.stamps,
  users: props.users ?? [],
  locale: props.locale!,
  colors: props.colors ?? DEFAULT_COLORS,
  icons: props.icons ?? {},
  moreMenu: props.moreMenu ?? DEFAULT_PDF_MORE_MENU,
  actions: new Map([
    ...BUILT_IN_PDF_ACTION_MAP,
    ...(props.actions ?? []).map((action) => [action.id, action] as const),
  ]),
  shortcuts: props.shortcuts === false ? {} : { ...DEFAULT_PDF_SHORTCUTS, ...props.shortcuts },
  detector: props.detector,
  languages: props.languages ?? DEFAULT_LANGUAGES,
  signOptions: props.signOptions,
  confirmLinks: props.confirmLinks!,
  openLink: props.openLink,
  // Phones have much less memory for canvases.
  maxCanvasPixels: compact.value
    ? Math.min(8_000_000, props.maxCanvasPixels!)
    : props.maxCanvasPixels!,
}))

/* Tools */

const getArea = (pageId: string, area: PdfRect) => {
  const index = controller.core.pageIndexes.value.get(pageId)
  const place = view.layout.value.pages.find((item) => item.index === index)
  const matrix = tools.getMatrix(pageId)

  if (!place || !matrix) {
    return null
  }

  const bounds = getBounds(getCorners(area).map((corner) => applyMatrix(matrix, corner)))

  return { ...bounds, x: bounds.x + place.x, y: bounds.y + place.y }
}

async function takeSnapshot(pageId: string, area: PdfRect) {
  const index = controller.core.pageIndexes.value.get(pageId)!

  await controller.attempt(async () => {
    const blob = await controller.output.captureArea(index, area)

    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      ui.notify(labels.value.snapshotCopied, 'success')
    } catch {
      // Not every browser lets a page write images to the clipboard.
      downloadBlob(blob, 'snapshot.png')
    }
  })
}

function handleArea(tool: PdfTool, pageId: string, area: PdfRect) {
  if (tool === 'marqueeZoom') {
    const target = getArea(pageId, area)

    if (target) {
      view.zoomToArea(target)
    }

    ui.finishTool()
  } else if (tool === 'snapshot') {
    void takeSnapshot(pageId, area)
    ui.finishTool()
  } else if (tool === 'link' || tool === 'digitalSignature' || tool === 'addText') {
    ui.area.value = { pageId, rect: area }
    ui.dialog.value = tool
  }
}

const tools = createPdfTools(controller, ui, { onArea: handleArea })

/* Links */

function openUrl(value: string) {
  const url = getSafeUrl(value)

  if (!url) {
    ui.notify(labels.value.invalidLink, 'error')
    return
  }

  const open = () => {
    if (props.openLink) {
      props.openLink(url)
    } else {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  if (!props.confirmLinks) {
    open()
    return
  }

  ui.confirm({
    title: labels.value.openLinkTitle,
    message: `${labels.value.openLinkText} ${url}`,
    confirmLabel: labels.value.open,
    onConfirm: open,
  })
}

const NAMED_ACTIONS: Record<string, () => void> = {
  NextPage: () => view.next(),
  PrevPage: () => view.previous(),
  FirstPage: () => view.goTo(0),
  LastPage: () => view.goTo(controller.pageList.value.length - 1),
  GoBack: () => view.back(),
  GoForward: () => view.forward(),
}

async function followLink(annotationId: string) {
  const annotation = annotations.get(annotationId)
  const link = annotation?.link

  if (!link) {
    return
  }

  if (link.type === 'url') {
    openUrl(link.url)
    return
  }

  if (link.type === 'page') {
    const index = controller.core.pageIndexes.value.get(link.pageId)

    if (index !== undefined) {
      view.goTo(index)
    }

    return
  }

  if (link.name.startsWith('action:')) {
    NAMED_ACTIONS[link.name.slice(7)]?.()
    return
  }

  const page = controller.pageList.value.find((item) => item.id === annotation.pageId)
  const file = page?.source ? controller.core.files.get(page.source) : undefined
  const target = await file?.document.getDestination(link.name).catch(() => null)
  const index = target
    ? controller.pageList.value.findIndex(
        (item) => item.source === page!.source && item.index === target.pageIndex,
      )
    : -1

  if (index !== -1) {
    view.goTo({ pageIndex: index, at: { x: target!.left, y: target!.top } })
  }
}

/* Actions and shortcuts */

const actionContext = computed<PdfActionContext>(() => ({
  controller,
  ui,
  labels: labels.value,
  pickFile,
  toggleFullscreen,
}))

function runAction(actionId: string) {
  const action = config.value.actions.get(actionId)
  const context = actionContext.value

  if (action && isActionVisible(action, context) && !action.isDisabled?.(context)) {
    void controller.attempt(() => action.run(context))
    return true
  }

  return false
}

const onHotkey = computed(() =>
  getHotkeyHandler(
    Object.entries(config.value.shortcuts).flatMap(([actionId, keys]) =>
      (keys === false ? [] : toArray(keys)).map(
        (hotkey) =>
          [
            hotkey,
            (event: KeyboardEvent) => {
              if (runAction(actionId)) {
                event.preventDefault()
              }
            },
            { preventDefault: false },
          ] as [string, (event: KeyboardEvent) => void, { preventDefault: boolean }],
      ),
    ),
  ),
)

const isTextField = (target: EventTarget | null) =>
  !!(target as HTMLElement | null)?.closest?.(
    'input:not([type="checkbox"], [type="radio"]), textarea, select, [contenteditable="true"]',
  )

/** Ends the innermost thing that is going on. */
function handleEscape() {
  if (tools.draft.value) {
    tools.cancelShape()
  } else if (view.presenting.value) {
    view.presenting.value = false
  } else if (ui.tool.value !== 'select') {
    ui.setTool('select')
  } else if (annotations.selection.value.size > 0 || forms.selection.value.size > 0) {
    annotations.select(null)
    forms.select(null)
  } else if (fullscreen.value) {
    fullscreen.value = false
  } else {
    return false
  }

  return true
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
}

function moveSelection(event: KeyboardEvent, [x, y]: [number, number]) {
  const step = event.shiftKey ? 10 : 1
  const movable = annotations.selected.value.filter(tools.canEdit).map(({ id: item }) => item)
  const fields =
    ui.mode.value === 'forms' && controller.can('designForms') ? forms.selected.value : []

  if (movable.length === 0 && fields.length === 0) {
    return false
  }

  void controller.attempt(() => {
    if (movable.length > 0) {
      annotations.move(movable, x * step, y * step, 'move:keys')
    }

    fields.forEach((field) =>
      field.widgets.forEach((widget) =>
        forms.setWidgetRect(
          field.id,
          widget.id,
          { ...widget.rect, x: widget.rect.x + x * step, y: widget.rect.y + y * step },
          `move:keys:${widget.id}`,
        ),
      ),
    )
  })

  return true
}

function removeSelection() {
  const { size } = annotations.selection.value

  if (size > 0) {
    void controller.attempt(() => {
      annotations.remove(annotations.selection.value)
      ui.announce(labels.value.announceRemoved(size))
    })
  } else if (ui.mode.value === 'pages' && controller.pages.selection.value.size > 0) {
    void controller.attempt(() => controller.pages.remove(controller.pages.selection.value))
  } else if (forms.selection.value.size > 0 && controller.can('designForms')) {
    void controller.attempt(() => forms.remove(forms.selection.value))
  } else {
    return false
  }

  return true
}

/** Keys that only have a meaning while something on a page is selected or a tool is active. */
function handlePageKey(event: KeyboardEvent) {
  const hasModifier = event.ctrlKey || event.metaKey
  const arrow = ARROWS[event.key]
  const isOnPage = !!(event.target as HTMLElement).closest('[data-pdf-viewport]')

  if (event.key === 'Escape') {
    return handleEscape()
  }

  if (view.presenting.value) {
    const isForward =
      event.key === ' ' ||
      event.key === (isRtl() ? 'ArrowLeft' : 'ArrowRight') ||
      event.key === 'ArrowDown'
    const isBackward =
      event.key === (isRtl() ? 'ArrowRight' : 'ArrowLeft') || event.key === 'ArrowUp'

    if (isForward) {
      view.next()
    } else if (isBackward) {
      view.previous()
    }

    return isForward || isBackward
  }

  if (event.key === 'Delete' || event.key === 'Backspace') {
    return removeSelection()
  }

  if (!isOnPage) {
    return false
  }

  if (event.key === 'Enter' && (event.target as HTMLElement).matches('[data-pdf-viewport]')) {
    return ui.tool.value !== 'select' && tools.placeAtCenter()
  }

  if (arrow && !hasModifier && !event.altKey) {
    return moveSelection(event, arrow)
  }

  if (!hasModifier || event.altKey) {
    return false
  }

  const key = event.key.toLowerCase()

  if (key === 'c' && annotations.selection.value.size > 0) {
    return annotations.copy() > 0
  }

  if (key === 'v') {
    const center = ui.getVisibleCenter()

    void (center && controller.attempt(() => annotations.paste(center.pageId)))

    return !!center
  }

  if (key === 'd' && annotations.selection.value.size > 0) {
    void controller.attempt(() => annotations.duplicate())
    return true
  }

  if (key === 'a' && ui.mode.value === 'annotate') {
    const page = controller.pageList.value[view.pageIndex.value]

    annotations.select(page ? annotations.forPage(page.id).map(({ id: item }) => item) : null)
    return true
  }

  return false
}

function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented) {
    return
  }

  // Typing in a field belongs to the field, including `Delete` and undo.
  if (isTextField(event.target)) {
    if (event.key === 'f' && (event.ctrlKey || event.metaKey)) {
      onHotkey.value(event)
    }

    return
  }

  if (handlePageKey(event)) {
    event.preventDefault()
    return
  }

  onHotkey.value(event)
}

/* Files that are dropped on the viewer */

const isDropping = ref(false)
const canDrop = (event: DragEvent) =>
  props.withDropzone &&
  controller.can('open') &&
  !!event.dataTransfer &&
  [...event.dataTransfer.types].includes('Files')

function onDragOver(event: DragEvent) {
  if (canDrop(event)) {
    event.preventDefault()
    isDropping.value = true
  }
}

function onDragLeave(event: DragEvent) {
  if (!root.value?.contains(event.relatedTarget as Node | null)) {
    isDropping.value = false
  }
}

function onDrop(event: DragEvent) {
  isDropping.value = false

  if (!canDrop(event)) {
    return
  }

  event.preventDefault()

  const files = [...event.dataTransfer!.files]
  const pdf = files.find((file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name))

  if (ui.mode.value === 'pages' && controller.can('organizePages')) {
    // In the organizer, files are added to the document.
    void controller.attempt(async () => {
      for (const file of files) {
        if (file.type.startsWith('image/')) {
          await controller.pages.insertImages([file])
        } else {
          await controller.pages.insertFrom(file)
        }
      }
    })
  } else if (pdf) {
    ui.openFile(pdf)
  } else {
    ui.notify(labels.value.errors.invalid, 'error')
  }
}

/* Screen readers */

let announceTimer: ReturnType<typeof setTimeout> | undefined

watch(view.pageLabel, (label) => {
  clearTimeout(announceTimer)
  announceTimer = setTimeout(
    () => ui.announce(labels.value.announcePage(label, controller.pageList.value.length)),
    500,
  )
})
onBeforeUnmount(() => clearTimeout(announceTimer))

const queue = createQueue(2)
const cache = createCanvasCache(() =>
  compact.value ? Math.min(12_000_000, props.maxCachePixels!) : props.maxCachePixels!,
)

const instructionsId = `${id}-instructions`

const context: PdfContextValue = {
  controller,
  ui,
  tools,
  labels,
  config,
  compact,
  isRtl,
  fullscreen,
  draft,
  getStyles,
  queue,
  cache,
  instructionsId,
  slots: slots as PdfContextValue['slots'],
  actionContext,
  runAction,
  followLink: (annotationId) => void followLink(annotationId),
  openUrl,
}

providePdfContext(context)
providePdfRenderContext({
  controller,
  maxPixels: () => config.value.maxCanvasPixels,
  queue,
  cache,
})

const rootAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})

/** The second row only shows up when there is something in it. */
const hasTools = computed(
  () =>
    controller.status.value === 'ready' &&
    config.value.sections.tools &&
    ui.mode.value !== 'pages' &&
    (ui.mode.value !== 'view' ||
      ui.tool.value !== 'select' ||
      !!slots.tools ||
      (compact.value && forms.fields.value.length > 0 && controller.can('fillForms'))),
)

defineExpose<PdfViewerExposed>({ controller, ui, toggleFullscreen, runAction })
</script>

<template>
  <Box
    v-bind="{ ...rootAttrs, ...getStyles('root') }"
    :ref="setRootElement"
    role="region"
    :aria-label="(rootAttrs['aria-label'] as string | undefined) ?? labels.viewer"
    :aria-busy="controller.status.value === 'loading' || undefined"
    :mod="{
      compact,
      fullscreen: fullscreen,
      presenting: view.presenting.value,
      mode: ui.mode.value,
      status: controller.status.value,
    }"
    @keydown="onKeydown"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <slot :controller="controller" :ui="ui" :compact="compact">
      <PdfToolbar v-if="config.sections.toolbar && !view.presenting.value" />
      <PdfToolRow v-if="hasTools && !view.presenting.value" />
      <PdfBody />
    </slot>

    <div v-if="isDropping" v-bind="getStyles('drop')">{{ labels.dropFile }}</div>
    <PdfNotices />
    <PdfDialogs />

    <VisuallyHidden :id="instructionsId">{{ labels.instructions }}</VisuallyHidden>
    <VisuallyHidden role="status" aria-live="polite">{{ ui.announcement.value }}</VisuallyHidden>
  </Box>
</template>
