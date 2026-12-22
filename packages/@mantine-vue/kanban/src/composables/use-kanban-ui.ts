import { nextTick, onBeforeUnmount, ref, shallowRef, type Ref } from 'vue'
import type { KanbanUiActions } from '../actions'
import { getCellKey } from '../core/layout'
import { getRejectionMessage } from '../labels'
import type { KanbanCard } from '../types'
import type { KanbanController } from './use-kanban'
import { findByData } from './use-kanban-dnd'

export interface KanbanNotice {
  status: 'info' | 'success' | 'warning' | 'error'
  message: string

  /** Button of the notice, for example to try again. */
  action?: { label: string; run: () => void }
}

export interface KanbanNoticeItem extends KanbanNotice {
  id: number
}

export type KanbanEditorState =
  | { mode: 'edit'; cardId: string }
  | { mode: 'create'; card: Partial<KanbanCard<any>> & { columnId: string } }

export interface KanbanConfirmRequest {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
}

export interface KanbanContextMenuState {
  x: number
  y: number
  scope: 'card' | 'column' | 'swimlane'

  /** Cards, column or swimlane the menu belongs to. */
  ids: string[]

  /** Button that opened the menu. It gets the focus back. */
  trigger?: HTMLElement | null
}

export interface KanbanUiOptions {
  root: Ref<HTMLElement | null>
  confirmDelete: () => boolean
  addCardMode: () => 'inline' | 'editor'
  hasEditor: () => boolean
  withNotices: () => boolean

  /** Looks again at what is near the visible area. */
  updateViewport: () => void
  onNotice: (notice: KanbanNotice) => void
  onOpenCard: (card: KanbanCard<any>) => void
}

/** Errors stay until dismissed, so that nobody misses them. */
const NOTICE_DURATION: Record<KanbanNotice['status'], number | null> = {
  info: 4000,
  success: 4000,
  warning: 7000,
  error: null,
}

const MAX_NOTICES = 3

/** State of the built-in interface: focus, menus, dialogs, forms and feedback. */
export function useKanbanUi(controller: KanbanController<any>, options: KanbanUiOptions) {
  const { labels } = controller

  /** Card that has or had the focus. It is the tab stop of its cell. */
  const activeId = ref<string | null>(null)
  const renaming = shallowRef<{ type: 'card' | 'column' | 'swimlane'; id: string } | null>(null)
  const composer = shallowRef<{ columnId: string; laneId: string } | null>(null)
  const editor = shallowRef<KanbanEditorState | null>(null)
  const confirmation = shallowRef<KanbanConfirmRequest | null>(null)
  const contextMenu = shallowRef<KanbanContextMenuState | null>(null)
  const notices = shallowRef<KanbanNoticeItem[]>([])
  const importInput = shallowRef<HTMLInputElement | null>(null)

  /** Text of the live region. */
  const message = ref('')
  const timers = new Map<number, ReturnType<typeof setTimeout>>()
  const cells = new Map<string, (index: number) => void>()
  let lastNoticeId = 0

  function announce(text: string) {
    // The same text twice in a row would not be read again.
    message.value = message.value === text ? `${text}\u00a0` : text
  }

  function dismissNotice(id: number) {
    clearTimeout(timers.get(id))
    timers.delete(id)
    notices.value = notices.value.filter((notice) => notice.id !== id)
  }

  function notify(notice: KanbanNotice) {
    options.onNotice(notice)

    if (!options.withNotices()) {
      return
    }

    // Repeating what is on the screen already only pushes other notices away.
    const same = notices.value.find((item) => item.message === notice.message)

    if (same) {
      dismissNotice(same.id)
    }

    lastNoticeId += 1

    const id = lastNoticeId
    const duration = NOTICE_DURATION[notice.status]

    notices.value.slice(0, Math.max(0, notices.value.length - MAX_NOTICES + 1)).forEach((item) => {
      dismissNotice(item.id)
    })
    notices.value = [...notices.value, { ...notice, id }]

    if (duration !== null) {
      timers.set(
        id,
        setTimeout(() => dismissNotice(id), duration),
      )
    }
  }

  const unsubscribe = [
    controller.on('reject', ({ rejection }) => {
      notify({ status: 'warning', message: getRejectionMessage(labels.value, rejection) })
    }),
    controller.on('error', ({ operation }) => {
      if (operation) {
        notify({ status: 'error', message: labels.value.rejections.adapter })
      } else if (controller.cards.value.length > 0 || controller.columns.value.length > 0) {
        // An empty board shows the error in place.
        notify({
          status: 'error',
          message: labels.value.loadError,
          action: { label: labels.value.retry, run: () => void controller.load() },
        })
      }
    }),
  ]

  onBeforeUnmount(() => {
    unsubscribe.forEach((stop) => stop())
    timers.forEach((timer) => clearTimeout(timer))
    timers.clear()
    cells.clear()
  })

  /** Cells know how to scroll to cards that are not rendered. */
  function registerCell(laneId: string, columnId: string, scrollTo: (index: number) => void) {
    const key = getCellKey(laneId, columnId)

    cells.set(key, scrollTo)

    return () => {
      if (cells.get(key) === scrollTo) {
        cells.delete(key)
      }
    }
  }

  function findCard(id: string) {
    return findByData(options.root.value, '[data-card-id]', 'cardId', id)
  }

  /** Scrolls to a card and focuses it, whether or not it is rendered. */
  async function focusCard(id: string) {
    activeId.value = id
    await nextTick()

    const card = controller.getCard(id)
    const columnId = card && controller.columnLayout.value.trackByKey.get(card.columnId)

    if (!card || !columnId) {
      return
    }

    if (!findCard(id)) {
      const laneId = controller.laneLayout.value.getLaneId(card)
      const index = controller
        .getCellCards(laneId, columnId)
        .findIndex((item) => item.id === card.id)

      if (!cells.has(getCellKey(laneId, columnId))) {
        // Lanes far from the visible area render their cells once they are near.
        findByData(
          options.root.value,
          '[data-kanban-track-lane]',
          'kanbanTrackLane',
          laneId,
        )?.scrollIntoView?.({ block: 'nearest' })
        options.updateViewport()
        await nextTick()
      }

      cells.get(getCellKey(laneId, columnId))?.(index)
      await nextTick()
      await nextTick()
    }

    findCard(id)?.focus()
  }

  /** Card that takes over the focus when others disappear. */
  function getNeighbor(ids: readonly string[]): string | null {
    const card = controller.getCard(ids[0])
    const columnId = card && controller.columnLayout.value.trackByKey.get(card.columnId)

    if (!card || !columnId) {
      return null
    }

    const list = controller.getCellCards(controller.laneLayout.value.getLaneId(card), columnId)
    const index = list.findIndex((item) => item.id === card.id)
    const others = [...list.slice(index + 1), ...list.slice(0, Math.max(index, 0)).reverse()]

    return others.find((item) => !ids.includes(item.id))?.id ?? null
  }

  /** Runs a change and gives the focus back when the element that had it is gone. */
  async function keepFocus(ids: readonly string[], run: () => unknown) {
    const neighbor = getNeighbor(ids)

    await run()
    await nextTick()

    const root = options.root.value
    const { activeElement } = root?.ownerDocument ?? document
    const isBusy = editor.value || confirmation.value || renaming.value || composer.value

    if (!root || isBusy || (activeElement && activeElement !== root.ownerDocument.body)) {
      return
    }

    const id = controller.getCard(ids[0]) ? ids[0] : neighbor

    if (id) {
      await focusCard(id)
    }
  }

  /** Opens the menu of something below the button that was pressed. */
  function openMenu(scope: KanbanContextMenuState['scope'], ids: string[], event: Event) {
    const trigger = event.currentTarget as HTMLElement
    const rect = trigger.getBoundingClientRect()

    contextMenu.value = { x: rect.left, y: rect.bottom + 4, scope, ids, trigger }
  }

  /** Cards an action on one card applies to: the selection when the card is part of it. */
  const getActionIds = (id: string) =>
    controller.selectedIds.value.has(id)
      ? controller.selectedCards.value.map((card) => card.id)
      : [id]

  const confirm = (request: KanbanConfirmRequest) => {
    if (options.confirmDelete()) {
      confirmation.value = request
    } else {
      request.onConfirm()
    }
  }

  const actions: KanbanUiActions = {
    openCard(id) {
      const card = controller.getCard(id)

      if (!card) {
        return
      }

      options.onOpenCard(card)

      if (options.hasEditor()) {
        editor.value = { mode: 'edit', cardId: id }
      }
    },
    openNewCard({ columnId, laneId }) {
      // Without swimlane the card goes to the first one on the screen.
      const lane = laneId ?? controller.visibleLanes.value.find((item) => item.isLeaf)?.id

      if (options.addCardMode() === 'inline' || !options.hasEditor()) {
        if (lane !== undefined) {
          controller.toggleColumn(columnId, false)
          controller.toggleSwimlane(lane, false)
          composer.value = { columnId, laneId: lane }
        }

        return
      }

      const target = lane === undefined ? undefined : controller.laneLayout.value.byId.get(lane)
      let card: KanbanCard<any> = { id: '', title: '', columnId }

      // The form starts with the values that put the card into the swimlane or group.
      if (target?.swimlane) {
        card.swimlaneId = target.id
      }

      target?.path.forEach(({ groupingId, key }) => {
        const grouping = controller.groupings.value.find((item) => item.id === groupingId)

        card = { ...card, ...grouping?.setKey?.(card, key) }
      })

      const { id: _id, ...values } = card

      editor.value = { mode: 'create', card: values }
    },
    startRename(type, id) {
      renaming.value = { type, id }
    },
    openComposer(location) {
      composer.value = location
    },
    deleteCards(cards) {
      const ids = cards.map((card) => card.id)

      confirm({
        title: labels.value.deleteCardsTitle(ids.length),
        message: labels.value.deleteCardsMessage(ids.length),
        confirmLabel: labels.value.delete,
        onConfirm: () => {
          if (editor.value?.mode === 'edit' && ids.includes(editor.value.cardId)) {
            editor.value = null
          }

          void keepFocus(ids, () => controller.deleteCards(ids))
        },
      })
    },
    deleteColumn(column) {
      const { cards } = controller
      const keys = new Set([column.id, ...(column.keys ?? [])])

      confirm({
        title: labels.value.deleteColumnTitle(column.title),
        message: labels.value.deleteColumnMessage(
          cards.value.filter((card) => keys.has(card.columnId)).length,
        ),
        confirmLabel: labels.value.delete,
        onConfirm: () => void controller.deleteColumn(column.id),
      })
    },
    deleteSwimlane(swimlane) {
      confirm({
        title: labels.value.deleteSwimlaneTitle(swimlane.title),
        message: labels.value.deleteSwimlaneMessage(
          controller.cards.value.filter((card) => card.swimlaneId === swimlane.id).length,
        ),
        confirmLabel: labels.value.delete,
        onConfirm: () => void controller.deleteSwimlane(swimlane.id),
      })
    },
    announce,
    openImport() {
      importInput.value?.click()
    },
  }

  async function importFile(file: File) {
    try {
      const { ok } = await controller.importBoard(await file.text())

      if (ok) {
        clearTransientState()
      }
    } catch {
      notify({ status: 'error', message: labels.value.importError })
    }
  }

  function clearTransientState() {
    renaming.value = null
    composer.value = null
    editor.value = null
    contextMenu.value = null
    activeId.value = null
  }

  return {
    activeId,
    renaming,
    composer,
    editor,
    confirmation,
    contextMenu,
    notices,
    message,
    importInput,
    actions,
    announce,
    notify,
    dismissNotice,
    registerCell,
    findCard,
    focusCard,
    keepFocus,
    openMenu,
    getActionIds,
    importFile,
  }
}

export type KanbanUi = ReturnType<typeof useKanbanUi>
