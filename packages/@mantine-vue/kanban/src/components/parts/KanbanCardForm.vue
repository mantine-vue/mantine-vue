<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import {
  ActionIcon,
  Alert,
  Button,
  Checkbox,
  FileButton,
  Select,
  Textarea,
  TextInput,
} from '@mantine-vue/core'
import { diffEntity } from '../../core/patch'
import { createKanbanId, getFieldValue, isEmptyValue, setFieldValue } from '../../core/utils'
import { getFieldLabel, getRejectionMessage } from '../../labels'
import {
  useKanbanContext,
  type KanbanEditorField,
  type KanbanEditorFieldName,
} from '../../Kanban.context'
import type { KanbanCard, KanbanDependencyType, KanbanRejection } from '../../types'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanActivityFeed from './KanbanActivityFeed.vue'
import KanbanFormField from './KanbanFormField.vue'
import { KanbanSlot } from './KanbanSlot'

defineOptions({ name: 'KanbanCardForm' })

const props = defineProps<{
  /** Card to edit. A new one is created without it. */
  cardId?: string

  /** Values of a new card. */
  initial?: Partial<KanbanCard<any>> & { columnId: string }
}>()

const emit = defineEmits<{
  done: []

  dirty: [value: boolean]
}>()

const { controller, labels, config, getStyles, slots } = useKanbanContext()

const isNew = computed(() => props.cardId === undefined)
const card = computed(() =>
  props.cardId === undefined ? undefined : controller.getCard(props.cardId),
)

/** Card as it was when the form opened. Only what differs from it is saved. */
const original = shallowRef<KanbanCard<any>>({ id: '', title: '', columnId: '' })
const draft = shallowRef<KanbanCard<any>>(original.value)
const errors = ref<Record<string, string>>({})
const rejection = shallowRef<KanbanRejection | null>(null)
const saving = ref(false)

watch(
  [() => props.cardId, () => props.initial] as const,
  () => {
    original.value = card.value ?? {
      id: '',
      title: '',
      ...props.initial,
      columnId: props.initial?.columnId ?? '',
    }
    draft.value = original.value
    errors.value = {}
    rejection.value = null
  },
  { immediate: true },
)

const changes = computed(() => {
  const fields: Partial<KanbanCard> = {}

  // Only send edited data keys. Other keys may be protected or updated remotely.
  for (const { field, to } of diffEntity(original.value, draft.value)) {
    if (field.startsWith('data.')) {
      fields.data = { ...fields.data, [field.slice(5)]: to ?? null }
    } else {
      Object.assign(fields, { [field]: to ?? null })
    }
  }

  return fields
})
const isDirty = computed(() => Object.keys(changes.value).length > 0)

watch(isDirty, (value) => emit('dirty', value), { immediate: true })

const BUILT_IN_SECTIONS = ['checklist', 'attachments', 'dependencies', 'comments', 'activity']

function getBuiltInField(name: KanbanEditorFieldName): KanbanEditorField | null {
  switch (name) {
    case 'title':
      return { name, required: true, placeholder: labels.value.cardTitlePlaceholder }
    case 'description':
      return { name, type: 'textarea' }
    case 'columnId':
      return {
        name,
        type: 'select',
        half: true,
        required: true,
        options: controller.columnLayout.value.leaves.map((column) => ({
          value: column.id,
          label: column.title,
          disabled:
            !isNew.value &&
            controller.checkMove([props.cardId!], { columnId: column.id })?.code ===
              'transition-not-allowed',
        })),
      }
    case 'swimlaneId': {
      const parents = new Set(controller.swimlanes.value.map((swimlane) => swimlane.parentId))
      const options = controller.swimlanes.value
        .filter((swimlane) => !parents.has(swimlane.id))
        .map((swimlane) => ({ value: swimlane.id, label: swimlane.title }))

      return options.length > 0 ? { name, type: 'select', half: true, options } : null
    }
    case 'type':
      return {
        name,
        half: true,
        options: [...new Set(controller.cards.value.flatMap((item) => item.type ?? []))],
      }
    case 'priority':
      return controller.priorities.value.length > 0
        ? {
            name,
            type: 'select',
            half: true,
            options: controller.priorities.value.map((item) => ({
              value: item.id,
              label: item.label,
            })),
          }
        : null
    case 'assigneeIds':
      return controller.users.value.length > 0
        ? {
            name,
            type: 'multiselect',
            options: controller.users.value.map((user) => ({ value: user.id, label: user.name })),
          }
        : null
    case 'labelIds':
      return controller.labelOptions.value.length > 0
        ? {
            name,
            type: 'multiselect',
            options: controller.labelOptions.value.map((label) => ({
              value: label.id,
              label: label.name,
            })),
          }
        : null
    case 'startDate':
    case 'dueDate':
      return { name, type: 'date', half: true }
    case 'progress':
      return { name, type: 'slider', half: true }
    case 'color':
      return { name, type: 'color', half: true }
    case 'cover':
      return { name }
    case 'parentId':
      return { name, type: 'select', options: otherCards.value }
    default:
      return null
  }
}

const otherCards = computed(() =>
  controller.cards.value
    .filter((item) => item.id !== props.cardId)
    .map((item) => ({ value: item.id, label: item.title || labels.value.untitledCard })),
)

const items = computed(() =>
  config.value.editorFields.flatMap(
    (item): { key: string; section?: string; field?: KanbanEditorField; label: string }[] => {
      if (typeof item === 'string' && BUILT_IN_SECTIONS.includes(item)) {
        // These belong to a card that exists already.
        return isNew.value && item !== 'checklist'
          ? []
          : [
              {
                key: item,
                section: item,
                label:
                  item === 'activity' ? labels.value.activity : getFieldLabel(labels.value, item),
              },
            ]
      }

      const field = typeof item === 'string' ? getBuiltInField(item as KanbanEditorFieldName) : item

      return field && (field.visible?.(draft.value) ?? true)
        ? [
            {
              key: field.name,
              field,
              label: field.label ?? getFieldLabel(labels.value, field.name),
            },
          ]
        : []
    },
  ),
)

const column = computed(() => controller.getColumn(original.value.columnId))

function isEditable(field: string) {
  if (isNew.value) {
    return true
  }

  if (!card.value || card.value.locked || controller.readOnly.value) {
    return false
  }

  const context = { card: card.value, column: column.value }

  if (field === 'columnId' || field === 'swimlaneId') {
    return controller.can('card:move', context)
  }

  return controller.can(field === 'assigneeIds' ? 'card:assign' : 'card:update', {
    ...context,
    field,
  })
}

const canSave = computed(() =>
  isNew.value
    ? controller.can('card:create', { column: controller.getColumn(draft.value.columnId) })
    : items.value.some((item) => item.field && isEditable(item.field.name)) ||
      isEditable('checklist'),
)

function setValue(field: string, value: unknown) {
  draft.value = setFieldValue(draft.value, field, value)

  const others = { ...errors.value }

  delete others[field]
  errors.value = others
}

function validate() {
  const next: Record<string, string> = {}

  items.value.forEach(({ field, label }) => {
    if (!field) {
      return
    }

    const value = getFieldValue(draft.value, field.name)
    const message =
      field.required && isEmptyValue(typeof value === 'string' ? value.trim() : value)
        ? labels.value.requiredFields(label)
        : field.validate?.(value, draft.value)

    if (message) {
      next[field.name] = message
    }
  })

  errors.value = next

  return Object.keys(next).length === 0
}

const form = ref<HTMLFormElement | null>(null)

async function save() {
  rejection.value = null

  if (!validate()) {
    const [first] = Object.keys(errors.value)
    const input = [...(form.value?.querySelectorAll<HTMLElement>('[data-field]') ?? [])].find(
      (element) => element.dataset.field === first,
    )
    const target = input?.matches('input, textarea')
      ? input
      : input?.querySelector('input, textarea')

    ;(target as HTMLElement | null | undefined)?.focus()
    return
  }

  if (!isNew.value && !isDirty.value) {
    emit('done')
    return
  }

  saving.value = true

  const values: Partial<KanbanCard> & { columnId: string } = { ...draft.value }

  // The id of a draft is only a placeholder.
  delete values.id

  const result = await (isNew.value
    ? controller.addCard(
        values,
        // Groups were turned into values of the form, which may have been changed since.
        controller.groupBy.value.length > 0
          ? { columnId: values.columnId }
          : { columnId: values.columnId, swimlaneId: values.swimlaneId },
      )
    : controller.updateCard(props.cardId!, changes.value))

  saving.value = false

  if (result.ok) {
    emit('dirty', false)
    emit('done')
    return
  }

  rejection.value = result.rejection
  errors.value = Object.fromEntries(
    (result.rejection?.fields ?? []).map((field) => [
      field,
      labels.value.requiredFields(getFieldLabel(labels.value, field)),
    ]),
  )
}

const newItem = ref('')
const checklist = computed(() => draft.value.checklist ?? [])

function addItem() {
  const text = newItem.value.trim()

  if (text) {
    setValue('checklist', [...checklist.value, { id: createKanbanId(), text, done: false }])
    newItem.value = ''
  }
}

const toggleItem = (id: string, done: boolean) => {
  setValue(
    'checklist',
    checklist.value.map((item) => (item.id === id ? { ...item, done } : item)),
  )
}

const removeItem = (id: string) => {
  setValue(
    'checklist',
    checklist.value.filter((item) => item.id !== id),
  )
}

const attachments = computed(() => card.value?.attachments ?? [])
const uploading = ref(false)
const canAttach = computed(
  () =>
    !!card.value &&
    !card.value.locked &&
    controller.can('card:attach', { card: card.value, column: column.value }),
)

async function attach(files: File[] | File | null) {
  const list = files === null ? [] : Array.isArray(files) ? files : [files]

  if (list.length > 0 && props.cardId) {
    uploading.value = true
    await controller.addAttachments(props.cardId, list)
    uploading.value = false
  }
}

const removeAttachment = (id: string) =>
  controller.updateCard(props.cardId!, {
    attachments: attachments.value.filter((item) => item.id !== id),
  })

/** Attachments come from other people. A link may only lead to a page or a file. */
function getSafeUrl(url: string | undefined) {
  return url && /^(https?:|blob:|\/(?!\/)|\.\.?\/)/i.test(url) ? url : undefined
}

function formatSize(size: number | undefined) {
  if (size === undefined) {
    return ''
  }

  const units = ['B', 'KB', 'MB', 'GB']
  const exponent = size > 0 ? Math.min(Math.floor(Math.log(size) / Math.log(1024)), 3) : 0

  return `${(size / 1024 ** exponent).toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`
}

const dependencyType = ref<KanbanDependencyType>('blocked-by')
const dependencies = computed(() => draft.value.dependencies ?? [])
const dependents = computed(() => (props.cardId ? controller.getDependents(props.cardId) : []))
const dependencyTypes = computed(() =>
  (['blocked-by', 'relates-to', 'duplicates'] as const).map((value) => ({
    value,
    label: labels.value.dependencyTypes[value],
  })),
)

const setDependencyType = (value: string | null) => {
  dependencyType.value = (value ?? 'blocked-by') as KanbanDependencyType
}

function addDependency(cardId: string | null) {
  const type = dependencyType.value

  if (cardId && !dependencies.value.some((item) => item.cardId === cardId && item.type === type)) {
    setValue('dependencies', [...dependencies.value, { cardId, type }])
  }
}

const removeDependency = (index: number) => {
  setValue(
    'dependencies',
    dependencies.value.filter((_, position) => position !== index),
  )
}

const getTitle = (id: string) => controller.getCard(id)?.title || labels.value.untitledCard

const newComment = ref('')
const sending = ref(false)
const comments = computed(() => card.value?.comments ?? [])
const canComment = computed(
  () =>
    !!card.value &&
    !card.value.locked &&
    controller.can('card:comment', { card: card.value, column: column.value }),
)

async function sendComment() {
  const body = newComment.value.trim()

  if (!body || !props.cardId) {
    return
  }

  sending.value = true

  const { ok } = await controller.addComment(props.cardId, body)

  sending.value = false

  if (ok) {
    newComment.value = ''
  }
}

const isOwnComment = (authorId: string | null) =>
  !!authorId && authorId === controller.currentUser.value?.id

const slotPayload = computed(() => ({
  card: draft.value,
  setValue,
  save,
  isNew: isNew.value,
  controller,
}))
</script>

<template>
  <form ref="form" v-bind="getStyles('editor')" novalidate @submit.prevent="save">
    <Alert v-if="rejection" color="red" role="alert" variant="light">
      {{ getRejectionMessage(labels, rejection) }}
    </Alert>

    <KanbanSlot v-if="slots.editor" name="editor" :payload="slotPayload" />

    <div v-else v-bind="getStyles('editorFields')">
      <template v-for="item in items" :key="item.key">
        <div
          v-if="item.field"
          v-bind="getStyles('editorField')"
          :data-half="item.field.half || undefined"
        >
          <KanbanFormField
            :field="item.field"
            :label="item.label"
            :model-value="getFieldValue(draft, item.field.name)"
            :error="errors[item.field.name]"
            :disabled="!isEditable(item.field.name)"
            @update:model-value="setValue(item.field.name, $event)"
          />
        </div>

        <fieldset v-else v-bind="getStyles('editorSection')" :data-section="item.section">
          <legend v-bind="getStyles('editorSectionTitle')">{{ item.label }}</legend>

          <template v-if="item.section === 'checklist'">
            <div v-for="entry in checklist" :key="entry.id" v-bind="getStyles('editorRow')">
              <Checkbox
                size="xs"
                :checked="entry.done"
                :label="entry.text"
                :disabled="!isEditable('checklist')"
                style="flex: 1"
                @update:checked="toggleItem(entry.id, $event)"
              />
              <ActionIcon
                v-if="isEditable('checklist')"
                variant="subtle"
                color="gray"
                size="sm"
                :aria-label="labels.removeItem(entry.text)"
                @click="removeItem(entry.id)"
              >
                <KanbanActionIcon icon="x" :size="14" />
              </ActionIcon>
            </div>
            <div v-if="isEditable('checklist')" v-bind="getStyles('editorRow')">
              <TextInput
                v-model="newItem"
                size="xs"
                style="flex: 1"
                :aria-label="labels.addChecklistItem"
                :placeholder="labels.addChecklistItem"
                @keydown.enter.prevent="addItem"
              />
              <Button
                variant="default"
                size="compact-sm"
                :disabled="newItem.trim() === ''"
                @click="addItem"
              >
                {{ labels.addChecklistItem }}
              </Button>
            </div>
          </template>

          <template v-else-if="item.section === 'attachments'">
            <div v-for="file in attachments" :key="file.id" v-bind="getStyles('editorRow')">
              <KanbanActionIcon icon="file" />
              <a
                v-if="getSafeUrl(file.url)"
                :href="getSafeUrl(file.url)"
                target="_blank"
                rel="noopener noreferrer"
                style="flex: 1; overflow-wrap: anywhere"
              >
                {{ file.name }}
              </a>
              <span v-else style="flex: 1; overflow-wrap: anywhere">{{ file.name }}</span>
              <small>{{ formatSize(file.size) }}</small>
              <ActionIcon
                v-if="canAttach"
                variant="subtle"
                color="gray"
                size="sm"
                :aria-label="labels.removeItem(file.name)"
                @click="removeAttachment(file.id)"
              >
                <KanbanActionIcon icon="x" :size="14" />
              </ActionIcon>
            </div>
            <FileButton v-if="canAttach" multiple @update:model-value="attach">
              <template #default="{ onClick }">
                <Button variant="default" size="compact-sm" :loading="uploading" @click="onClick">
                  <template #leftSection><KanbanActionIcon icon="paperclip" :size="14" /></template>
                  {{ labels.attachFiles }}
                </Button>
              </template>
            </FileButton>
          </template>

          <template v-else-if="item.section === 'dependencies'">
            <div
              v-for="(dependency, index) in dependencies"
              :key="`${dependency.type}:${dependency.cardId}`"
              v-bind="getStyles('editorRow')"
            >
              <KanbanActionIcon :icon="dependency.type === 'blocked-by' ? 'blocked' : 'link'" />
              <span style="flex: 1">
                {{ labels.dependencyTypes[dependency.type] }}
                <strong>{{ getTitle(dependency.cardId) }}</strong>
              </span>
              <ActionIcon
                v-if="isEditable('dependencies')"
                variant="subtle"
                color="gray"
                size="sm"
                :aria-label="labels.removeItem(getTitle(dependency.cardId))"
                @click="removeDependency(index)"
              >
                <KanbanActionIcon icon="x" :size="14" />
              </ActionIcon>
            </div>
            <div v-for="other in dependents" :key="other.id" v-bind="getStyles('editorRow')">
              <KanbanActionIcon icon="arrowRight" />
              <span style="flex: 1">
                {{ labels.blocks }} <strong>{{ other.title }}</strong>
              </span>
            </div>
            <div v-if="isEditable('dependencies')" v-bind="getStyles('editorRow')">
              <Select
                size="xs"
                :data="dependencyTypes"
                :model-value="dependencyType"
                :allow-deselect="false"
                :aria-label="labels.fields.type"
                style="flex: 0 0 130px"
                @update:model-value="setDependencyType"
              />
              <Select
                size="xs"
                :data="otherCards"
                :model-value="null"
                :limit="50"
                searchable
                :aria-label="labels.addDependency"
                :placeholder="labels.addDependency"
                style="flex: 1"
                @update:model-value="addDependency"
              />
            </div>
          </template>

          <template v-else-if="item.section === 'comments'">
            <div v-for="comment in comments" :key="comment.id" v-bind="getStyles('comment')">
              <div v-bind="getStyles('commentHeader')">
                <strong>{{
                  controller.getUser(comment.authorId)?.name ??
                  (isOwnComment(comment.authorId)
                    ? controller.currentUser.value?.name
                    : undefined) ??
                  labels.unknownUser
                }}</strong>
                <time :datetime="comment.createdAt">
                  {{ config.formatDateTime(comment.createdAt) }}
                </time>
                <ActionIcon
                  v-if="canComment && isOwnComment(comment.authorId)"
                  variant="subtle"
                  color="gray"
                  size="xs"
                  :aria-label="labels.removeItem(comment.body.slice(0, 40))"
                  @click="controller.deleteComment(props.cardId!, comment.id)"
                >
                  <KanbanActionIcon icon="x" :size="12" />
                </ActionIcon>
              </div>
              <div v-bind="getStyles('commentBody')">{{ comment.body }}</div>
            </div>
            <template v-if="canComment">
              <Textarea
                v-model="newComment"
                size="sm"
                autosize
                :min-rows="2"
                :aria-label="labels.commentPlaceholder"
                :placeholder="labels.commentPlaceholder"
              />
              <Button
                variant="default"
                size="compact-sm"
                :loading="sending"
                :disabled="newComment.trim() === ''"
                style="align-self: flex-start"
                @click="sendComment"
              >
                {{ labels.addComment }}
              </Button>
            </template>
          </template>

          <KanbanActivityFeed v-else :card-id="props.cardId" />
        </fieldset>
      </template>

      <KanbanSlot v-if="slots.editorExtra" name="editorExtra" :payload="slotPayload" />
    </div>

    <div v-bind="getStyles('editorFooter')">
      <Button variant="default" size="sm" @click="emit('done')">
        {{ canSave ? labels.cancel : labels.close }}
      </Button>
      <Button v-if="canSave" type="submit" size="sm" :loading="saving">
        {{ isNew ? labels.create : labels.save }}
      </Button>
    </div>
  </form>
</template>
