<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import {
  Avatar,
  Badge,
  Button,
  Group,
  Loader,
  Menu,
  MultiSelect,
  Popover,
  TextInput,
  UnstyledButton,
} from '@mantine-vue/core'
import type { PdfAnnotation, PdfReviewStatus } from '../../types'
import { describeAnnotation } from '../../labels'
import type { PdfIconName } from '../../icons/icon-paths'
import { usePdfContext } from '../../PdfViewer.context'
import PdfActionIcon from './PdfActionIcon.vue'
import PdfButton from './PdfButton.vue'
import PdfCommentInput from './PdfCommentInput.vue'
import { PdfSlot } from './PdfSlot'

defineOptions({ name: 'PdfComments' })

const { controller, labels, getStyles, ui, config, slots } = usePdfContext()
const { annotations } = controller
const root = ref<HTMLElement | null>(null)
const isLoading = ref(false)
const limit = ref(100)

/** Reply that is being edited. */
const editingReply = ref<string | null>(null)
const STATUS_COLORS: Record<PdfReviewStatus, string> = {
  none: 'gray',
  accepted: 'teal',
  rejected: 'red',
  cancelled: 'gray',
  completed: 'blue',
}

onMounted(async () => {
  isLoading.value = true
  await controller.attempt(annotations.loadAll)
  isLoading.value = false
  scrollToSelected()
})

/** Links and redactions are not comments. */
const items = computed(() =>
  annotations.filtered.value.filter(({ type }) => type !== 'link' && type !== 'redaction'),
)
const groups = computed(() => {
  const result: { pageId: string; items: PdfAnnotation[] }[] = []

  items.value.slice(0, limit.value).forEach((annotation) => {
    const last = result.at(-1)

    if (last?.pageId === annotation.pageId) {
      last.items.push(annotation)
    } else {
      result.push({ pageId: annotation.pageId, items: [annotation] })
    }
  })

  return result
})

function scrollToSelected() {
  const [id] = annotations.selection.value

  if (id) {
    const index = items.value.findIndex((item) => item.id === id)

    if (index >= limit.value) {
      limit.value = index + 50
    }

    void nextTick(() =>
      root.value
        ?.querySelector(`[data-comment="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: 'nearest' }),
    )
  }
}

watch(annotations.selection, scrollToSelected)

function handleScroll(event: Event) {
  const node = event.target as HTMLElement

  if (node.scrollTop + node.clientHeight > node.scrollHeight - 300) {
    limit.value = Math.min(items.value.length, limit.value + 100)
  }
}

const getPageLabel = (pageId: string) => {
  const index = controller.core.pageIndexes.value.get(pageId) ?? 0

  return labels.value.page(controller.pageList.value[index]?.label ?? String(index + 1))
}
const formatDate = (value?: string) =>
  value
    ? new Date(value).toLocaleString(config.value.locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : ''

const ICONS: Partial<Record<PdfAnnotation['type'], PdfIconName>> = {
  attachment: 'attachment',
  other: 'comments',
  redaction: 'redactArea',
}
const getIcon = (type: PdfAnnotation['type']) => ICONS[type] ?? (type as PdfIconName)

/** Text boxes and stamps show their text on the page. */
const hasOwnText = ({ type }: PdfAnnotation) => ['text', 'stamp', 'signature'].includes(type)
const canEdit = (annotation: PdfAnnotation) =>
  !annotation.locked && controller.can('annotation:edit', annotation)

const typeOptions = computed(() =>
  [...new Set(annotations.all.value.map(({ type }) => type))]
    .filter((type) => type !== 'link' && type !== 'redaction')
    .map((type) => ({ value: type, label: labels.value.annotationTypes[type] })),
)
const authorOptions = computed(() =>
  annotations.authors.value.map((name) => ({
    value: name,
    label: name || labels.value.unknownAuthor,
  })),
)
const statusOptions = computed(() =>
  Object.entries(labels.value.status).map(([value, label]) => ({ value, label })),
)
const getUser = (id?: string) => config.value.users.find((user) => user.id === id)

function setFilter(changes: Partial<typeof annotations.filter.value>) {
  annotations.filter.value = { ...annotations.filter.value, ...changes }
  limit.value = 100
}

function saveText(annotation: PdfAnnotation, text: string) {
  annotations.editingId.value = null
  void controller.attempt(() => annotations.update(annotation.id, { text }))
}

const reply = (id: string, text: string, mentions: string[]) =>
  controller.attempt(() => annotations.reply(id, text, mentions))
</script>

<template>
  <div ref="root" v-bind="getStyles('panelFill')">
    <div v-bind="getStyles('panelForm')">
      <Group gap="xs" wrap="nowrap">
        <TextInput
          size="xs"
          style="flex: 1"
          :placeholder="labels.filterText"
          :aria-label="labels.filterText"
          :model-value="annotations.filter.value.text ?? ''"
          @update:model-value="setFilter({ text: $event })"
        />
        <Popover position="bottom-end" shadow="md" width="260" trap-focus>
          <Popover.Target>
            <PdfButton
              has-menu
              icon="filter"
              :label="labels.filter"
              :active="annotations.hasFilter.value"
              :size="30"
            />
          </Popover.Target>
          <Popover.Dropdown v-bind="getStyles('portal')">
            <MultiSelect
              size="xs"
              :label="labels.filterType"
              :data="typeOptions"
              :model-value="annotations.filter.value.types ?? []"
              :combobox-props="{ withinPortal: false }"
              @update:model-value="setFilter({ types: $event as PdfAnnotation['type'][] })"
            />
            <MultiSelect
              size="xs"
              mt="xs"
              :label="labels.filterAuthor"
              :data="authorOptions"
              :model-value="annotations.filter.value.authors ?? []"
              :combobox-props="{ withinPortal: false }"
              @update:model-value="setFilter({ authors: $event })"
            />
            <MultiSelect
              size="xs"
              mt="xs"
              :label="labels.filterStatus"
              :data="statusOptions"
              :model-value="annotations.filter.value.statuses ?? []"
              :combobox-props="{ withinPortal: false }"
              @update:model-value="setFilter({ statuses: $event as PdfReviewStatus[] })"
            />
            <Button
              size="compact-xs"
              variant="subtle"
              mt="sm"
              :disabled="!annotations.hasFilter.value"
              @click="annotations.filter.value = {}"
            >
              {{ labels.clearFilter }}
            </Button>
          </Popover.Dropdown>
        </Popover>
      </Group>
    </div>
    <div v-bind="getStyles('panelBody')" @scroll.passive="handleScroll">
      <Loader v-if="isLoading && items.length === 0" size="sm" />
      <p v-else-if="items.length === 0" v-bind="getStyles('empty')">
        {{ annotations.hasFilter.value ? labels.noFilteredComments : labels.noComments }}
      </p>
      <section v-for="group in groups" :key="group.items[0]!.id">
        <h3 v-bind="getStyles('groupTitle')">{{ getPageLabel(group.pageId) }}</h3>
        <article
          v-for="annotation in group.items"
          :key="annotation.id"
          v-bind="getStyles('card')"
          :data-comment="annotation.id"
          :data-active="annotations.selection.value.has(annotation.id) || undefined"
          :aria-label="describeAnnotation(labels, annotation)"
        >
          <PdfSlot v-if="slots.comment" name="comment" :payload="{ annotation, controller }" />
          <template v-else>
            <UnstyledButton
              v-bind="getStyles('cardHeader')"
              :aria-label="describeAnnotation(labels, annotation)"
              @click="ui.showAnnotation(annotation.id)"
            >
              <span
                v-bind="
                  getStyles('cardIcon', { style: { '--pdf-swatch': annotation.style.color } })
                "
              >
                <PdfActionIcon :icon="getIcon(annotation.type)" :size="16" />
              </span>
              <span v-bind="getStyles('cardMeta')">
                <strong dir="auto">{{ annotation.author || labels.unknownAuthor }}</strong>
                <small>{{ formatDate(annotation.modifiedAt ?? annotation.createdAt) }}</small>
              </span>
              <Badge
                v-if="annotation.status && annotation.status !== 'none'"
                size="xs"
                variant="light"
                :color="STATUS_COLORS[annotation.status]"
              >
                {{ labels.status[annotation.status] }}
              </Badge>
            </UnstyledButton>
            <blockquote v-if="annotation.markedText" v-bind="getStyles('quote')" dir="auto">
              {{ annotation.markedText }}
            </blockquote>
            <PdfCommentInput
              v-if="annotations.editingId.value === annotation.id && !hasOwnText(annotation)"
              :initial="annotation.text"
              :label="labels.comment"
              :submit-label="labels.save"
              autofocus
              cancellable
              clearable
              @submit="(text) => saveText(annotation, text)"
              @cancel="annotations.editingId.value = null"
            />
            <p v-else-if="annotation.text" v-bind="getStyles('commentText')" dir="auto">
              {{ annotation.text }}
            </p>
            <div
              v-for="item in annotation.replies ?? []"
              :key="item.id"
              v-bind="getStyles('reply')"
            >
              <Avatar
                :src="getUser(item.authorId)?.avatar"
                :name="item.author"
                size="sm"
                radius="xl"
              />
              <div>
                <span v-bind="getStyles('cardMeta')">
                  <strong dir="auto">{{ item.author || labels.unknownAuthor }}</strong>
                  <small>{{ formatDate(item.createdAt) }}</small>
                </span>
                <PdfCommentInput
                  v-if="editingReply === item.id"
                  :initial="item.text"
                  :label="labels.reply"
                  :submit-label="labels.save"
                  autofocus
                  cancellable
                  @submit="
                    (text) => {
                      controller.attempt(() =>
                        annotations.updateReply(annotation.id, item.id, text),
                      )
                      editingReply = null
                    }
                  "
                  @cancel="editingReply = null"
                />
                <p v-else v-bind="getStyles('commentText')" dir="auto">{{ item.text }}</p>
                <span
                  v-if="
                    item.authorId &&
                    item.authorId === controller.user.value?.id &&
                    controller.can('comment') &&
                    editingReply !== item.id
                  "
                  v-bind="getStyles('replyActions')"
                >
                  <UnstyledButton @click="editingReply = item.id">{{ labels.edit }}</UnstyledButton>
                  <UnstyledButton
                    @click="
                      controller.attempt(() =>
                        annotations.updateReply(annotation.id, item.id, null),
                      )
                    "
                  >
                    {{ labels.delete }}
                  </UnstyledButton>
                </span>
              </div>
            </div>
            <PdfCommentInput
              v-if="
                controller.can('comment') &&
                annotations.selection.value.has(annotation.id) &&
                annotations.editingId.value !== annotation.id
              "
              :label="labels.reply"
              :placeholder="config.users.length > 0 ? labels.replyPlaceholder : labels.reply"
              :submit-label="labels.reply"
              @submit="(text, mentions) => reply(annotation.id, text, mentions)"
            />
            <div
              v-if="annotations.selection.value.has(annotation.id)"
              v-bind="getStyles('cardActions')"
            >
              <Button
                v-if="canEdit(annotation) && !hasOwnText(annotation)"
                size="compact-xs"
                variant="subtle"
                @click="annotations.editingId.value = annotation.id"
              >
                {{ annotation.text ? labels.edit : labels.addComment }}
              </Button>
              <Menu
                v-if="controller.can('comment')"
                position="bottom"
                shadow="md"
                :with-initial-focus-placeholder="false"
              >
                <Menu.Target>
                  <Button size="compact-xs" variant="subtle">{{ labels.setStatus }}</Button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    v-for="(label, status) in labels.status"
                    :key="status"
                    @click="controller.attempt(() => annotations.setStatus(annotation.id, status))"
                  >
                    {{ label }}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
              <PdfButton
                v-if="!annotation.locked && controller.can('annotation:delete', annotation)"
                icon="trash"
                :label="labels.delete"
                :size="26"
                color="red"
                @click="controller.attempt(() => annotations.remove(annotation.id))"
              />
            </div>
          </template>
        </article>
      </section>
    </div>
  </div>
</template>
