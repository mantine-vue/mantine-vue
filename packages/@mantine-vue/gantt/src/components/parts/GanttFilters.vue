<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ActionIcon,
  Button,
  NativeSelect,
  NumberInput,
  Popover,
  TextInput,
} from '@mantine-vue/core'
import { getColumnHeader, getColumnOptions, getFilterType } from '../../columns'
import { FILTER_OPERATORS, type GanttFilterType } from '../../core/query'
import { useGanttContext } from '../../Gantt.context'
import type { GanttFilter, GanttFilterOperator } from '../../types'
import GanttActionIcon from './GanttActionIcon.vue'
import GanttDateInput from './GanttDateInput.vue'
import { GanttSlot } from './GanttSlot'
import GanttToolbarButton from './GanttToolbarButton.vue'

defineOptions({ name: 'GanttFilters' })

const { controller, labels, getStyles, slots, compact } = useGanttContext()
const { view } = controller

const opened = ref(false)

const projectCalendar = computed(() =>
  controller.state.value.registry.get(controller.project.value.calendarId),
)

const columns = computed(() => controller.columns.value.filter(({ filterable }) => filterable))
const fieldOptions = computed(() =>
  columns.value.map((column) => ({
    value: column.id,
    label: getColumnHeader(column, labels.value),
  })),
)

const getColumnType = (field: string): GanttFilterType => {
  const column = controller.getColumn(field)

  return column ? getFilterType(column) : 'text'
}

const getOperators = (type: GanttFilterType) =>
  FILTER_OPERATORS[type].map((value) => ({
    value,
    label:
      (type === 'date' ? labels.value.dateOperators[value] : undefined) ??
      labels.value.operators[value],
  }))

const conditions = computed(() =>
  view.filters.map((filter) => {
    const type = getColumnType(filter.field)
    const column = controller.getColumn(filter.field)

    return {
      filter,
      type,
      operators: getOperators(type),
      options:
        type === 'boolean'
          ? [
              { value: 'true', label: labels.value.yes },
              { value: 'false', label: labels.value.no },
            ]
          : type === 'select' && column
            ? getColumnOptions(column, controller.columnContext.value)
            : [],
      hasValue: filter.operator !== 'empty' && filter.operator !== 'not-empty',
    }
  }),
)

function update(id: string, changes: Partial<GanttFilter>) {
  view.filters = view.filters.map((filter) =>
    filter.id === id ? { ...filter, ...changes } : filter,
  )
}

const createFilter = (field: string): GanttFilter => {
  const type = getColumnType(field)

  return {
    id: controller.generateId(),
    field,
    operator: FILTER_OPERATORS[type][0],
    value: type === 'boolean' ? 'true' : null,
  }
}

function add() {
  const field = columns.value.find(({ id }) => id === 'name') ?? columns.value[0]

  if (field) {
    view.filters = [...view.filters, createFilter(field.id)]
  }
}

function open() {
  opened.value = !opened.value

  if (opened.value && view.filters.length === 0) {
    add()
  }
}
</script>

<template>
  <Popover
    v-model:opened="opened"
    position="bottom-start"
    shadow="md"
    :width="compact ? 320 : 520"
    trap-focus
  >
    <Popover.Target>
      <GanttToolbarButton
        icon="filter"
        :label="labels.filter"
        :value="controller.activeFilterCount.value || null"
        @click="open"
      />
    </Popover.Target>
    <Popover.Dropdown :aria-label="labels.filter">
      <div v-bind="getStyles('filters')">
        <p v-if="conditions.length === 0" v-bind="getStyles('hint')">{{ labels.noConditions }}</p>
        <div
          v-for="{ filter, type, operators, options, hasValue } in conditions"
          :key="filter.id"
          v-bind="getStyles('filterRow')"
          role="group"
          :aria-label="labels.filter"
        >
          <NativeSelect
            size="xs"
            :aria-label="labels.filterField"
            :data="fieldOptions"
            :model-value="filter.field"
            @update:model-value="update(filter.id, { ...createFilter($event), id: filter.id })"
          />
          <NativeSelect
            size="xs"
            :aria-label="labels.filterOperator"
            :data="operators"
            :model-value="filter.operator"
            @update:model-value="update(filter.id, { operator: $event as GanttFilterOperator })"
          />
          <template v-if="hasValue">
            <NativeSelect
              v-if="type === 'select' || type === 'boolean'"
              size="xs"
              :aria-label="labels.filterValue"
              :data="type === 'select' ? [{ value: '', label: '' }, ...options] : options"
              :model-value="String(filter.value ?? '')"
              @update:model-value="update(filter.id, { value: $event })"
            />
            <NumberInput
              v-else-if="type === 'number'"
              size="xs"
              hide-controls
              :aria-label="labels.filterValue"
              :model-value="(filter.value as number | null) ?? ''"
              @update:model-value="
                update(filter.id, { value: $event === '' ? null : Number($event) })
              "
            />
            <GanttDateInput
              v-else-if="type === 'date'"
              size="xs"
              :aria-label="labels.filterValue"
              :placeholder="labels.filterValue"
              :model-value="String(filter.value ?? '')"
              :calendar="projectCalendar"
              :within-portal="false"
              @update:model-value="update(filter.id, { value: $event })"
            />
            <TextInput
              v-else
              size="xs"
              :aria-label="labels.filterValue"
              :placeholder="labels.filterValue"
              :model-value="String(filter.value ?? '')"
              @update:model-value="update(filter.id, { value: $event })"
            />
          </template>
          <span v-else />
          <ActionIcon
            variant="subtle"
            color="gray"
            size="30"
            :aria-label="labels.removeCondition"
            @click="view.filters = view.filters.filter(({ id }) => id !== filter.id)"
          >
            <GanttActionIcon icon="x" :size="14" />
          </ActionIcon>
        </div>
        <GanttSlot v-if="slots.filters" name="filters" :payload="{ controller }" />
        <div v-bind="getStyles('filterFooter')">
          <Button variant="default" size="xs" @click="add">
            <template #leftSection><GanttActionIcon icon="plus" :size="14" /></template>
            {{ labels.addCondition }}
          </Button>
          <Button
            variant="subtle"
            color="gray"
            size="xs"
            :disabled="view.filters.length === 0"
            @click="view.filters = []"
          >
            {{ labels.clearFilters }}
          </Button>
        </div>
      </div>
    </Popover.Dropdown>
  </Popover>
</template>
