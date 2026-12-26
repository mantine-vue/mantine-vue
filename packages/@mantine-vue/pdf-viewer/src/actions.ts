import type { Component } from 'vue'
import type { PdfUi } from './composables/create-ui'
import { downloadBlob } from './composables/create-output'
import type { PdfController } from './composables/use-pdf-viewer'
import type { PdfIconName } from './icons/icon-paths'
import type { PdfLabels } from './labels'
import type { PdfPermission } from './types'

export interface PdfActionContext {
  controller: PdfController
  ui: PdfUi
  labels: PdfLabels

  /** Opens the file dialog of the browser. */
  pickFile: (accept: string, multiple?: boolean) => Promise<File[]>
  toggleFullscreen: () => void
}

/** Command that menus and shortcuts refer to by its id. */
export interface PdfAction {
  id: string
  label: string | ((context: PdfActionContext) => string)
  icon?: PdfIconName | Component

  /** Permission the action needs. It is hidden without it. */
  permission?: PdfPermission
  isVisible?: (context: PdfActionContext) => boolean
  isDisabled?: (context: PdfActionContext) => boolean
  isChecked?: (context: PdfActionContext) => boolean
  run: (context: PdfActionContext) => unknown
}

/** Id of an action, an own action, or a line between two groups. */
export type PdfMenuItem = string | PdfAction | 'divider'

/** Shortcut in the format of `useHotkeys`, such as `mod+S`. `false` turns it off. */
export type PdfShortcuts = Record<string, string | string[] | false>

const isOpen = ({ controller }: PdfActionContext) => controller.status.value === 'ready'
const getBaseName = (name: string) => name.replace(/\.pdf$/i, '')

const saveText = (text: string, name: string, type: string) =>
  downloadBlob(new Blob([text], { type }), name)

export const BUILT_IN_PDF_ACTIONS: PdfAction[] = [
  {
    id: 'open',
    label: ({ labels }) => labels.openFile,
    icon: 'open',
    permission: 'open',
    async run({ ui, pickFile }) {
      const [file] = await pickFile('application/pdf,.pdf')

      if (file) {
        ui.openFile(file)
      }
    },
  },
  {
    id: 'download',
    label: ({ labels }) => labels.download,
    icon: 'download',
    permission: 'download',
    isVisible: isOpen,
    run: ({ controller }) => controller.output.download(),
  },
  {
    id: 'downloadFlat',
    label: ({ labels }) => labels.downloadFlat,
    icon: 'download',
    permission: 'download',
    isVisible: isOpen,
    run: ({ controller }) =>
      controller.output.download({
        flattenAnnotations: true,
        flattenForms: true,
        incremental: false,
      }),
  },
  {
    id: 'downloadSmall',
    label: ({ labels }) => labels.downloadSmall,
    icon: 'download',
    permission: 'download',
    // A smaller file is a new file, which no signature would survive.
    isVisible: (context) =>
      isOpen(context) && !context.controller.core.file.value?.inspection?.signedFields.length,
    run: ({ controller }) => controller.output.download({ optimize: true }),
  },
  {
    id: 'print',
    label: ({ labels }) => labels.print,
    icon: 'print',
    permission: 'print',
    isVisible: isOpen,
    run({ ui }) {
      ui.dialog.value = 'print'
    },
  },
  {
    id: 'exportImages',
    label: ({ labels }) => labels.exportImages,
    icon: 'image',
    permission: 'export',
    isVisible: isOpen,
    async run({ controller }) {
      const base = getBaseName(controller.name.value)

      for (const { blob, pageIndex } of await controller.output.exportImages()) {
        downloadBlob(blob, `${base}-${pageIndex + 1}.png`)
      }
    },
  },
  {
    id: 'exportText',
    label: ({ labels }) => labels.exportText,
    icon: 'file',
    permission: 'copy',
    isVisible: isOpen,
    async run({ controller }) {
      const pages = await controller.text.extractText()

      saveText(
        pages.map(({ text }) => text).join('\n\n'),
        `${getBaseName(controller.name.value)}.txt`,
        'text/plain',
      )
    },
  },
  {
    id: 'exportAnnotations',
    label: ({ labels }) => labels.exportAnnotations,
    icon: 'extract',
    permission: 'export',
    isVisible: isOpen,
    run: async ({ controller }) =>
      saveText(
        await controller.annotations.exportAs('xfdf'),
        `${getBaseName(controller.name.value)}.xfdf`,
        'application/vnd.adobe.xfdf',
      ),
  },
  {
    id: 'importAnnotations',
    label: ({ labels }) => labels.importAnnotations,
    icon: 'insertFile',
    permission: 'annotate',
    isVisible: isOpen,
    async run({ controller, pickFile, ui, labels }) {
      const [file] = await pickFile('.xfdf,.json,application/json')

      if (file) {
        ui.notify(labels.imported(controller.annotations.importFrom(await file.text())), 'success')
      }
    },
  },
  {
    id: 'metadata',
    label: ({ labels }) => labels.properties,
    icon: 'info',
    isVisible: isOpen,
    run({ ui }) {
      ui.dialog.value = 'metadata'
    },
  },
  {
    id: 'shortcuts',
    label: ({ labels }) => labels.shortcuts,
    icon: 'keyboard',
    run({ ui }) {
      ui.dialog.value = 'shortcuts'
    },
  },
  {
    id: 'undo',
    label: ({ labels }) => labels.undo,
    icon: 'undo',
    isDisabled: ({ controller }) => !controller.history.canUndo(),
    run: ({ controller }) => controller.history.undo(),
  },
  {
    id: 'redo',
    label: ({ labels }) => labels.redo,
    icon: 'redo',
    isDisabled: ({ controller }) => !controller.history.canRedo(),
    run: ({ controller }) => controller.history.redo(),
  },
  {
    id: 'search',
    label: ({ labels }) => labels.search,
    icon: 'search',
    isVisible: isOpen,
    run({ ui }) {
      ui.panel.value = 'search'
    },
  },
  {
    id: 'comments',
    label: ({ labels }) => labels.panels.comments,
    icon: 'comments',
    isVisible: isOpen,
    run: ({ ui }) => ui.togglePanel('comments'),
  },
  {
    id: 'zoomIn',
    label: ({ labels }) => labels.zoomIn,
    icon: 'zoomIn',
    isVisible: isOpen,
    run: ({ controller }) => controller.view.zoomBy(1),
  },
  {
    id: 'zoomOut',
    label: ({ labels }) => labels.zoomOut,
    icon: 'zoomOut',
    isVisible: isOpen,
    run: ({ controller }) => controller.view.zoomBy(-1),
  },
  {
    id: 'actualSize',
    label: ({ labels }) => labels.actualSize,
    isVisible: isOpen,
    run: ({ controller }) => controller.view.setZoom(1),
  },
  {
    id: 'nextPage',
    label: ({ labels }) => labels.nextPage,
    icon: 'chevronDown',
    isVisible: isOpen,
    run: ({ controller }) => controller.view.next(),
  },
  {
    id: 'previousPage',
    label: ({ labels }) => labels.previousPage,
    icon: 'chevronUp',
    isVisible: isOpen,
    run: ({ controller }) => controller.view.previous(),
  },
  {
    id: 'firstPage',
    label: ({ labels }) => labels.firstPage,
    isVisible: isOpen,
    run: ({ controller }) => controller.view.goTo(0),
  },
  {
    id: 'lastPage',
    label: ({ labels }) => labels.lastPage,
    isVisible: isOpen,
    run: ({ controller }) => controller.view.goTo(controller.pageList.value.length - 1),
  },
  {
    id: 'back',
    label: ({ labels }) => labels.back,
    icon: 'back',
    isVisible: isOpen,
    isDisabled: ({ controller }) => !controller.view.canGoBack.value,
    run: ({ controller }) => controller.view.back(),
  },
  {
    id: 'forward',
    label: ({ labels }) => labels.forward,
    icon: 'forward',
    isVisible: isOpen,
    isDisabled: ({ controller }) => !controller.view.canGoForward.value,
    run: ({ controller }) => controller.view.forward(),
  },
  {
    id: 'rotateView',
    label: ({ labels }) => labels.rotateView,
    icon: 'rotateRight',
    isVisible: isOpen,
    run: ({ controller }) => controller.view.rotate(),
  },
  {
    id: 'nightMode',
    label: ({ labels }) => labels.nightMode,
    icon: 'moon',
    isVisible: isOpen,
    isChecked: ({ controller }) => controller.view.nightMode.value,
    run({ controller }) {
      controller.view.nightMode.value = !controller.view.nightMode.value
    },
  },
  {
    id: 'present',
    label: ({ labels }) => labels.present,
    icon: 'present',
    isVisible: isOpen,
    run({ controller }) {
      controller.view.presenting.value = true
    },
  },
  {
    id: 'fullscreen',
    label: ({ labels }) => labels.fullscreen,
    icon: 'fullscreen',
    run: ({ toggleFullscreen }) => toggleFullscreen(),
  },
  {
    id: 'readAloud',
    label: ({ labels, controller }) =>
      controller.speech.isSpeaking.value ? labels.stopReading : labels.readAloud,
    icon: 'speaker',
    // Reading makes the text available like copying does.
    isVisible: (context) => isOpen(context) && context.controller.speech.isSupported(),
    run: ({ controller }) => controller.speech.toggle(),
  },
  {
    id: 'selectTool',
    label: ({ labels }) => labels.tool.select,
    icon: 'select',
    isVisible: isOpen,
    run: ({ ui }) => ui.setTool('select'),
  },
  {
    id: 'handTool',
    label: ({ labels }) => labels.tool.hand,
    icon: 'hand',
    isVisible: isOpen,
    run: ({ ui }) => ui.setTool('hand'),
  },
]

export const BUILT_IN_PDF_ACTION_MAP: ReadonlyMap<string, PdfAction> = new Map(
  BUILT_IN_PDF_ACTIONS.map((action) => [action.id, action]),
)

export const DEFAULT_PDF_MORE_MENU: PdfMenuItem[] = [
  'open',
  'divider',
  'downloadFlat',
  'downloadSmall',
  'exportImages',
  'exportText',
  'divider',
  'exportAnnotations',
  'importAnnotations',
  'divider',
  'readAloud',
  'metadata',
  'shortcuts',
]

export const DEFAULT_PDF_SHORTCUTS: PdfShortcuts = {
  search: 'mod+F',
  download: 'mod+S',
  print: 'mod+P',
  undo: 'mod+Z',
  redo: ['mod+shift+Z', 'mod+Y'],
  zoomIn: ['mod+=', 'mod+Plus'],
  zoomOut: 'mod+-',
  actualSize: 'mod+0',
  rotateView: 'mod+shift+R',
  nextPage: 'PageDown',
  previousPage: 'PageUp',
  firstPage: 'mod+Home',
  lastPage: 'mod+End',
  back: 'alt+ArrowLeft',
  forward: 'alt+ArrowRight',
}

export interface ResolvedPdfAction {
  key: string
  type: 'action' | 'divider'
  action?: PdfAction
  label?: string
}

export const isActionVisible = (action: PdfAction, context: PdfActionContext) =>
  (!action.permission || context.controller.can(action.permission)) &&
  (action.isVisible?.(context) ?? true)

/** Items of a menu that can be used right now, without dividers that separate nothing. */
export function resolvePdfMenu(
  items: PdfMenuItem[],
  context: PdfActionContext,
  actions: ReadonlyMap<string, PdfAction>,
): ResolvedPdfAction[] {
  const result: ResolvedPdfAction[] = []

  items.forEach((item, index) => {
    if (item === 'divider') {
      if (result.length > 0 && result.at(-1)!.type !== 'divider') {
        result.push({ key: `divider${index}`, type: 'divider' })
      }

      return
    }

    const action = typeof item === 'string' ? actions.get(item) : item

    if (action && isActionVisible(action, context)) {
      result.push({
        key: action.id,
        type: 'action',
        action,
        label: typeof action.label === 'function' ? action.label(context) : action.label,
      })
    }
  })

  return result.at(-1)?.type === 'divider' ? result.slice(0, -1) : result
}
