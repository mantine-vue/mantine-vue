<script setup lang="ts">
import { computed } from 'vue'
import { Menu } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanToolbarButton from './KanbanToolbarButton.vue'

defineOptions({ name: 'KanbanGroupMenu' })

const { controller, labels } = useKanbanContext()

const getLabel = (id: string) =>
  controller.groupings.value.find((grouping) => grouping.id === id)?.label ??
  labels.value.groupFields[id] ??
  id

const groupBy = computed(() => controller.groupBy.value)
const current = computed(() => groupBy.value.map(getLabel).join(' › ') || null)

/** Fields are nested in the order they are chosen. */
const toggle = (id: string) => {
  controller.groupBy.value = groupBy.value.includes(id)
    ? groupBy.value.filter((item) => item !== id)
    : [...groupBy.value, id]
}

const clear = () => {
  controller.groupBy.value = []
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
      <KanbanToolbarButton icon="group" :label="labels.groupBy" :value="current" />
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Item :disabled="groupBy.length === 0" @click="clear">
        {{ labels.groupNone }}
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item
        v-for="grouping in controller.groupings.value"
        :key="grouping.id"
        role="menuitemcheckbox"
        :aria-checked="groupBy.includes(grouping.id)"
        @click="toggle(grouping.id)"
      >
        {{ getLabel(grouping.id) }}
        <template v-if="groupBy.includes(grouping.id)" #rightSection>
          <KanbanActionIcon v-if="groupBy.length === 1" icon="check" :size="14" />
          <span v-else>{{ groupBy.indexOf(grouping.id) + 1 }}</span>
        </template>
      </Menu.Item>
    </Menu.Dropdown>
  </Menu>
</template>
