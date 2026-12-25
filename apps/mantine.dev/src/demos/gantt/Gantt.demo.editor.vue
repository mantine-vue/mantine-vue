<script setup lang="ts">
import { Alert } from '@mantine-vue/core'
import { Gantt, type GanttColumn, type GanttEditorField } from '@mantine-vue/gantt'
import { plan, project } from './data'

const columns: (string | GanttColumn)[] = [
  'name',
  'start',
  'end',
  {
    id: 'ticket',
    header: 'Ticket',
    field: 'data.ticket',
    visible: false,
    validate: (value) => !!value && !/^WEB-\d+$/.test(String(value)) && 'Use a number like WEB-12',
  },
  { id: 'approved', header: 'Approved', field: 'data.approved', type: 'boolean', visible: false },
]

const editorFields: GanttEditorField[] = [
  { column: 'ticket' },
  { column: 'approved', visible: (task) => task.type !== 'milestone' },
  { column: 'budget', tab: 'advanced' },
]
</script>

<template>
  <Gantt
    :default-data="plan"
    :project="project"
    :columns="columns"
    editor="modal"
    :editor-tabs="['general', 'resources', 'advanced', 'notes']"
    :editor-fields="editorFields"
    :grid-width="340"
    style="height: 580px"
  >
    <template #editorExtra="{ scheduled }">
      <Alert v-if="scheduled.critical" color="red" mt="md">
        This task is critical. A delay moves the launch.
      </Alert>
    </template>
  </Gantt>
</template>
