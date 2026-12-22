<script setup lang="ts">
import { Rating } from '@mantine-vue/core'
import { Kanban, type KanbanEditorField } from '@mantine-vue/kanban'
import { columns, users } from './data'

const cards = [
  {
    id: '1',
    columnId: 'todo',
    title: 'Open this card',
    data: { hours: 4, channel: 'email', satisfaction: 3 },
  },
]

const editorFields: (KanbanEditorField | 'title' | 'columnId' | 'assigneeIds' | 'checklist')[] = [
  'title',
  'columnId',
  'assigneeIds',
  {
    name: 'data.hours',
    label: 'Estimate',
    type: 'number',
    half: true,
    required: true,
    props: { suffix: ' h', min: 0 },
    validate: (value) => (value > 40 ? 'Split tasks longer than a week' : null),
  },
  {
    name: 'data.channel',
    label: 'Channel',
    type: 'select',
    half: true,
    options: [
      { value: 'email', label: 'Email' },
      { value: 'phone', label: 'Phone' },
    ],
  },
  { name: 'data.satisfaction', label: 'Satisfaction', component: Rating },
  {
    name: 'data.callback',
    label: 'Call back at',
    placeholder: '+1 555 0100',
    visible: (card) => card.data?.channel === 'phone',
  },
  'checklist',
]
</script>

<template>
  <Kanban
    :default-cards="cards"
    :default-columns="columns"
    :users="users"
    :editor-fields="editorFields"
    :card-fields="['title', 'assignees', { name: 'data.hours', label: 'Hours' }]"
    editor="modal"
    add-card-mode="editor"
    :compact-breakpoint="480"
    style="height: 420px"
  />
</template>
