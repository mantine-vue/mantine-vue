import { computed, ref, shallowRef, watch } from 'vue'
import { getVisibleBounds } from '../core/annotations'
import { getPageMatrix, invertMatrix } from '../core/geometry'
import { getPageGeometry } from '../core/pages'
import type {
  PdfAnnotationType,
  PdfFieldType,
  PdfMeasurementScale,
  PdfRect,
  PdfPoint,
} from '../types'
import type { PdfLabels } from '../labels'
import type { PdfController } from './use-pdf-viewer'

export type PdfMode = 'view' | 'annotate' | 'forms' | 'edit' | 'pages' | 'sign' | 'protect'

export type PdfTool =
  | 'select'
  | 'hand'
  | 'marqueeZoom'
  | 'snapshot'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'squiggly'
  | 'ink'
  | 'eraser'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'polyline'
  | 'polygon'
  | 'cloud'
  | 'note'
  | 'text'
  | 'stamp'
  | 'image'
  | 'signature'
  | 'link'
  | 'distance'
  | 'perimeter'
  | 'area'
  | 'field'
  | 'content'
  | 'addText'
  | 'crop'
  | 'redactText'
  | 'redactArea'
  | 'digitalSignature'

export type PdfSidebarPanel = 'thumbnails' | 'outline' | 'attachments' | 'layers' | 'signatures'
export type PdfSidePanel = 'search' | 'comments' | 'properties' | 'fields'

export type PdfDialog =
  | 'print'
  | 'signature'
  | 'digitalSignature'
  | 'protect'
  | 'metadata'
  | 'redact'
  | 'design'
  | 'stamp'
  | 'link'
  | 'scale'
  | 'split'
  | 'recognize'
  | 'shortcuts'
  | 'addText'

/** What the next click on a page places. */
export interface PdfPlacement {
  image?: string
  text?: string
  width: number
  height: number
  color?: string
}

export interface PdfNotice {
  id: number
  message: string
  kind: 'info' | 'success' | 'error'
}

export interface PdfConfirmation {
  title: string
  message: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
}

/** Type of the annotations that a tool creates. */
export const TOOL_TYPES: Partial<Record<PdfTool, PdfAnnotationType>> = {
  highlight: 'highlight',
  underline: 'underline',
  strikeout: 'strikeout',
  squiggly: 'squiggly',
  ink: 'ink',
  rectangle: 'rectangle',
  ellipse: 'ellipse',
  line: 'line',
  arrow: 'line',
  distance: 'line',
  polyline: 'polyline',
  perimeter: 'polyline',
  polygon: 'polygon',
  cloud: 'polygon',
  area: 'polygon',
  note: 'note',
  text: 'text',
  stamp: 'stamp',
  image: 'image',
  signature: 'signature',
  link: 'link',
  redactText: 'redaction',
  redactArea: 'redaction',
}

export const TEXT_TOOLS: readonly PdfTool[] = [
  'highlight',
  'underline',
  'strikeout',
  'squiggly',
  'redactText',
]

/** State of the interface. */
export function createPdfUi(controller: PdfController, labels: () => PdfLabels, id: string) {
  const { annotations, forms, view, core } = controller
  const mode = ref<PdfMode>('view')
  const tool = ref<PdfTool>('select')
  const keepTool = ref(false)
  const fieldType = ref<PdfFieldType>('text')
  const placement = shallowRef<PdfPlacement | null>(null)
  const sidebar = ref<PdfSidebarPanel | null>(null)
  const panel = ref<PdfSidePanel | null>(null)
  const dialog = ref<PdfDialog | null>(null)
  const confirmation = shallowRef<PdfConfirmation | null>(null)
  const notices = shallowRef<PdfNotice[]>([])
  const announcement = ref('')

  /** Signature field that is being signed. */
  const signingField = ref<string | null>(null)

  /** Area of a page that a dialog refers to, such as the one of a new link. */
  const area = shallowRef<{ pageId: string; rect: PdfRect } | null>(null)
  const crop = shallowRef<{ pageId: string; rect: PdfRect } | null>(null)
  const measurementScale = shallowRef<PdfMeasurementScale>({
    factor: 1 / 72,
    unit: 'in',
    precision: 2,
  })
  let noticeId = 0

  function dismiss(id: number) {
    notices.value = notices.value.filter((notice) => notice.id !== id)
  }

  function notify(message: string, kind: PdfNotice['kind'] = 'info') {
    const id = (noticeId += 1)

    notices.value = [...notices.value.slice(-2), { id, message, kind }]

    if (typeof window !== 'undefined') {
      setTimeout(() => dismiss(id), kind === 'error' ? 10_000 : 5000)
    }
  }

  function announce(message: string) {
    // The same text twice would not be read again.
    announcement.value = announcement.value === message ? `${message}\u00a0` : message
  }

  function setTool(next: PdfTool, { keep = false }: { keep?: boolean } = {}) {
    tool.value = next
    keepTool.value = keep

    if (next !== 'crop') {
      crop.value = null
    }

    if (!['stamp', 'image', 'signature'].includes(next)) {
      placement.value = null
      signingField.value = null
    }

    if (next !== 'select') {
      annotations.select(null)
      forms.select(null)
    }
  }

  function setMode(next: PdfMode) {
    if (mode.value === next) {
      return
    }

    mode.value = next
    setTool(next === 'edit' && controller.content.canEdit.value ? 'content' : 'select')
    annotations.editingId.value = null

    if (next === 'pages') {
      panel.value = null
    }
  }

  /** Called after a tool was used once. */
  function finishTool() {
    if (!keepTool.value) {
      setTool('select')
    }
  }

  const toggleSidebar = (name: PdfSidebarPanel) => {
    sidebar.value = sidebar.value === name ? null : name
  }
  const togglePanel = (name: PdfSidePanel) => {
    panel.value = panel.value === name ? null : name
  }

  /** Middle of what is visible of the current page, for tools that are used with the keyboard. */
  function getVisibleCenter(): { pageId: string; at: PdfPoint } | null {
    const page = view.layout.value.pages.find(({ index }) => index === view.pageIndex.value)
    const item = controller.pageList.value[view.pageIndex.value]
    const box = view.boxes.value[view.pageIndex.value]

    if (!item || !box) {
      return null
    }

    const scroll = view.scroll.value
    const left = Math.max(page?.x ?? 0, scroll.left)
    const top = Math.max(page?.y ?? 0, scroll.top)
    const right = Math.min((page?.x ?? 0) + (page?.width ?? 0), scroll.left + scroll.width)
    const bottom = Math.min((page?.y ?? 0) + (page?.height ?? 0), scroll.top + scroll.height)
    const isVisible = page && right > left && bottom > top
    const inverse = invertMatrix(getPageMatrix(box.box, box.rotation, view.scale.value))
    const x = isVisible ? (left + right) / 2 - page.x : (box.width * view.scale.value) / 2
    const y = isVisible ? (top + bottom) / 2 - page.y : (box.height * view.scale.value) / 2

    return {
      pageId: item.id,
      at: {
        x: inverse[0] * x + inverse[2] * y + inverse[4],
        y: inverse[1] * x + inverse[3] * y + inverse[5],
      },
    }
  }

  /** Shows an annotation, and selects it. */
  function showAnnotation(id: string) {
    const annotation = annotations.get(id)
    const index = annotation && core.pageIndexes.value.get(annotation.pageId)

    if (annotation && index !== undefined) {
      annotations.select(id)
      view.reveal(index, getVisibleBounds(annotation))
    }
  }

  const showField = (name: string) => {
    const widget = forms.getByName(name)?.widgets[0]
    const index = widget && core.pageIndexes.value.get(widget.pageId)

    if (widget && index !== undefined) {
      view.reveal(index, widget.rect)
    }

    return widget
  }

  /** Reports the result of a check of the form, and shows the first problem. */
  function checkForm() {
    const invalid = forms.validate()

    notify(
      invalid.length === 0 ? labels().formValid : labels().formInvalid(invalid.length),
      invalid.length === 0 ? 'success' : 'error',
    )

    const first = forms.ordered.value.find(({ name }) => invalid.includes(name))

    if (first) {
      showField(first.name)
    }

    return invalid
  }

  function confirm(request: PdfConfirmation) {
    confirmation.value = request
  }

  /** Opens a file that the user chose. Asks first when changes would be lost. */
  function openFile(file: File) {
    const run = () => void controller.attempt(() => controller.open(file, { name: file.name }))

    if (!core.isDirty.value) {
      run()
      return
    }

    confirm({
      title: labels().unsavedTitle,
      message: labels().unsavedText,
      confirmLabel: labels().open,
      danger: true,
      onConfirm: run,
    })
  }

  core.events.on('error', (error) => {
    if (core.status.value === 'ready') {
      notify(
        error.code === 'failed'
          ? `${labels().errors.failed} ${error.message}`
          : labels().errors[error.code],
        'error',
      )
    }
  })
  core.events.on('notice', ({ message, kind }) => notify(message, kind))
  core.events.on('open', () => {
    setTool('select')
    dialog.value = null
  })
  core.events.on('close', () => {
    mode.value = 'view'
    dialog.value = null
    confirmation.value = null
    crop.value = null
  })

  watch(
    () => core.pages.value.map(({ id }) => id).join(),
    () => {
      if (crop.value && !core.pageIndexes.value.has(crop.value.pageId)) {
        crop.value = null
      }
    },
  )

  /** Whether clicks on a page select annotations. */
  const isSelecting = computed(() => tool.value === 'select')

  /** Whole page in its own coordinates. */
  const getPageRect = (pageId: string) => {
    const page = controller.pageList.value[core.pageIndexes.value.get(pageId) ?? -1]

    return page ? getPageGeometry(page, core.getInfo(page)).box : null
  }

  return {
    mode,
    tool,
    keepTool,
    fieldType,
    placement,
    sidebar,
    panel,
    dialog,
    confirmation,
    notices,
    announcement,
    signingField,
    area,
    crop,
    measurementScale,
    isSelecting,

    /** Keeps the radio buttons of several viewers on one page apart. */
    radioGroup: `${id}-radio`,
    setMode,
    setTool,
    finishTool,
    toggleSidebar,
    togglePanel,
    notify,
    dismiss,
    announce,
    confirm,
    openFile,
    getVisibleCenter,
    getPageRect,
    showAnnotation,
    showField,
    checkForm,
  }
}

export type PdfUi = ReturnType<typeof createPdfUi>
