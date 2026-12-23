<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import { ActionIcon, Avatar, Checkbox, Loader, Progress } from '@mantine-vue/core'
import type { KanbanIconName } from '../../icons/icon-paths'
import { getFieldValue, joinTexts } from '../../core/utils'
import {
  useKanbanContext,
  type KanbanCardField,
  type KanbanCardFieldName,
} from '../../Kanban.context'
import type { KanbanCard, KanbanLabel } from '../../types'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanInlineInput from './KanbanInlineInput.vue'
import { KanbanSlot } from './KanbanSlot'

defineOptions({ name: 'KanbanCard', inheritAttrs: false })

// Only primitives besides the card. A cell renders again often, its cards should not.
const props = defineProps<{
  card: KanbanCard<any>
  selected?: boolean

  /** Whether the card can be reached with the tab key. */
  tabStop?: boolean
  dragging?: boolean
  draggable?: boolean

  /** Whether an unfinished card has to be finished first. */
  blocked?: boolean

  /** Whether a change is on its way to the backend. */
  pending?: boolean
  renaming?: boolean

  /** Whether this is the preview that follows the pointer. */
  overlay?: boolean

  /** Whether files can be dropped here right now. */
  dropActive?: boolean
}>()

const attrs = useAttrs()
const { controller, labels, config, ui, cardStyles, getColor, instructionsId, slots } =
  useKanbanContext()

/** Initials are small, they need more contrast than the color of the avatar has. */
const AVATAR_STYLES = { placeholder: { color: 'var(--mantine-color-text)' } }
const MAX_AVATARS = 3

const isOverdue = computed(() => controller.isOverdue(props.card))
const priority = computed(() =>
  props.card.priority
    ? controller.priorities.value.find((item) => item.id === props.card.priority)
    : undefined,
)
const cardLabels = computed<KanbanLabel[]>(() =>
  (props.card.labelIds ?? []).flatMap(
    (id) => controller.labelOptions.value.find((label) => label.id === id) ?? [],
  ),
)
const assignees = computed(() =>
  (props.card.assigneeIds ?? []).flatMap((id) => controller.getUser(id) ?? []),
)
const checklistDone = computed(() => props.card.checklist?.filter((item) => item.done).length ?? 0)
const title = computed(() => props.card.title || labels.value.untitledCard)
const accessibleName = computed(() =>
  joinTexts([
    title.value,
    props.selected && labels.value.selected,
    props.card.locked && labels.value.locked,
    props.blocked && labels.value.blocked,
    isOverdue.value && labels.value.overdue,
  ]),
)
const innerTabIndex = computed(() => (props.tabStop ? 0 : -1))
const canRename = computed(
  () =>
    config.value.inlineEditing &&
    !props.card.locked &&
    controller.can('card:update', { card: props.card, field: 'title' }),
)
const style = computed(() => {
  const color = getColor(props.card.color)

  return color ? { '--kb-card-color': color } : undefined
})

interface MetaItem {
  icon: KanbanIconName
  text: string

  /** Read out instead of the text, which is often just a number. */
  label: string
  color?: string
  alert?: boolean
}

function getMeta(field: KanbanCardFieldName): MetaItem | null {
  const { card } = props
  const count = (list: unknown[] | undefined, icon: KanbanIconName, label: (n: number) => string) =>
    list?.length ? { icon, text: String(list.length), label: label(list.length) } : null

  switch (field) {
    case 'priority':
      return priority.value
        ? {
            icon: 'flag',
            text: priority.value.label,
            label: labels.value.priority(priority.value.label),
            color: getColor(priority.value.color),
          }
        : null
    case 'dueDate': {
      if (!card.dueDate) {
        return null
      }

      const date = config.value.formatDate(card.dueDate)
      const label = labels.value.due(date)

      return {
        icon: 'calendar',
        text: date,
        label: isOverdue.value ? `${label}, ${labels.value.overdue}` : label,
        alert: isOverdue.value,
      }
    }
    case 'checklist': {
      const total = card.checklist?.length ?? 0

      return total > 0
        ? {
            icon: 'checklist',
            text: `${checklistDone.value}/${total}`,
            label: labels.value.checklistProgress(checklistDone.value, total),
          }
        : null
    }
    case 'dependencies':
      return props.blocked
        ? {
            icon: 'blocked',
            text: labels.value.blocked,
            label: labels.value.blocked,
            alert: true,
          }
        : null
    case 'comments':
      return count(card.comments, 'message', labels.value.commentCount)
    case 'attachments':
      return count(card.attachments, 'paperclip', labels.value.attachmentCount)
    case 'votes':
      return count(card.votes, 'vote', labels.value.voteCount)
    default:
      return null
  }
}

const meta = computed(() =>
  config.value.cardLayout.meta.flatMap((field) => {
    const item = getMeta(field)

    return item ? [{ field, ...item }] : []
  }),
)

function getCustomValue(field: KanbanCardField) {
  const value = getFieldValue(props.card, field.name)
  const text = field.format
    ? field.format(value, props.card)
    : value === null || value === undefined || value === ''
      ? null
      : String(value)

  return text ?? null
}

const body = computed(() =>
  config.value.cardLayout.body.flatMap(
    (field): { key: string; name: KanbanCardFieldName | null; label?: string; text?: string }[] => {
      if (typeof field !== 'string') {
        const text = getCustomValue(field)

        return text === null ? [] : [{ key: field.name, name: null, label: field.label, text }]
      }

      const isVisible =
        field === 'title' ||
        (field === 'labels' && cardLabels.value.length > 0) ||
        (field === 'type' && !!props.card.type) ||
        (field === 'description' && !!props.card.description) ||
        (field === 'progress' && props.card.progress !== undefined)

      return isVisible ? [{ key: field, name: field }] : []
    },
  ),
)

const slotPayload = computed(() => ({
  card: props.card,
  selected: !!props.selected,
  dragging: !!props.dragging,
  blocked: !!props.blocked,
  overdue: isOverdue.value,
  controller,
}))

function onRenamed(value: string | null) {
  ui.renaming.value = null

  if (value !== null) {
    void controller.updateCard(props.card.id, { title: value })
  }

  void ui.focusCard(props.card.id)
}

function onTitleDoubleClick(event: Event) {
  if (canRename.value && !props.overlay) {
    event.stopPropagation()
    ui.actions.startRename('card', props.card.id)
  }
}
</script>

<template>
  <div
    v-bind="{ ...attrs, ...cardStyles.card }"
    :style="[cardStyles.card.style, style]"
    :data-card-id="props.overlay ? undefined : props.card.id"
    :data-type="props.card.type"
    :data-selected="props.selected || undefined"
    :data-dragging="props.dragging || undefined"
    :data-draggable="props.draggable || undefined"
    :data-blocked="props.blocked || undefined"
    :data-overdue="isOverdue || undefined"
    :data-locked="props.card.locked || undefined"
    :data-pending="props.pending || undefined"
    :data-overlay="props.overlay || undefined"
    :data-drop-active="props.dropActive || undefined"
    :data-colored="props.card.color ? true : undefined"
    role="group"
    :aria-roledescription="labels.card"
    :aria-label="accessibleName"
    :aria-describedby="props.draggable && !props.overlay ? instructionsId : undefined"
    :aria-busy="props.pending || undefined"
    :tabindex="props.overlay ? undefined : innerTabIndex"
  >
    <div v-if="slots.card" v-bind="cardStyles.cardContent">
      <KanbanSlot name="card" :payload="slotPayload" />
    </div>
    <template v-else>
      <img
        v-if="config.cardLayout.cover && props.card.cover"
        v-bind="cardStyles.cardCover"
        :src="props.card.cover"
        alt=""
        loading="lazy"
        draggable="false"
      />

      <div v-bind="cardStyles.cardContent">
        <KanbanSlot v-if="slots.cardHeader" name="cardHeader" :payload="slotPayload" />

        <template v-for="field in body" :key="field.key">
          <div v-if="field.name === 'labels'" v-bind="cardStyles.cardLabels">
            <span
              v-for="label in cardLabels"
              :key="label.id"
              v-bind="cardStyles.cardLabel"
              :style="[cardStyles.cardLabel.style, { '--kb-label-color': getColor(label.color) }]"
            >
              {{ label.name }}
            </span>
          </div>
          <div v-else-if="field.name === 'type'" v-bind="cardStyles.cardType">
            {{ props.card.type }}
          </div>
          <template v-else-if="field.name === 'title'">
            <KanbanInlineInput
              v-if="props.renaming"
              :value="props.card.title"
              :label="labels.fields.title"
              multiline
              @finish="onRenamed"
            />
            <div v-else v-bind="cardStyles.cardTitle" @dblclick="onTitleDoubleClick">
              <KanbanActionIcon v-if="props.card.locked" icon="lock" :size="13" />
              {{ title }}
            </div>
          </template>
          <div v-else-if="field.name === 'description'" v-bind="cardStyles.cardDescription">
            {{ props.card.description }}
          </div>
          <Progress
            v-else-if="field.name === 'progress'"
            :value="props.card.progress!"
            size="xs"
            :aria-label="labels.progress"
          />
          <div v-else v-bind="cardStyles.cardField" :data-field="field.key">
            <span v-if="field.label" v-bind="cardStyles.cardFieldLabel">{{ field.label }}</span>
            <span>{{ field.text }}</span>
          </div>
        </template>

        <KanbanSlot v-if="slots.cardContent" name="cardContent" :payload="slotPayload" />

        <div
          v-if="meta.length > 0 || (config.cardLayout.assignees && assignees.length > 0)"
          v-bind="cardStyles.cardFooter"
        >
          <span
            v-for="item in meta"
            :key="item.field"
            v-bind="cardStyles.cardMeta"
            :data-field="item.field"
            :data-alert="item.alert || undefined"
            :style="[cardStyles.cardMeta.style, { '--kb-meta-color': item.color }]"
            role="img"
            :aria-label="item.label"
            :title="item.label"
          >
            <KanbanActionIcon :icon="item.icon" :size="14" />
            <span>{{ item.text }}</span>
          </span>
          <Avatar.Group
            v-if="config.cardLayout.assignees && assignees.length > 0"
            v-bind="cardStyles.cardAssignees"
            :spacing="6"
            role="img"
            :aria-label="assignees.map((user) => user.name).join(', ')"
          >
            <Avatar
              v-for="user in assignees.slice(0, MAX_AVATARS)"
              :key="user.id"
              :src="user.avatar"
              :name="user.name"
              :color="user.color ?? 'initials'"
              :title="user.name"
              size="22"
              :styles="AVATAR_STYLES"
              radius="xl"
            />
            <Avatar
              v-if="assignees.length > MAX_AVATARS"
              size="22"
              radius="xl"
              :styles="AVATAR_STYLES"
            >
              +{{ assignees.length - MAX_AVATARS }}
            </Avatar>
          </Avatar.Group>
        </div>

        <KanbanSlot v-if="slots.cardFooter" name="cardFooter" :payload="slotPayload" />
      </div>
    </template>

    <div v-if="!props.overlay" v-bind="cardStyles.cardControls">
      <Loader v-if="props.pending" size="12" :aria-label="labels.saving" />
      <Checkbox
        v-if="config.selectable"
        :checked="props.selected"
        size="xs"
        :aria-label="labels.selectCard(title)"
        :tabindex="innerTabIndex"
        @update:checked="controller.selectCard(props.card.id, 'toggle')"
      />
      <ActionIcon
        v-if="config.sections.cardMenu && config.cardMenu.length > 0"
        variant="subtle"
        color="gray"
        size="24"
        aria-haspopup="menu"
        :aria-label="labels.cardActions(title)"
        :tabindex="innerTabIndex"
        @click.stop="ui.openMenu('card', ui.getActionIds(props.card.id), $event)"
      >
        <KanbanActionIcon icon="dots" />
      </ActionIcon>
      <button
        v-if="config.withDragHandle && props.draggable"
        v-bind="cardStyles.cardHandle"
        type="button"
        data-kanban-handle
        :aria-label="labels.dragHandle(title)"
        tabindex="-1"
      >
        <KanbanActionIcon icon="grip" />
      </button>
    </div>
  </div>
</template>
