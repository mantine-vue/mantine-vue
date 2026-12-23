<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ActionIcon, Button, EmptyState, Skeleton } from '@mantine-vue/core'
import { findByData } from '../../composables/use-kanban-dnd'
import type { KanbanLane as KanbanLaneData } from '../../core/layout'
import { useKanbanContext } from '../../Kanban.context'
import type { KanbanCard } from '../../types'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanColumnHeader from './KanbanColumnHeader.vue'
import KanbanInlineInput from './KanbanInlineInput.vue'
import KanbanLane from './KanbanLane.vue'
import { KanbanSlot } from './KanbanSlot'

defineOptions({ name: 'KanbanBoard' })

const {
  controller,
  labels,
  config,
  ui,
  dnd,
  viewport,
  viewportElement,
  compact,
  getStyles,
  isRtl,
  onCardClick,
  slots,
} = useKanbanContext()

const COLLAPSED_WIDTH = 48
const ADD_COLUMN_WIDTH = 44

/** Lanes rendered before the size of the board is known, for example on the server. */
const INITIAL_LANES = 8

const layout = computed(() => controller.columnLayout.value)
const lanes = computed(() => controller.visibleLanes.value)
const lastLeafId = computed(() => lanes.value.filter((lane) => lane.isLeaf).at(-1)?.id)

const canAddColumn = computed(
  () => config.value.sections.addColumn && controller.can('column:create'),
)
const canAddSwimlane = computed(
  () =>
    config.value.sections.addSwimlane &&
    controller.swimlanes.value.length > 0 &&
    controller.groupBy.value.length === 0 &&
    controller.can('swimlane:create'),
)

const boardStyle = computed(() => {
  const columns = layout.value.tracks.map((track) => {
    if (track.collapsed) {
      return `${COLLAPSED_WIDTH}px`
    }

    if (compact.value) {
      return 'var(--kb-compact-column-width)'
    }

    const resized = controller.columnWidths.value[track.id]
    const width = resized ?? track.column.width ?? config.value.columnWidth

    return config.value.fluidColumns && resized === undefined
      ? `minmax(${width}px, 1fr)`
      : `${width}px`
  })

  if (canAddColumn.value) {
    columns.push(`${ADD_COLUMN_WIDTH}px`)
  }

  return { '--kb-columns': columns.join(' ') }
})

const isFar = (lane: KanbanLaneData, index: number) =>
  viewport.isWaiting.value ? index >= INITIAL_LANES : viewport.farLanes.value.has(lane.id)

// Positions of lanes change with the layout, without anything being scrolled.
watch([lanes, () => layout.value.tracks, compact], viewport.schedule, { flush: 'post' })

const isLoading = computed(
  () =>
    config.value.loading ||
    (controller.status.value === 'loading' && controller.columns.value.length === 0),
)
const hasFailed = computed(
  () => controller.status.value === 'error' && controller.columns.value.length === 0,
)
const hasNoResults = computed(
  () =>
    controller.status.value !== 'loading' &&
    controller.visibleCards.value.length === 0 &&
    (controller.search.value.trim() !== '' || controller.activeFilterCount.value > 0),
)

const retry = () => void controller.load()

const resetQuery = () => {
  controller.search.value = ''
  controller.clearFilters()
}

const adding = ref<'column' | 'swimlane' | null>(null)

function onAdded(title: string | null) {
  const type = adding.value

  adding.value = null

  if (title !== null) {
    void (type === 'column' ? controller.addColumn({ title }) : controller.addSwimlane({ title }))
  }
}

function getCard(event: Event): KanbanCard<any> | undefined {
  const id = (event.target as HTMLElement).closest<HTMLElement>('[data-card-id]')?.dataset.cardId

  return id ? controller.getCard(id) : undefined
}

const isInteractive = (event: Event) => {
  const target = event.target as HTMLElement
  const control = target.closest(
    'a, button, input, select, textarea, label, [contenteditable="true"], [data-kanban-no-drag]',
  )

  return !!control && !control.matches('[data-card-id]')
}

function onClick(event: MouseEvent) {
  if (isInteractive(event)) {
    return
  }

  const card = getCard(event)

  if (!card) {
    if (!event.shiftKey && !event.ctrlKey && !event.metaKey) {
      controller.clearSelection()
    }

    return
  }

  ui.activeId.value = card.id
  onCardClick(card, event)

  if (event.defaultPrevented) {
    return
  }

  if (config.value.selectable && (event.ctrlKey || event.metaKey)) {
    controller.selectCard(card.id, 'toggle')
  } else if (config.value.selectable && event.shiftKey) {
    controller.selectCard(card.id, 'range')
  } else if (compact.value && controller.selectedIds.value.size > 0) {
    // Without a keyboard, a selection grows by tapping.
    controller.selectCard(card.id, 'toggle')
  } else if (config.value.cardClick === 'open') {
    ui.actions.openCard(card.id)
  } else if (config.value.cardClick === 'select' && config.value.selectable) {
    controller.selectCard(card.id, 'replace')
  }
}

function onDoubleClick(event: MouseEvent) {
  const card = isInteractive(event) ? undefined : getCard(event)

  if (card && config.value.cardClick === 'select') {
    ui.actions.openCard(card.id)
  }
}

function onContextmenu(event: MouseEvent) {
  const card = getCard(event)
  const target = event.target as HTMLElement

  // Links, images and fields keep the menu of the browser.
  if (!card || target.closest('a, input, textarea') || config.value.cardMenu.length === 0) {
    return
  }

  event.preventDefault()

  const element = target.closest<HTMLElement>('[data-card-id]')!
  const rect = element.getBoundingClientRect()

  // The menu key opens the menu without a position of its own.
  const isKeyboard = event.clientX === 0 && event.clientY === 0

  ui.activeId.value = card.id
  ui.contextMenu.value = {
    x: isKeyboard ? rect.left + 16 : event.clientX,
    y: isKeyboard ? rect.top + 16 : event.clientY,
    scope: 'card',
    ids: ui.getActionIds(card.id),
  }
}

function onFocusin(event: FocusEvent) {
  const id = (event.target as HTMLElement).closest<HTMLElement>('[data-card-id]')?.dataset.cardId

  if (id) {
    ui.activeId.value = id
  }
}

function getNextCard(card: KanbanCard<any>, key: string): string | undefined {
  const { tracks, trackByKey } = layout.value
  const columnId = trackByKey.get(card.columnId)
  const laneId = controller.laneLayout.value.getLaneId(card)

  if (!columnId) {
    return undefined
  }

  const list = controller.getCellCards(laneId, columnId)
  const index = list.findIndex((item) => item.id === card.id)
  const leaves = lanes.value.filter((lane) => lane.isLeaf && !lane.collapsed)
  const laneIndex = leaves.findIndex((lane) => lane.id === laneId)

  switch (key) {
    case 'Home':
      return list[0]?.id
    case 'End':
      return list.at(-1)?.id
    case 'ArrowDown':
      return (
        list[index + 1]?.id ??
        leaves
          .slice(laneIndex + 1)
          .map((lane) => controller.getCellCards(lane.id, columnId)[0]?.id)
          .find(Boolean)
      )
    case 'ArrowUp':
      return (
        list[index - 1]?.id ??
        leaves
          .slice(0, Math.max(laneIndex, 0))
          .reverse()
          .map((lane) => controller.getCellCards(lane.id, columnId).at(-1)?.id)
          .find(Boolean)
      )
    default: {
      const step = (key === 'ArrowRight') === !isRtl() ? 1 : -1
      let position = tracks.findIndex((track) => track.id === columnId) + step

      // Collapsed and empty columns have nothing to focus.
      while (tracks[position]) {
        const cards = tracks[position].collapsed
          ? []
          : controller.getCellCards(laneId, tracks[position].id)

        if (cards.length > 0) {
          return cards[Math.min(index, cards.length - 1)].id
        }

        position += step
      }

      return undefined
    }
  }
}

function onKeydown(event: KeyboardEvent) {
  const element = event.target as HTMLElement

  // Controls inside of a card keep their keys.
  if (!element.matches('[data-card-id]') || dnd.drag.value) {
    return
  }

  const card = controller.getCard(element.dataset.cardId!)

  if (!card) {
    return
  }

  const hasModifier = event.ctrlKey || event.metaKey || event.altKey

  switch (event.key) {
    case 'ArrowUp':
    case 'ArrowDown':
    case 'ArrowLeft':
    case 'ArrowRight':
    case 'Home':
    case 'End': {
      if (hasModifier) {
        return
      }

      const next = getNextCard(card, event.key)

      event.preventDefault()

      if (next) {
        if (event.shiftKey && config.value.selectable) {
          if (!controller.selectedIds.value.has(card.id)) {
            controller.selectCard(card.id, 'replace')
          }

          controller.selectCard(next, 'range')
        }

        void ui.focusCard(next)
      }

      return
    }
    case 'Enter':
      if (!hasModifier && !event.shiftKey) {
        event.preventDefault()
        ui.actions.openCard(card.id)
      }

      return
    case ' ':
      event.preventDefault()

      if (hasModifier && config.value.selectable) {
        controller.selectCard(card.id, 'toggle')
      } else if (!hasModifier) {
        dnd.pickUp(card.id)
      }

      return
    case 'Escape':
      if (controller.selectedIds.value.size > 0) {
        event.preventDefault()
        event.stopPropagation()
        controller.clearSelection()
      }
  }
}

const DIRECTIONS: Record<string, 'up' | 'down' | 'left' | 'right' | 'start' | 'end'> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Home: 'start',
  End: 'end',
}

/**
 * Keys while a card is moved with the keyboard.
 *
 * On the window, since the card may stop being rendered when the target is far away from it.
 */
function onDragKeydown(event: KeyboardEvent) {
  const direction = DIRECTIONS[event.key]

  if (direction) {
    dnd.moveTarget(direction)
  } else if (event.key === ' ' || event.key === 'Enter') {
    if (!event.repeat) {
      dnd.dropWithKeyboard()
    }
  } else if (event.key === 'Escape') {
    dnd.cancel()
  } else if (event.key === 'Tab') {
    dnd.cancel()
    return
  } else {
    return
  }

  event.preventDefault()
  event.stopPropagation()
}

const cancelDrag = () => dnd.cancel()

function stopKeyboardDrag() {
  window.removeEventListener('keydown', onDragKeydown, true)
  window.removeEventListener('pointerdown', cancelDrag, true)
}

watch(
  () => dnd.drag.value?.mode === 'keyboard',
  (active) => {
    stopKeyboardDrag()

    if (active) {
      window.addEventListener('keydown', onDragKeydown, true)
      window.addEventListener('pointerdown', cancelDrag, true)
    }
  },
  { flush: 'sync' },
)
onBeforeUnmount(stopKeyboardDrag)

// The field for a new card may belong to a column that is out of sight.
watch(ui.composer, async (composer) => {
  if (composer) {
    await nextTick()
    findByData(
      viewportElement.value,
      '[data-kanban-track-column]',
      'kanbanTrackColumn',
      composer.columnId,
    )?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }
})

const setViewport = (element: unknown) => {
  viewportElement.value = element as HTMLElement | null
}
</script>

<template>
  <div v-if="isLoading" v-bind="getStyles('state')" role="status" :aria-label="labels.loading">
    <KanbanSlot v-if="slots.loading" name="loading" />
    <div v-else v-bind="getStyles('skeleton')" aria-hidden="true">
      <div v-for="column in 4" :key="column">
        <Skeleton :height="20" width="50%" />
        <Skeleton v-for="card in 5 - column" :key="card" :height="72" />
      </div>
    </div>
  </div>

  <div v-else-if="hasFailed" v-bind="getStyles('state')" role="alert">
    <KanbanSlot
      v-if="slots.error"
      name="error"
      :payload="{ error: controller.error.value, retry, controller }"
    />
    <EmptyState v-else :title="labels.loadError">
      <EmptyState.Actions>
        <Button variant="default" @click="retry">{{ labels.retry }}</Button>
      </EmptyState.Actions>
    </EmptyState>
  </div>

  <template v-else>
    <div v-if="hasNoResults" v-bind="getStyles('noResults')" role="status">
      <KanbanSlot v-if="slots.noResults" name="noResults" :payload="{ controller }" />
      <template v-else>
        <span>
          <strong>{{ labels.noResults }}.</strong> {{ labels.noResultsDescription }}
        </span>
        <Button variant="default" size="compact-sm" @click="resetQuery">
          {{ labels.clearFilters }}
        </Button>
      </template>
    </div>

    <div
      :ref="setViewport"
      v-bind="getStyles('viewport')"
      :data-scroll="controller.laneLayout.value.hasLanes ? 'board' : config.scroll"
      :data-dragging="(!!dnd.drag.value && !dnd.drag.value.settling) || undefined"
      :aria-busy="controller.status.value === 'loading' || undefined"
      @pointerdown="dnd.listeners.onPointerdown"
      @touchmove="dnd.listeners.onTouchmove"
      @dragover="dnd.listeners.onDragover"
      @dragleave="dnd.listeners.onDragleave"
      @drop="dnd.listeners.onDrop"
      @click="onClick"
      @dblclick="onDoubleClick"
      @contextmenu="onContextmenu"
      @focusin="onFocusin"
      @keydown="onKeydown"
    >
      <div v-bind="getStyles('board')" :style="[getStyles('board').style, boardStyle]">
        <div v-if="config.sections.columnHeaders" v-bind="getStyles('header')">
          <KanbanColumnHeader
            v-for="cell in layout.header"
            :key="cell.column.id"
            :cell="cell"
            :width="config.columnWidth"
          />
          <div
            v-if="canAddColumn"
            v-bind="getStyles('addColumn')"
            :style="{ gridColumn: layout.tracks.length + 1, gridRow: `1 / span ${layout.depth}` }"
            :data-active="adding === 'column' || undefined"
          >
            <KanbanInlineInput
              v-if="adding === 'column'"
              value=""
              :label="labels.columnTitlePlaceholder"
              :placeholder="labels.columnTitlePlaceholder"
              @finish="onAdded"
            />
            <ActionIcon
              v-else
              variant="subtle"
              color="gray"
              size="28"
              :aria-label="labels.addColumn"
              :title="labels.addColumn"
              @click="adding = 'column'"
            >
              <KanbanActionIcon icon="plus" />
            </ActionIcon>
          </div>
        </div>

        <EmptyState
          v-if="layout.tracks.length === 0"
          v-bind="getStyles('empty')"
          :title="labels.emptyBoard"
          :description="canAddColumn ? labels.emptyBoardDescription : undefined"
        />

        <template v-else>
          <KanbanLane
            v-for="(lane, index) in lanes"
            :key="lane.id"
            :lane="lane"
            :far="isFar(lane, index)"
            :last="lane.id === lastLeafId"
          />
          <div v-if="canAddSwimlane" v-bind="getStyles('addSwimlane')">
            <KanbanInlineInput
              v-if="adding === 'swimlane'"
              value=""
              :label="labels.swimlaneTitlePlaceholder"
              :placeholder="labels.swimlaneTitlePlaceholder"
              @finish="onAdded"
            />
            <Button
              v-else
              variant="subtle"
              color="gray"
              size="compact-sm"
              @click="adding = 'swimlane'"
            >
              <template #leftSection><KanbanActionIcon icon="plus" :size="14" /></template>
              {{ labels.addSwimlane }}
            </Button>
          </div>
        </template>
      </div>
    </div>
  </template>
</template>
