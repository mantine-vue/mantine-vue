<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Checkbox, MultiSelect, NumberInput, Select, Textarea, TextInput } from '@mantine-vue/core'
import {
  getColumnHeader,
  getColumnOptions,
  getInputValue,
  type GanttColumnContext,
  type GanttInputValue,
  type ResolvedGanttColumn,
} from '../../columns'
import { useGanttContext } from '../../Gantt.context'
import type { GanttTask } from '../../types'
import GanttDateInput from './GanttDateInput.vue'

defineOptions({ name: 'GanttFormField' })

const props = defineProps<{
  column: ResolvedGanttColumn

  /** Task of the draft. */
  task: GanttTask<any>
  context: GanttColumnContext
  error?: string
  disabled?: boolean
  required?: boolean
  multiline?: boolean
}>()

const emit = defineEmits<{ change: [value: GanttInputValue] }>()

const { labels } = useGanttContext()

const label = computed(() => getColumnHeader(props.column, labels.value))
const options = computed(() => getColumnOptions(props.column, props.context))
const current = computed(() => getInputValue(props.column, props.task, props.context))

/** Text that is being typed. It only counts once the field is left. */
const text = ref<GanttInputValue>(current.value)

watch(current, (value) => {
  if (!props.error) {
    text.value = value
  }
})

const isNumber = computed(() => ['number', 'percent', 'currency'].includes(props.column.type))

function commit() {
  if (JSON.stringify(text.value) !== JSON.stringify(current.value) || props.error) {
    emit('change', text.value)
  }
}

function change(value: GanttInputValue) {
  text.value = value
  emit('change', value)
}

const inputProps = computed(() => ({
  label: label.value,
  size: 'sm' as const,
  error: props.error,
  disabled: props.disabled,
  required: props.required,
  withAsterisk: props.required,
}))
</script>

<template>
  <component
    :is="props.column.editor"
    v-if="props.column.editor"
    :model-value="text"
    :task="props.task"
    :column="props.column"
    :label="label"
    :disabled="props.disabled"
    :error="props.error"
    @update:model-value="change"
  />
  <Checkbox
    v-else-if="props.column.type === 'boolean'"
    :label="label"
    :checked="!!text"
    :disabled="props.disabled"
    @update:checked="change"
  />
  <Select
    v-else-if="props.column.type === 'select'"
    v-bind="inputProps"
    :data="options"
    :model-value="(text as string | null) || null"
    :searchable="options.length > 8"
    :limit="100"
    :clearable="
      props.column.id === 'calendar' || props.column.id === 'project' || !!props.column.field
    "
    :clear-button-props="{ 'aria-label': labels.none }"
    @update:model-value="change"
  />
  <MultiSelect
    v-else-if="props.column.type === 'multiselect'"
    v-bind="inputProps"
    :data="options"
    :model-value="(text as string[]) ?? []"
    searchable
    :limit="100"
    @update:model-value="change"
  />
  <NumberInput
    v-else-if="isNumber"
    v-bind="inputProps"
    :model-value="(text as number | null) ?? ''"
    :min="props.column.type === 'percent' ? 0 : undefined"
    :max="props.column.type === 'percent' ? 100 : undefined"
    @update:model-value="text = $event === '' ? null : Number($event)"
    @blur="commit"
  />
  <Textarea
    v-else-if="props.multiline"
    v-bind="inputProps"
    autosize
    :min-rows="6"
    :max-rows="16"
    :model-value="String(text ?? '')"
    @update:model-value="text = $event"
    @blur="commit"
  />
  <GanttDateInput
    v-else-if="props.column.type === 'date'"
    v-bind="inputProps"
    :model-value="String(text ?? '')"
    :with-time="props.column.withTime"
    :calendar="props.context.getCalendar(props.task.id)"
    @update:model-value="change"
    @invalid="change"
  />
  <TextInput
    v-else
    v-bind="inputProps"
    :model-value="String(text ?? '')"
    @update:model-value="text = $event"
    @blur="commit"
  />
</template>
