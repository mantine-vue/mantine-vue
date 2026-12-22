<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ActionIcon, UnstyledButton } from '@mantine-vue/core'
import { ROOT_LANE_ID, UNASSIGNED_LANE_ID, type KanbanLane } from '../../core/layout'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanAggregations from './KanbanAggregations.vue'
import KanbanCell from './KanbanCell.vue'
import KanbanInlineInput from './KanbanInlineInput.vue'
import KanbanLimitBadge from './KanbanLimitBadge.vue'
import KanbanResizeHandle from './KanbanResizeHandle.vue'
import { KanbanSlot } from './KanbanSlot'

defineOptions({ name: 'KanbanLane' })

const props = defineProps<{
  lane: KanbanLane

  /** Whether the lane is far from the visible area. Its cells are not rendered. */
  far?: boolean

  /** Whether this is the last lane with cards. */
  last?: boolean
}>()

const MIN_HEIGHT = 96
const MAX_HEIGHT = 2000

const { controller, labels, config, ui, dnd, viewport, compact, gap, getStyles, getColor, slots } =
  useKanbanContext()

const row = ref<HTMLElement | null>(null)
const swimlane = computed(() => props.lane.swimlane)
const hasHeader = computed(() => props.lane.id !== ROOT_LANE_ID)
const title = computed(
  () =>
    props.lane.title ||
    (props.lane.id === UNASSIGNED_LANE_ID ? labels.value.unassigned : props.lane.id),
)
const status = computed(() => controller.getSwimlaneLimit(props.lane.id))
const aggregations = computed(() => controller.getSwimlaneAggregations(props.lane.id))
const tracks = computed(() => controller.columnLayout.value.tracks)
const height = computed(() => controller.swimlaneHeights.value[props.lane.id] ?? null)

/** Without swimlanes every column scrolls. Lanes only do when they have a height. */
const scrolls = computed(() =>
  hasHeader.value ? height.value !== null : config.value.scroll === 'column',
)

const rowStyle = computed(() =>
  hasHeader.value && height.value !== null
    ? // Cells scroll when their cards need more than that.
      { flex: 'none', height: `${height.value}px`, gridTemplateRows: 'minmax(0, 1fr)' }
    : undefined,
)

/* Skipped lanes keep the height they had. */

const skippedHeight = ref<number | null>(null)

watch(
  () => props.far,
  (far) => {
    skippedHeight.value = far ? row.value?.offsetHeight || null : null
  },
  { flush: 'pre' },
)

const spacerHeight = computed(() => {
  const count = tracks.value.reduce(
    (most, track) => Math.max(most, controller.getCellCards(props.lane.id, track.id).length),
    1,
  )

  return (
    height.value ??
    skippedHeight.value ??
    count * (config.value.estimatedCardHeight + gap.value) + 48
  )
})

const isRenaming = computed(
  () => ui.renaming.value?.type === 'swimlane' && ui.renaming.value.id === props.lane.id,
)
const canMove = computed(
  () =>
    config.value.draggable &&
    !!swimlane.value &&
    !swimlane.value.locked &&
    props.lane.siblingIds.length > 1 &&
    controller.can('swimlane:move', { swimlane: swimlane.value }),
)

const insertion = computed(() => {
  const target = dnd.entityTarget.value

  if (target?.type !== 'swimlane') {
    return undefined
  }

  if (target.beforeId === props.lane.id) {
    return 'before'
  }

  return target.beforeId === null && target.lastId === props.lane.id ? 'after' : undefined
})

const headerStyle = computed(() => ({
  '--kb-lane-color': getColor(props.lane.color),
  '--kb-lane-depth': props.lane.depth,
}))

const toggle = () => controller.toggleSwimlane(props.lane.id)

function onRenamed(value: string | null) {
  ui.renaming.value = null

  if (value !== null) {
    void controller.updateSwimlane(props.lane.id, { title: value })
  }
}

function onContextmenu(event: MouseEvent) {
  if (swimlane.value && config.value.swimlaneMenu.length > 0 && !isRenaming.value) {
    event.preventDefault()
    ui.contextMenu.value = {
      x: event.clientX,
      y: event.clientY,
      scope: 'swimlane',
      ids: [props.lane.id],
    }
  }
}
</script>

<template>
  <div
    v-bind="getStyles('lane')"
    :data-kanban-track-lane="props.lane.id"
    :data-collapsed="props.lane.collapsed || undefined"
    :data-root="!hasHeader || undefined"
  >
    <div
      v-if="hasHeader"
      v-bind="getStyles('laneHeader')"
      :style="[getStyles('laneHeader').style, headerStyle]"
      :data-kanban-lane="props.lane.id"
      :data-draggable="canMove || undefined"
      :data-dragging="
        (dnd.drag.value?.type === 'swimlane' && dnd.drag.value.activeId === props.lane.id) ||
        undefined
      "
      :data-colored="!!props.lane.color || undefined"
      :data-insert="insertion"
      @contextmenu="onContextmenu"
    >
      <div v-bind="getStyles('laneHeaderContent')">
        <KanbanSlot
          v-if="slots.swimlaneHeader"
          name="swimlaneHeader"
          :payload="{ lane: props.lane, swimlane, status, aggregations, toggle, controller }"
        />
        <template v-else>
          <KanbanInlineInput
            v-if="isRenaming"
            :value="title"
            :label="labels.swimlaneTitlePlaceholder"
            @finish="onRenamed"
          />
          <div
            v-else
            v-bind="getStyles('laneTitle')"
            role="heading"
            :aria-level="config.headingOrder"
          >
            <UnstyledButton
              v-if="config.collapsible"
              v-bind="getStyles('laneToggle')"
              :aria-expanded="!props.lane.collapsed"
              data-kanban-handle
              @click="toggle"
            >
              <KanbanActionIcon
                :icon="props.lane.collapsed ? 'chevronRight' : 'chevronDown'"
                :class="props.lane.collapsed ? 'mantine-rotate-rtl' : undefined"
              />
              {{ title }}
            </UnstyledButton>
            <template v-else>{{ title }}</template>
          </div>
          <KanbanLimitBadge v-if="config.sections.counts" :status="status" />
          <KanbanAggregations :items="aggregations" />
          <ActionIcon
            v-if="swimlane && config.swimlaneMenu.length > 0"
            variant="subtle"
            color="gray"
            size="24"
            aria-haspopup="menu"
            :aria-label="labels.swimlaneActions(title)"
            @click="ui.openMenu('swimlane', [props.lane.id], $event)"
          >
            <KanbanActionIcon icon="dots" />
          </ActionIcon>
        </template>
      </div>
    </div>

    <template v-if="props.lane.isLeaf && !props.lane.collapsed">
      <div v-if="props.far" :style="{ height: `${spacerHeight}px` }" />
      <div
        v-else
        ref="row"
        v-bind="getStyles('laneCells')"
        :style="[getStyles('laneCells').style, rowStyle]"
      >
        <KanbanCell
          v-for="track in tracks"
          :key="track.id"
          :lane="props.lane"
          :track="track"
          :far="viewport.farColumns.value.has(track.id)"
          :scrolls="scrolls"
          :last="props.last"
        />
      </div>
      <KanbanResizeHandle
        v-if="hasHeader && config.resizable && !compact && !props.far"
        axis="y"
        :label="labels.resizeSwimlane(title)"
        :value="height"
        :min="MIN_HEIGHT"
        :max="MAX_HEIGHT"
        :get-element="() => row"
        @resize="controller.setSwimlaneHeight(props.lane.id, $event)"
      />
    </template>
  </div>
</template>
