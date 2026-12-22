<script setup lang="ts">
import { computed } from 'vue'
import { Menu } from '@mantine-vue/core'
import { useKanbanContext } from '../../Kanban.context'
import KanbanActionIcon from './KanbanActionIcon.vue'
import KanbanToolbarButton from './KanbanToolbarButton.vue'

defineOptions({ name: 'KanbanViewMenu' })

const { labels, config, activeViewId, applyView } = useKanbanContext()

const current = computed(
  () => config.value.views.find((view) => view.id === activeViewId.value)?.label ?? null,
)
</script>

<template>
  <Menu
    :with-initial-focus-placeholder="false"
    v-if="config.views.length > 0"
    position="bottom-start"
    shadow="md"
  >
    <Menu.Target>
      <KanbanToolbarButton
        icon="views"
        :label="labels.views"
        :value="current ?? labels.customView"
      />
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Item
        v-for="view in config.views"
        :key="view.id"
        role="menuitemradio"
        :aria-checked="view.id === activeViewId"
        @click="applyView(view)"
      >
        {{ view.label }}
        <template v-if="view.id === activeViewId" #rightSection>
          <KanbanActionIcon icon="check" :size="14" />
        </template>
      </Menu.Item>
    </Menu.Dropdown>
  </Menu>
</template>
