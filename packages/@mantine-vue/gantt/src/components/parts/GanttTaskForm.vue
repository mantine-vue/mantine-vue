<script setup lang="ts">
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import {
  ActionIcon,
  Alert,
  Button,
  Checkbox,
  ColorSwatch,
  NativeSelect,
  NumberInput,
  Select,
  Tabs,
  Textarea,
} from '@mantine-vue/core'
import {
  getInputError,
  getInputOperation,
  resolveColumn,
  type GanttInputValue,
  type ResolvedGanttColumn,
} from '../../columns'
import type { GanttEditorState } from '../../composables/use-gantt-ui'
import { useGanttContext, type GanttEditorTab } from '../../Gantt.context'
import { getRejectionMessage } from '../../labels'
import type {
  GanttAssignment,
  GanttDependency,
  GanttDependencyType,
  GanttEffortMode,
  GanttOperation,
  GanttRecurrence,
  GanttRejection,
  GanttTask,
  GanttTimeUnit,
} from '../../types'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttDateInput from './GanttDateInput.vue'
import GanttFormField from './GanttFormField.vue'
import { GanttSlot } from './GanttSlot'

defineOptions({ name: 'GanttTaskForm' })

const props = defineProps<{ state: GanttEditorState }>()
const emit = defineEmits<{ dirty: [isDirty: boolean]; close: []; saved: [id: string] }>()

const { controller, config, labels, getStyles, getColor, slots } = useGanttContext()

const isNew = props.state.mode === 'create'
const creation =
  props.state.mode === 'create' ? controller.getNewTask(props.state.task, props.state.place) : null
const taskId = props.state.mode === 'edit' ? props.state.taskId : creation!.tasks[0].id
const draft = controller.createDraft(creation ? [creation] : [])
const initialCount = draft.operations.value.length

const task = computed(() => draft.state.value.tree.byId.get(taskId))
const scheduled = computed(() => draft.state.value.schedule.tasks.get(taskId))
const context = computed(() => draft.context.value)

/** Text that was not applied yet, since its field still has the focus. */
const isTyping = ref(false)
const isDirty = computed(() => draft.operations.value.length > initialCount || isTyping.value)

watch(isDirty, (value) => emit('dirty', value))

const tab = ref<string | null>(config.value.editorTabs[0] ?? 'general')
const errors = reactive<Record<string, string | undefined>>({})
const rejection = shallowRef<GanttRejection | null>(null)
const isSaving = ref(false)
const form = ref<HTMLFormElement | null>(null)

const canUpdate = computed(() => isNew || controller.can('task:update', taskId))
const canSchedule = computed(() => isNew || controller.can('task:schedule', taskId))
const canLink = computed(() => controller.can('dependency:edit', isNew ? undefined : taskId))
const canAssign = computed(() => controller.can('assignment:edit', isNew ? undefined : taskId))
const canSave = computed(
  () => canUpdate.value || canSchedule.value || canLink.value || canAssign.value,
)

function apply(operation: GanttOperation<any>) {
  rejection.value = draft.apply(operation)

  return !rejection.value
}

const update = (changes: Partial<GanttTask<any>>) =>
  apply({ type: 'task:update', updates: [{ id: taskId, changes }] })

/* Fields that come from columns */

const SCHEDULE_FIELDS = new Set([
  'start',
  'end',
  'duration',
  'scheduling',
  'constraint',
  'constraintDate',
  'calendar',
  'type',
])

const FIELDS: Partial<Record<GanttEditorTab, string[]>> = {
  general: ['name', 'start', 'end', 'duration', 'progress', 'type', 'project'],
  resources: ['effort'],
  advanced: [
    'scheduling',
    'priority',
    'constraint',
    'constraintDate',
    'deadline',
    'calendar',
    'actualStart',
    'actualEnd',
    'fixedCost',
    'actualCost',
    'budget',
  ],
}

/** Columns of the chart take precedence, since they may have been customized. */
const getColumn = (id: string) => controller.getColumn(id) ?? resolveColumn(id)

const isFieldVisible = (id: string) => {
  const { data } = draft.state.value

  switch (id) {
    case 'project':
      return data.projects.length > 0
    case 'calendar':
      return data.calendars.length > 0
    case 'constraintDate':
      return !!task.value?.constraint && !['asap', 'alap'].includes(task.value.constraint.type)
    case 'end':
    case 'duration':
      return !scheduled.value?.isMilestone
    default:
      return true
  }
}

const isFieldEnabled = (column: ResolvedGanttColumn) => {
  const { editable } = column

  return (
    (SCHEDULE_FIELDS.has(column.id) ? canSchedule.value : canUpdate.value) &&
    (typeof editable === 'function'
      ? editable(task.value!, context.value)
      : (editable ?? (!!column.field || !!column.update)))
  )
}

const fields = computed(() => {
  const result: Partial<Record<GanttEditorTab, { column: ResolvedGanttColumn; wide: boolean }[]>> =
    {}

  config.value.editorTabs.forEach((name) => {
    const custom = config.value.editorFields.filter(
      ({ tab: place = 'general', visible }) =>
        place === name && (!visible || (!!task.value && visible(task.value))),
    )

    result[name] = [
      ...(FIELDS[name] ?? [])
        .filter((id) => isFieldVisible(id) && !custom.some(({ column }) => column === id))
        .map((id) => ({ column: getColumn(id), wide: id === 'name' })),
      ...custom.map(({ column, wide }) => ({ column: getColumn(column), wide: !!wide })),
    ]
  })

  return result
})

function changeField(column: ResolvedGanttColumn, value: GanttInputValue) {
  errors[column.id] = undefined

  if (column.id === 'name' && String(value ?? '').trim() === '') {
    errors.name = labels.value.required
    return
  }

  const message = column.validate?.(value, task.value!)

  if (message) {
    errors[column.id] = message
    return
  }

  const operation = getInputOperation(column, value, task.value!, context.value)

  if (operation === undefined) {
    errors[column.id] = getInputError(column, value, task.value!, labels.value)
  } else if (operation) {
    apply(operation)
  }
}

/* Colors */

const COLORS = [
  null,
  'red',
  'pink',
  'grape',
  'violet',
  'indigo',
  'blue',
  'cyan',
  'teal',
  'green',
  'lime',
  'yellow',
  'orange',
]

/* Dependencies */

const UNITS = ['minute', 'hour', 'day', 'week', 'month'] as const
const LINK_TYPES = ['FS', 'SS', 'FF', 'SF'] as const

const unitOptions = computed(() =>
  UNITS.map((value) => ({ value, label: labels.value.units[value] })),
)
const linkOptions = computed(() =>
  LINK_TYPES.map((value) => ({ value, label: labels.value.dependencyTypes[value] })),
)

const getTaskLabel = (id: string) => {
  const { tree } = draft.state.value

  return `${tree.wbs.get(id) ?? ''} ${tree.byId.get(id)?.name ?? ''}`.trim()
}

const linkLists = computed(() => [
  {
    side: 'from' as const,
    title: labels.value.columns.predecessors,
    add: labels.value.addPredecessor,
    remove: labels.value.removePredecessor,
    items: context.value.getPredecessors(taskId),
  },
  {
    side: 'to' as const,
    title: labels.value.columns.successors,
    add: labels.value.addSuccessor,
    remove: labels.value.removeSuccessor,
    items: context.value.getSuccessors(taskId),
  },
])

/** Tasks to link with. Only created once the tab is open, since a plan can have many. */
const otherTasks = computed(() =>
  tab.value === 'dependencies'
    ? draft.state.value.tree.ordered
        .filter(({ id }) => id !== taskId)
        .map(({ id }) => ({ value: id, label: getTaskLabel(id) }))
    : [],
)

function addLink(side: 'from' | 'to', id: string | null) {
  if (id) {
    apply({
      type: 'dependency:create',
      dependencies: [
        {
          id: controller.generateId(),
          from: side === 'from' ? id : taskId,
          to: side === 'from' ? taskId : id,
          type: 'FS',
        },
      ],
    })
  }
}

const updateLink = (id: string, changes: Partial<GanttDependency>) =>
  apply({ type: 'dependency:update', updates: [{ id, changes }] })

/* Resources */

const assignments = computed(() => context.value.getAssignments(taskId))
const freeResources = computed(() =>
  draft.state.value.data.resources
    .filter(({ id }) => !assignments.value.some(({ resourceId }) => resourceId === id))
    .map(({ id, name, group }) => ({ value: id, label: group ? `${name} (${group})` : name })),
)

const setAssignments = (items: GanttAssignment[]) =>
  apply({ type: 'assignment:set', taskId, assignments: items })

function addResource(resourceId: string | null) {
  if (resourceId) {
    setAssignments([...assignments.value, { id: controller.generateId(), taskId, resourceId }])
  }
}

const updateAssignment = (id: string, changes: Partial<GanttAssignment>) =>
  setAssignments(assignments.value.map((item) => (item.id === id ? { ...item, ...changes } : item)))

/** Amount of an assignment, which means something else for every type of resource. */
const getAmount = (assignment: GanttAssignment) => {
  const resource = context.value.getResource(assignment.resourceId)

  switch (resource?.type) {
    case 'material':
      return {
        field: 'quantity' as const,
        value: assignment.quantity ?? 1,
        label: resource.unit
          ? `${labels.value.quantity} (${resource.unit})`
          : labels.value.quantity,
      }
    case 'cost':
      return { field: 'cost' as const, value: assignment.cost ?? 0, label: labels.value.amount }
    default:
      return {
        field: 'units' as const,
        value: assignment.units ?? 100,
        label: labels.value.units100,
      }
  }
}

const effortModes = computed(() =>
  (['fixed-duration', 'fixed-units', 'fixed-effort'] as GanttEffortMode[]).map((value) => ({
    value,
    label: labels.value.effortModes[value],
  })),
)

/* Recurrence */

const frequencies = computed(() => [
  { value: '', label: labels.value.noRecurrence },
  ...(['daily', 'weekly', 'monthly', 'yearly'] as const).map((value) => ({
    value,
    label: labels.value.frequencies[value],
  })),
])

const setFrequency = (value: string) =>
  update({
    recurrence: value
      ? {
          count: 10,
          ...task.value?.recurrence,
          frequency: value as GanttRecurrence['frequency'],
        }
      : null,
  })

const updateRecurrence = (changes: Partial<GanttRecurrence>) =>
  update({ recurrence: { ...task.value!.recurrence!, ...changes } })

const note = ref(task.value?.note ?? '')

/** Values are applied when a field is left. The one with the focus has to come first. */
function commitActive() {
  const element = document.activeElement

  if (element instanceof HTMLElement && form.value?.contains(element)) {
    element.blur()
    element.focus({ preventScroll: true })
  }

  if (note.value !== (task.value?.note ?? '')) {
    update({ note: note.value || null })
  }
}

async function save() {
  commitActive()

  const invalid = Object.keys(errors).find((name) => errors[name])

  if (invalid || rejection.value) {
    const place = config.value.editorTabs.find((name) =>
      fields.value[name]?.some(({ column }) => column.id === invalid),
    )

    tab.value = place ?? tab.value
    return
  }

  isSaving.value = true

  const result = await draft.save()

  isSaving.value = false

  if (!result || result.ok) {
    emit('saved', taskId)
  } else {
    rejection.value = result.rejection
  }
}

const payload = computed(() => ({
  task: task.value!,
  scheduled: scheduled.value!,
  draft,
  update,
  controller,
}))
</script>

<template>
  <form
    v-if="task && scheduled"
    ref="form"
    v-bind="getStyles('editor')"
    novalidate
    @submit.prevent="save"
    @input="isTyping = true"
    @focusout="isTyping = false"
  >
    <Alert v-if="rejection" color="red" variant="light" role="alert">
      {{ getRejectionMessage(labels, rejection) }}
    </Alert>

    <GanttSlot v-if="slots.editor" name="editor" :payload="payload" />

    <Tabs v-else v-model="tab" :keep-mounted="false">
      <Tabs.List>
        <Tabs.Tab v-for="name in config.editorTabs" :key="name" :value="name">
          {{ labels.tabs[name] }}
        </Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel v-for="name in config.editorTabs" :key="name" :value="name">
        <div v-bind="getStyles('editorFields')">
          <div
            v-for="{ column, wide } in fields[name]"
            :key="column.id"
            v-bind="getStyles('editorField')"
            :data-half="!wide || undefined"
          >
            <GanttFormField
              :column="column"
              :task="task"
              :context="context"
              :error="errors[column.id]"
              :disabled="!isFieldEnabled(column)"
              :required="column.id === 'name'"
              @change="changeField(column, $event)"
            />
          </div>

          <fieldset v-if="name === 'general'" v-bind="getStyles('editorSection')">
            <legend v-bind="getStyles('editorSectionTitle')">{{ labels.color }}</legend>
            <div v-bind="getStyles('editorRow')" data-wrap>
              <ColorSwatch
                v-for="color in COLORS"
                :key="color ?? 'default'"
                component="button"
                type="button"
                :color="getColor(color ?? 'gray') ?? 'gray'"
                :size="24"
                :aria-label="color ?? labels.defaultColor"
                :aria-pressed="(task.color ?? null) === color"
                :disabled="!canUpdate"
                :with-shadow="false"
                @click="update({ color })"
              >
                <GanttActionIcon v-if="(task.color ?? null) === color" icon="check" :size="12" />
              </ColorSwatch>
            </div>
          </fieldset>

          <template v-if="name === 'dependencies'">
            <fieldset
              v-for="list in linkLists"
              :key="list.side"
              v-bind="getStyles('editorSection')"
            >
              <legend v-bind="getStyles('editorSectionTitle')">{{ list.title }}</legend>
              <div
                v-for="link in list.items"
                :key="link.id"
                v-bind="getStyles('editorRow')"
                data-wrap
              >
                <span v-bind="getStyles('editorRowText')">{{ getTaskLabel(link[list.side]) }}</span>
                <NativeSelect
                  size="xs"
                  :aria-label="`${labels.columns.type}: ${getTaskLabel(link[list.side])}`"
                  :data="linkOptions"
                  :model-value="link.type ?? 'FS'"
                  :disabled="!canLink"
                  @update:model-value="updateLink(link.id, { type: $event as GanttDependencyType })"
                />
                <NumberInput
                  size="xs"
                  :w="76"
                  hide-controls
                  :aria-label="`${labels.lag}: ${getTaskLabel(link[list.side])}`"
                  :model-value="link.lag ?? 0"
                  :disabled="!canLink"
                  @update:model-value="updateLink(link.id, { lag: Number($event) || 0 })"
                />
                <NativeSelect
                  size="xs"
                  :aria-label="`${labels.unit}: ${getTaskLabel(link[list.side])}`"
                  :data="unitOptions"
                  :model-value="link.lagUnit ?? 'day'"
                  :disabled="!canLink"
                  @update:model-value="updateLink(link.id, { lagUnit: $event as GanttTimeUnit })"
                />
                <Checkbox
                  size="xs"
                  :label="labels.elapsed"
                  :checked="!!link.lagElapsed"
                  :disabled="!canLink"
                  @update:checked="updateLink(link.id, { lagElapsed: $event })"
                />
                <ActionIcon
                  v-if="canLink"
                  variant="subtle"
                  color="gray"
                  size="sm"
                  :aria-label="`${list.remove}: ${getTaskLabel(link[list.side])}`"
                  @click="apply({ type: 'dependency:delete', ids: [link.id] })"
                >
                  <GanttActionIcon icon="x" :size="14" />
                </ActionIcon>
              </div>
              <Select
                v-if="canLink"
                size="xs"
                searchable
                :limit="50"
                :data="otherTasks"
                :model-value="null"
                :aria-label="list.add"
                :placeholder="list.add"
                @update:model-value="addLink(list.side, $event)"
              />
            </fieldset>
          </template>

          <template v-if="name === 'resources'">
            <div v-bind="getStyles('editorField')" data-half>
              <NativeSelect
                :label="labels.effortMode"
                :data="effortModes"
                :model-value="task.effortMode ?? 'fixed-duration'"
                :disabled="!canUpdate || scheduled.isSummary"
                @update:model-value="update({ effortMode: $event as GanttEffortMode })"
              />
            </div>
            <fieldset v-bind="getStyles('editorSection')">
              <legend v-bind="getStyles('editorSectionTitle')">
                {{ labels.columns.resources }}
              </legend>
              <div
                v-for="assignment in assignments"
                :key="assignment.id"
                v-bind="getStyles('editorRow')"
              >
                <span v-bind="getStyles('editorRowText')">
                  {{ context.getResource(assignment.resourceId)?.name ?? assignment.resourceId }}
                </span>
                <NumberInput
                  size="xs"
                  :w="140"
                  :min="0"
                  :aria-label="`${getAmount(assignment).label}: ${context.getResource(assignment.resourceId)?.name}`"
                  :model-value="getAmount(assignment).value"
                  :suffix="getAmount(assignment).field === 'units' ? ' %' : undefined"
                  :step="getAmount(assignment).field === 'units' ? 10 : 1"
                  :disabled="!canAssign"
                  @update:model-value="
                    updateAssignment(assignment.id, {
                      [getAmount(assignment).field]: Number($event) || 0,
                    })
                  "
                />
                <ActionIcon
                  v-if="canAssign"
                  variant="subtle"
                  color="gray"
                  size="sm"
                  :aria-label="`${labels.removeResource}: ${context.getResource(assignment.resourceId)?.name}`"
                  @click="setAssignments(assignments.filter(({ id }) => id !== assignment.id))"
                >
                  <GanttActionIcon icon="x" :size="14" />
                </ActionIcon>
              </div>
              <Select
                v-if="canAssign && freeResources.length > 0"
                size="xs"
                searchable
                :limit="50"
                :data="freeResources"
                :model-value="null"
                :aria-label="labels.addResource"
                :placeholder="labels.addResource"
                @update:model-value="addResource"
              />
            </fieldset>
            <div v-bind="getStyles('editorField')">
              <Checkbox
                :label="labels.ignoreResourceCalendars"
                :checked="!!task.ignoreResourceCalendars"
                :disabled="!canSchedule"
                @update:checked="update({ ignoreResourceCalendars: $event })"
              />
            </div>
          </template>

          <template v-if="name === 'advanced'">
            <fieldset v-if="!scheduled.isSummary" v-bind="getStyles('editorSection')">
              <legend v-bind="getStyles('editorSectionTitle')">{{ labels.recurrence }}</legend>
              <div v-bind="getStyles('editorRow')" data-wrap>
                <NativeSelect
                  size="xs"
                  :aria-label="labels.recurrence"
                  :data="frequencies"
                  :model-value="task.recurrence?.frequency ?? ''"
                  :disabled="!canSchedule"
                  @update:model-value="setFrequency"
                />
                <template v-if="task.recurrence">
                  <NumberInput
                    size="xs"
                    :w="90"
                    :min="1"
                    :aria-label="labels.interval"
                    :prefix="`${labels.interval} `"
                    :model-value="task.recurrence.interval ?? 1"
                    :disabled="!canSchedule"
                    @update:model-value="
                      updateRecurrence({ interval: Math.max(1, Number($event) || 1) })
                    "
                  />
                  <NumberInput
                    size="xs"
                    :w="90"
                    :min="1"
                    :max="1000"
                    :aria-label="labels.occurrences"
                    :placeholder="labels.occurrences"
                    :model-value="task.recurrence.count ?? ''"
                    :disabled="!canSchedule"
                    @update:model-value="updateRecurrence({ count: Number($event) || undefined })"
                  />
                  <GanttDateInput
                    size="xs"
                    :w="150"
                    :calendar="context.getCalendar(taskId)"
                    :aria-label="labels.until"
                    :model-value="task.recurrence.until ?? ''"
                    :disabled="!canSchedule"
                    @update:model-value="updateRecurrence({ until: $event || undefined })"
                  />
                </template>
              </div>
            </fieldset>
            <div v-bind="getStyles('editorField')" data-half>
              <Checkbox
                :label="labels.rollup"
                :checked="!!task.rollup"
                :disabled="!canUpdate"
                @update:checked="update({ rollup: $event })"
              />
            </div>
            <div v-bind="getStyles('editorField')" data-half>
              <Checkbox
                :label="labels.columns.inactive"
                :checked="!!task.inactive"
                :disabled="!canSchedule"
                @update:checked="update({ inactive: $event })"
              />
            </div>
          </template>

          <div v-if="name === 'notes'" v-bind="getStyles('editorField')">
            <Textarea
              v-model="note"
              :label="labels.columns.note"
              autosize
              :min-rows="8"
              :max-rows="20"
              :disabled="!canUpdate"
            />
          </div>
        </div>
      </Tabs.Panel>
    </Tabs>

    <GanttSlot v-if="slots.editorExtra" name="editorExtra" :payload="payload" />

    <footer v-bind="getStyles('editorFooter')">
      <Button variant="default" size="sm" @click="emit('close')">
        {{ canSave ? labels.cancel : labels.close }}
      </Button>
      <Button v-if="canSave" type="submit" size="sm" :loading="isSaving">{{ labels.save }}</Button>
    </footer>
  </form>
</template>
