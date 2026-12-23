<script setup lang="ts">
import { computed } from 'vue'
import { Menu } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanToolbarButton from './KanbanToolbarButton.vue'

defineOptions({ name: 'KanbanSortMenu' })

const { controller, config, labels } = useKanbanContext()

const sort = computed(() => controller.sort.value)
const options = computed(() =>
  config.value.sortOptions.map(({ field, label }) => ({
    field,
    label: label ?? labels.value.sortFields[field] ?? field,
  })),
)
const current = computed(
  () =>
    options.value.find((option) => option.field === sort.value?.field)?.label ??
    sort.value?.field ??
    null,
)
const directions = computed(() => [
  { value: 'asc' as const, label: labels.value.sortAscending },
  { value: 'desc' as const, label: labels.value.sortDescending },
])

const setField = (field: string | null) => {
  controller.sort.value =
    field === null ? null : { field, direction: sort.value?.direction ?? 'asc' }
}

const setDirection = (direction: 'asc' | 'desc') => {
  if (sort.value) {
    controller.sort.value = { ...sort.value, direction }
  }
}
</script>

<template>
  <Menu
    :with-initial-focus-placeholder="false"
    position="bottom-start"
    shadow="md"
    :close-on-item-click="false"
  >
    <Menu.Target>
      <KanbanToolbarButton icon="sort" :label="labels.sort" :value="current" />
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Item role="menuitemradio" :aria-checked="sort === null" @click="setField(null)">
        {{ labels.sortManual }}
        <template v-if="sort === null" #rightSection>
          <KanbanActionIcon icon="check" :size="14" />
        </template>
      </Menu.Item>
      <Menu.Item
        v-for="option in options"
        :key="option.field"
        role="menuitemradio"
        :aria-checked="sort?.field === option.field"
        @click="setField(option.field)"
      >
        {{ option.label }}
        <template v-if="sort?.field === option.field" #rightSection>
          <KanbanActionIcon icon="check" :size="14" />
        </template>
      </Menu.Item>
      <template v-if="sort">
        <Menu.Divider />
        <Menu.Item
          v-for="direction in directions"
          :key="direction.value"
          role="menuitemradio"
          :aria-checked="sort.direction === direction.value"
          @click="setDirection(direction.value)"
        >
          {{ direction.label }}
          <template v-if="sort.direction === direction.value" #rightSection>
            <KanbanActionIcon icon="check" :size="14" />
          </template>
        </Menu.Item>
      </template>
    </Menu.Dropdown>
  </Menu>
</template>
