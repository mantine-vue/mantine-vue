<script setup lang="ts">
import { computed, ref } from 'vue'
import { SegmentedControl } from '@mantine-vue/core'
import { createGanttRolePermissions, Gantt, type GanttUser } from '@mantine-vue/gantt'
import { plan, project } from './data'

const permissions = createGanttRolePermissions({
  manager: '*',
  member: [
    // Members report progress. The dates belong to the manager.
    { action: 'task:update', when: ({ task }) => task?.parentId === 'design' },
    'export',
  ],
  guest: [],
})

const role = ref('member')
const user = computed<GanttUser>(() => ({ id: 'ben', name: 'Ben Okafor', roles: [role.value] }))
</script>

<template>
  <div role="group" aria-label="Role" style="margin-bottom: var(--mantine-spacing-md)">
    <SegmentedControl
      v-model="role"
      :data="[
        { value: 'manager', label: 'Manager' },
        { value: 'member', label: 'Designer' },
        { value: 'guest', label: 'Guest' },
      ]"
    />
  </div>
  <Gantt
    :default-data="plan"
    :project="project"
    :permissions="permissions"
    :current-user="user"
    :columns="['name', 'progress', 'end']"
    :grid-width="340"
    style="height: 580px"
  />
</template>
