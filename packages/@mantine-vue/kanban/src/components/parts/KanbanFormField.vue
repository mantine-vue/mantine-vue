<script setup lang="ts">
import { computed } from 'vue'
import {
  Autocomplete,
  ColorInput,
  MultiSelect,
  NumberInput,
  Select,
  Switch,
  TagsInput,
  Textarea,
  TextInput,
} from '@mantine-vue/core'
import { useKanbanContext, type KanbanEditorField } from '../../Kanban.context'

defineOptions({ name: 'KanbanFormField' })

const props = defineProps<{
  field: KanbanEditorField

  label: string
  modelValue: unknown
  error?: string | null
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: unknown]
}>()

const COMPONENTS = {
  text: TextInput,
  textarea: Textarea,
  number: NumberInput,
  date: TextInput,
  select: Select,
  multiselect: MultiSelect,
  tags: TagsInput,
  switch: Switch,
  slider: NumberInput,
  color: ColorInput,
} as const

const { labels } = useKanbanContext()

const clearButtonProps = computed(() => ({ 'aria-label': labels.value.clearField, size: 'md' }))

const type = computed(() => props.field.type ?? 'text')

const hasSuggestions = computed(() => type.value === 'text' && !!props.field.options?.length)

const component = computed(
  () => props.field.component ?? (hasSuggestions.value ? Autocomplete : COMPONENTS[type.value]),
)

const typeProps = computed<Record<string, any>>(() => {
  if (props.field.component) {
    return { modelValue: props.modelValue }
  }

  const value = props.modelValue

  switch (type.value) {
    case 'textarea':
      return { modelValue: value ?? '', autosize: true, minRows: 3, maxRows: 14 }
    case 'number':
      return { modelValue: value ?? '' }
    case 'slider':
      return {
        modelValue: value ?? '',
        min: 0,
        max: 100,
        step: 5,
        suffix: '%',
        clampBehavior: 'strict',
      }
    case 'date':
      return { modelValue: value ? String(value).slice(0, 10) : '', type: 'date' }
    case 'select':
      return {
        modelValue: value ?? null,
        data: props.field.options ?? [],
        searchable: (props.field.options?.length ?? 0) > 8,
        clearable: !props.field.required,
        clearButtonProps: clearButtonProps.value,
        allowDeselect: false,
        limit: 100,
      }
    case 'multiselect':
      return {
        modelValue: value ?? [],
        data: props.field.options ?? [],
        searchable: true,
        clearable: true,
        clearButtonProps: clearButtonProps.value,
        limit: 100,
      }
    case 'tags':
      return { modelValue: value ?? [], data: props.field.options }
    case 'switch':
      return { checked: !!value }
    case 'color':
      return { modelValue: value ?? '' }
    default:
      return {
        modelValue: value ?? '',
        data: hasSuggestions.value ? props.field.options : undefined,
      }
  }
})

/** Cleared inputs are stored as `null`, so that the backend learns about them. */
function onUpdate(value: unknown) {
  emit(
    'update:modelValue',
    value === '' && type.value !== 'text' && type.value !== 'textarea' && !props.field.component
      ? null
      : value,
  )
}

const listeners = computed(() =>
  type.value === 'switch' && !props.field.component
    ? { 'onUpdate:checked': onUpdate }
    : { 'onUpdate:modelValue': onUpdate },
)
</script>

<template>
  <component
    :is="component"
    size="sm"
    :label="props.label"
    :description="props.field.description"
    :placeholder="props.field.placeholder"
    :required="props.field.required"
    :error="props.error || undefined"
    :disabled="props.disabled"
    :data-field="props.field.name"
    v-bind="{ ...typeProps, ...props.field.props, ...listeners }"
  />
</template>
