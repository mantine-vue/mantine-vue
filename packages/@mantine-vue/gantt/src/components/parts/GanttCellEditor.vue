<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { MultiSelect, NumberInput, Select, TextInput } from '@mantine-vue/core'
import {
  getColumnHeader,
  getColumnOptions,
  getInputValue,
  type GanttInputValue,
  type ResolvedGanttColumn,
} from '../../columns'
import { useGanttContext } from '../../Gantt.context'
import type { GanttTask } from '../../types'
import GanttDateInput from './GanttDateInput.vue'

defineOptions({ name: 'GanttCellEditor' })

const props = defineProps<{
  task: GanttTask<any>
  column: ResolvedGanttColumn

  /** Text that was typed on the cell, which replaces its value. */
  text?: string
}>()

const { controller, labels, ui, getStyles } = useGanttContext()

const context = controller.columnContext.value
const { type } = props.column
const isNumber = type === 'number' || type === 'percent' || type === 'currency'
const isTyped =
  props.text !== undefined && type !== 'date' && type !== 'select' && type !== 'multiselect'

const value = shallowRef<GanttInputValue>(
  isTyped && !(isNumber && Number.isNaN(Number(props.text)))
    ? isNumber
      ? Number(props.text)
      : props.text!
    : getInputValue(props.column, props.task, context),
)
const isInvalid = ref(false)
const container = ref<HTMLElement | null>(null)
let isDone = false

const label = computed(() => `${getColumnHeader(props.column, labels.value)}, ${props.task.name}`)
const options = computed(() => getColumnOptions(props.column, context))

onMounted(() => {
  const input = container.value?.querySelector<HTMLInputElement>('input, textarea, select')

  input?.focus({ preventScroll: true })

  if (input && props.text === undefined) {
    input.select()
  }
})

function commit(move?: 'stay' | 'leave' | 'next' | 'previous' | 'down') {
  if (isDone) {
    return
  }

  isDone = true

  if (!ui.commitEdit(value.value, move)) {
    isDone = false
    isInvalid.value = true

    if (move === 'leave') {
      isDone = true
      ui.editing.value = null
    }
  }
}

function cancel() {
  isDone = true
  ui.cancelEdit()
}

function onKeydown(event: KeyboardEvent) {
  // Enter commits typed dates even while the calendar is visible.
  const isOpen =
    type !== 'date' && (event.target as HTMLElement).getAttribute('aria-expanded') === 'true'

  event.stopPropagation()

  if (event.key === 'Escape' && !isOpen) {
    event.preventDefault()
    cancel()
  } else if (event.key === 'Tab') {
    event.preventDefault()
    commit(event.shiftKey ? 'previous' : 'next')
  } else if (event.key === 'Enter' && !isOpen && !event.isComposing) {
    event.preventDefault()
    commit('down')
  }
}

function onFocusout(event: FocusEvent) {
  const next = event.relatedTarget as HTMLElement | null

  // Dropdowns render outside of the cell.
  if (!container.value?.contains(next) && !next?.closest('[role="listbox"], [data-portal]')) {
    commit('leave')
  }
}

function onSelect(next: string | null) {
  value.value = next
  commit()
}

const inputProps = computed(() => ({
  size: 'xs' as const,
  'aria-label': label.value,
  error: isInvalid.value,
  radius: 0,
}))
</script>

<template>
  <div
    ref="container"
    v-bind="getStyles('cellEditor')"
    @keydown="onKeydown"
    @focusout="onFocusout"
    @pointerdown.stop
    @dblclick.stop
  >
    <component
      :is="props.column.editor"
      v-if="props.column.editor"
      :model-value="value"
      :task="props.task"
      :column="props.column"
      :label="label"
      @update:model-value="value = $event"
      @commit="commit()"
      @cancel="cancel"
    />
    <Select
      v-else-if="type === 'select'"
      v-bind="inputProps"
      :model-value="(value as string | null) || null"
      :data="options"
      :searchable="options.length > 8"
      :limit="100"
      default-dropdown-opened
      :allow-deselect="false"
      @update:model-value="onSelect"
    />
    <MultiSelect
      v-else-if="type === 'multiselect'"
      v-bind="inputProps"
      :model-value="value as string[]"
      :data="options"
      searchable
      :limit="100"
      default-dropdown-opened
      hide-picked-options
      @update:model-value="value = $event"
    />
    <NumberInput
      v-else-if="isNumber"
      v-bind="inputProps"
      :model-value="(value as number | null) ?? ''"
      :min="type === 'percent' ? 0 : undefined"
      :max="type === 'percent' ? 100 : undefined"
      hide-controls
      @update:model-value="value = $event === '' ? null : Number($event)"
    />
    <GanttDateInput
      v-else-if="type === 'date'"
      v-bind="inputProps"
      :model-value="String(value ?? '')"
      :with-time="props.column.withTime"
      :calendar="context.getCalendar(props.task.id)"
      :typed="props.text"
      in-cell
      :cell-error="isInvalid ? ui.editError.value : null"
      @input="isInvalid = false"
      @update:model-value="value = $event"
      @invalid="value = $event"
      @pick="commit()"
      @leave="commit('leave')"
    />
    <TextInput
      v-else
      v-bind="inputProps"
      :model-value="String(value ?? '')"
      @update:model-value="value = $event"
    />
  </div>
</template>
