<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Button, UnstyledButton } from '@mantine-vue/core'
import { useVirtualCards } from '../../composables/use-virtual-cards'
import { UNASSIGNED_LANE_ID, type KanbanColumnTrack, type KanbanLane } from '../../core/layout'
import { useKanbanContext } from '../../Kanban.context'
import { getRejectionMessage } from '../../labels'
import type { KanbanCard as KanbanCardData } from '../../types'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanCard from './KanbanCard.vue'
import KanbanComposer from './KanbanComposer.vue'
import KanbanLimitBadge from './KanbanLimitBadge.vue'
import { KanbanSlot } from './KanbanSlot'

defineOptions({ name: 'KanbanCell' })

const props = defineProps<{
  lane: KanbanLane

  track: KanbanColumnTrack

  /** Whether the cell is far from the visible area. Its cards are not rendered. */
  far?: boolean

  /** Whether the cell scrolls on its own instead of with the board. */
  scrolls?: boolean

  /** Whether this is the last cell of the column. */
  last?: boolean
}>()

const {
  controller,
  labels,
  config,
  ui,
  dnd,
  viewport,
  viewportElement,
  getStyles,
  cardStyles,
  gap,
  slots,
} = useKanbanContext()

const cell = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)

const cards = computed(() => controller.getCellCards(props.lane.id, props.track.id))
const ids = computed(() => cards.value.map((card) => card.id))
const isVirtual = computed(() => {
  const { virtualize, virtualizeThreshold } = config.value

  return virtualize === 'auto' ? ids.value.length > virtualizeThreshold : virtualize
})

const virtual = useVirtualCards({
  ids: () => ids.value,
  container: list,
  scroller: () => (props.scrolls ? scroller.value : viewportElement.value),
  enabled: () => isVirtual.value,
  estimate: () => config.value.estimatedCardHeight,
  gap: () => gap.value,
  subscribe: viewport.subscribe,
})

const isRendered = computed(() => !props.far && !props.track.collapsed)
const rendered = computed(() =>
  isRendered.value ? cards.value.slice(virtual.start.value, virtual.end.value) : [],
)

/** Height the cards had before they were skipped, so that the board does not jump. */
const skippedHeight = ref<number | null>(null)

watch(
  isRendered,
  (value) => {
    skippedHeight.value = value ? null : list.value?.offsetHeight || null
  },
  { flush: 'pre' },
)

const listStyle = computed(() => {
  if (!isRendered.value) {
    const estimate = ids.value.length * (config.value.estimatedCardHeight + gap.value)

    return { minHeight: `${skippedHeight.value ?? estimate}px` }
  }

  return isVirtual.value
    ? {
        paddingTop: `${virtual.paddingTop.value}px`,
        paddingBottom: `${virtual.paddingBottom.value}px`,
      }
    : undefined
})

const target = computed(() => {
  const current = dnd.target.value

  return current?.laneId === props.lane.id && current.columnId === props.track.id ? current : null
})
const externalTarget = computed(() => {
  const current = dnd.externalTarget.value

  return current?.laneId === props.lane.id && current.columnId === props.track.id ? current : null
})

/** While a preview follows the pointer, the card itself makes room. */
const hidesDragged = computed(
  () =>
    config.value.dropIndicator === 'placeholder' &&
    dnd.drag.value?.mode === 'pointer' &&
    !dnd.drag.value.settling &&
    !!dnd.target.value,
)

const indicatorAtEnd = computed(
  () =>
    !!target.value &&
    target.value.beforeId === null &&
    isRendered.value &&
    (!isVirtual.value || virtual.end.value === ids.value.length),
)

const placeholderStyle = computed(() => ({
  '--kb-placeholder-height': `${Math.max(target.value?.height ?? 0, 32)}px`,
}))

/** One card per cell is in the tab order, the arrow keys reach the others. */
const tabStopId = computed(() => {
  const active = ui.activeId.value

  return active && rendered.value.some((card) => card.id === active)
    ? active
    : (rendered.value[0]?.id ?? null)
})

const unregister = ref<(() => void) | null>(null)

async function scrollToCard(index: number) {
  cell.value?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  viewport.update()
  await nextTick()
  virtual.scrollToIndex(index)
}

watch(
  [() => props.lane.id, () => props.track.id] as const,
  ([laneId, columnId]) => {
    unregister.value?.()
    unregister.value = ui.registerCell(laneId, columnId, (index) => void scrollToCard(index))
  },
  { immediate: true },
)
onBeforeUnmount(() => unregister.value?.())

const isAdding = computed(
  () =>
    ui.composer.value?.columnId === props.track.id && ui.composer.value.laneId === props.lane.id,
)

const canAdd = computed(
  () =>
    config.value.sections.addCard &&
    !props.track.isGroup &&
    props.track.column.allowAdd !== false &&
    props.lane.swimlane?.allowDrop !== false &&
    !controller.readOnly.value &&
    controller.can('card:create', { column: props.track.column, swimlane: props.lane.swimlane }),
)

const openComposer = () => {
  ui.actions.openNewCard({ columnId: props.track.id, laneId: props.lane.id })
}

const remaining = computed(() =>
  props.last && !props.track.collapsed ? controller.getRemainingCount(props.track.id) : 0,
)
const isLoadingMore = computed(() => controller.loadingColumns.value.has(props.track.id))
const loadMoreElement = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | undefined

const loadMore = () => {
  void controller.loadMore(props.track.id)
}

// Reobserve after progress only. Retrying on every loading change loops on network failures.
watch(
  [loadMoreElement, remaining] as const,
  ([element]) => {
    observer?.disconnect()

    if (element && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore()
        }
      })
      observer.observe(element)
    }
  },
  { flush: 'post' },
)
onBeforeUnmount(() => observer?.disconnect())

const laneTitle = computed(() =>
  controller.laneLayout.value.hasLanes
    ? props.lane.title || (props.lane.id === UNASSIGNED_LANE_ID ? labels.value.unassigned : null)
    : null,
)
const label = computed(() =>
  labels.value.cell(props.track.column.title, laneTitle.value, ids.value.length),
)

const isEmpty = computed(
  () =>
    ids.value.length === 0 &&
    !target.value &&
    !isAdding.value &&
    !controller.laneLayout.value.hasLanes,
)

const cellLimit = computed(() =>
  config.value.sections.counts &&
  props.track.column.limit?.scope === 'cell' &&
  controller.laneLayout.value.hasLanes
    ? controller.getColumnLimit(props.track.column.id, props.lane.id)
    : null,
)

const isRenaming = (card: KanbanCardData<any>) =>
  ui.renaming.value?.type === 'card' && ui.renaming.value.id === card.id

const expand = () => controller.toggleColumn(props.track.id, false)
</script>

<template>
  <div
    ref="cell"
    v-bind="getStyles('cell')"
    data-kanban-cell
    :data-lane-id="props.lane.id"
    :data-column-id="props.track.id"
    :data-collapsed="props.track.collapsed || undefined"
    :data-over="!!target || (!!externalTarget && !externalTarget.cardId) || undefined"
    :data-rejected="!!target?.rejection || undefined"
    :data-scrolls="props.scrolls || undefined"
    :data-limit="cellLimit?.state"
  >
    <UnstyledButton
      v-if="props.track.collapsed"
      v-bind="getStyles('collapsedCell')"
      :aria-label="`${labels.expandColumn(props.track.column.title)}, ${labels.cardCount(ids.length)}`"
      @click="expand"
    >
      <span v-if="config.sections.counts">{{ ids.length }}</span>
      <span v-if="!controller.laneLayout.value.hasLanes" v-bind="getStyles('collapsedTitle')">
        {{ props.track.column.title }}
      </span>
    </UnstyledButton>

    <template v-else>
      <div v-if="cellLimit" v-bind="getStyles('cellLimit')">
        <KanbanLimitBadge :status="cellLimit" />
      </div>
      <div ref="scroller" v-bind="getStyles('cellScroller')" data-kanban-scroller="">
        <div
          ref="list"
          v-bind="getStyles('cellList')"
          :style="[getStyles('cellList').style, listStyle]"
          :role="ids.length > 0 ? 'list' : 'group'"
          :aria-label="label"
        >
          <template v-for="card in rendered" :key="card.id">
            <div
              v-if="target && target.beforeId === card.id"
              v-bind="getStyles('placeholder')"
              :style="[getStyles('placeholder').style, placeholderStyle]"
              :data-variant="config.dropIndicator"
              data-kanban-placeholder
              aria-hidden="true"
            />
            <div
              :ref="(element) => virtual.setElement(card.id, element as HTMLElement | null)"
              v-bind="cardStyles.cardItem"
              role="listitem"
              :data-hidden="(hidesDragged && dnd.draggedIds.value.has(card.id)) || undefined"
            >
              <KanbanCard
                :card="card"
                :selected="controller.selectedIds.value.has(card.id)"
                :tab-stop="tabStopId === card.id"
                :dragging="dnd.draggedIds.value.has(card.id)"
                :draggable="dnd.canDragCard(card)"
                :blocked="controller.isBlocked(card.id)"
                :pending="controller.pendingIds.value.has(card.id)"
                :renaming="isRenaming(card)"
                :drop-active="externalTarget?.cardId === card.id"
              />
            </div>
          </template>
          <div
            v-if="indicatorAtEnd"
            v-bind="getStyles('placeholder')"
            :style="[getStyles('placeholder').style, placeholderStyle]"
            :data-variant="config.dropIndicator"
            data-kanban-placeholder
            aria-hidden="true"
          />
        </div>

        <div v-if="isEmpty && isRendered" v-bind="getStyles('cellEmpty')">
          <KanbanSlot
            v-if="slots.emptyColumn"
            name="emptyColumn"
            :payload="{ column: props.track.column, controller }"
          />
          <template v-else>{{ labels.emptyColumn }}</template>
        </div>

        <div v-if="remaining > 0" ref="loadMoreElement" v-bind="getStyles('loadMore')">
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            fullWidth
            :loading="isLoadingMore"
            @click="loadMore"
          >
            {{ labels.loadMore }} ({{ remaining }})
          </Button>
        </div>
      </div>

      <div v-if="target?.rejection" v-bind="getStyles('rejection')" aria-hidden="true">
        <KanbanActionIcon icon="blocked" :size="14" />
        {{ getRejectionMessage(labels, target.rejection) }}
      </div>

      <KanbanComposer v-if="isAdding" :column-id="props.track.id" :lane-id="props.lane.id" />
      <UnstyledButton
        v-else-if="canAdd && isRendered"
        v-bind="getStyles('addCard')"
        :aria-label="labels.addCardTo(props.track.column.title)"
        @click="openComposer"
      >
        <KanbanActionIcon icon="plus" :size="14" />
        {{ labels.addCard }}
      </UnstyledButton>
    </template>
  </div>
</template>
