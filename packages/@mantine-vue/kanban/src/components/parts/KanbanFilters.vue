<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, MultiSelect, Popover, Switch, TextInput } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import type { KanbanFilters } from '../../types'
import { KanbanSlot } from './KanbanSlot'
import KanbanToolbarButton from './KanbanToolbarButton.vue'

defineOptions({ name: 'KanbanFilters' })

const { controller, labels, getStyles, slots } = useKanbanContext()

/** Stands for cards without an assignee. Selects can only hold strings. */
const NOBODY = '__nobody__'

const opened = ref(false)
const filters = computed(() => controller.filters.value)

/** Empty values are left out, so that they do not count as an active filter. */
function update(changes: Partial<KanbanFilters>) {
  const next = Object.entries({ ...filters.value, ...changes }).filter(
    ([, value]) => value && (!Array.isArray(value) || value.length > 0),
  )

  controller.filters.value = Object.fromEntries(next)
}

const users = computed(() => [
  { value: NOBODY, label: labels.value.noValue.assignee },
  ...controller.users.value.map((user) => ({ value: user.id, label: user.name })),
])
const labelOptions = computed(() =>
  controller.labelOptions.value.map((label) => ({ value: label.id, label: label.name })),
)
const priorities = computed(() =>
  controller.priorities.value.map((item) => ({ value: item.id, label: item.label })),
)
const types = computed(() => [
  ...new Set(controller.cards.value.flatMap((card) => card.type ?? [])),
])

// Dropdowns inside of the popover would otherwise count as a click outside of it.
const clearButtonProps = computed(() => ({ 'aria-label': labels.value.clearField, size: 'md' }))

const comboboxProps = { withinPortal: false }
</script>

<template>
  <Popover v-model:opened="opened" position="bottom-start" shadow="md" :width="300" trap-focus>
    <Popover.Target>
      <KanbanToolbarButton
        icon="filter"
        :label="labels.filters"
        :value="controller.activeFilterCount.value || null"
        @click="opened = !opened"
      />
    </Popover.Target>
    <Popover.Dropdown :aria-label="labels.filters">
      <div v-bind="getStyles('filters')">
        <MultiSelect
          v-if="users.length > 1"
          size="xs"
          :label="labels.assignees"
          :data="users"
          :model-value="(filters.assigneeIds ?? []).map((id) => id ?? NOBODY)"
          :combobox-props="comboboxProps"
          clearable
          :clear-button-props="clearButtonProps"
          :open-on-focus="false"
          searchable
          @update:model-value="
            update({ assigneeIds: $event.map((id: string) => (id === NOBODY ? null : id)) })
          "
        />
        <MultiSelect
          v-if="labelOptions.length > 0"
          size="xs"
          :label="labels.labels"
          :data="labelOptions"
          :model-value="filters.labelIds ?? []"
          :combobox-props="comboboxProps"
          clearable
          :clear-button-props="clearButtonProps"
          :open-on-focus="false"
          searchable
          @update:model-value="update({ labelIds: $event })"
        />
        <MultiSelect
          v-if="priorities.length > 0"
          size="xs"
          :label="labels.priorities"
          :data="priorities"
          :model-value="filters.priorities ?? []"
          :combobox-props="comboboxProps"
          clearable
          :clear-button-props="clearButtonProps"
          :open-on-focus="false"
          @update:model-value="update({ priorities: $event })"
        />
        <MultiSelect
          v-if="types.length > 1"
          size="xs"
          :label="labels.types"
          :data="types"
          :model-value="filters.types ?? []"
          :combobox-props="comboboxProps"
          clearable
          :clear-button-props="clearButtonProps"
          :open-on-focus="false"
          @update:model-value="update({ types: $event })"
        />
        <div v-bind="getStyles('filterDates')">
          <TextInput
            type="date"
            size="xs"
            :label="labels.dueAfter"
            :max="filters.dueBefore"
            :model-value="filters.dueAfter ?? ''"
            @update:model-value="update({ dueAfter: $event })"
          />
          <TextInput
            type="date"
            size="xs"
            :label="labels.dueBefore"
            :min="filters.dueAfter"
            :model-value="filters.dueBefore ?? ''"
            @update:model-value="update({ dueBefore: $event })"
          />
        </div>
        <Switch
          size="xs"
          :label="labels.overdueOnly"
          :checked="filters.overdue ?? false"
          @update:checked="update({ overdue: $event })"
        />
        <Switch
          size="xs"
          :label="labels.blockedOnly"
          :checked="filters.blocked ?? false"
          @update:checked="update({ blocked: $event })"
        />
        <KanbanSlot
          v-if="slots.filters"
          name="filters"
          :payload="{ filters, update, controller }"
        />
        <Button
          variant="default"
          size="xs"
          :disabled="controller.activeFilterCount.value === 0"
          @click="controller.clearFilters()"
        >
          {{ labels.clearFilters }}
        </Button>
      </div>
    </Popover.Dropdown>
  </Popover>
</template>
