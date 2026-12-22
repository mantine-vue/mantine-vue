<script setup lang="ts">
import {
  createRequiredFieldsRule,
  Kanban,
  type KanbanAggregation,
  type KanbanCard,
  type KanbanColumn,
  type KanbanEditorField,
} from '@mantine-vue/kanban'
import { users } from './data'

interface Deal {
  company: string
  amount: number
  probability: number
  lostReason?: string
}

const formatMoney = (value: number) =>
  new Intl.NumberFormat('en', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)

const columns: KanbanColumn[] = [
  { id: 'lead', title: 'Lead', color: 'gray' },
  { id: 'qualified', title: 'Qualified', color: 'blue' },
  { id: 'proposal', title: 'Proposal', color: 'violet' },
  { id: 'won', title: 'Won', color: 'green', done: true },
  { id: 'lost', title: 'Lost', color: 'red', done: true },
]

const deals: KanbanCard<Deal>[] = [
  {
    id: '1',
    columnId: 'lead',
    title: 'Fleet tracking',
    assigneeIds: ['ann'],
    data: { company: 'Northwind', amount: 18_000, probability: 10 },
  },
  {
    id: '2',
    columnId: 'lead',
    title: 'Support plan',
    assigneeIds: ['bob'],
    data: { company: 'Acme', amount: 4_200, probability: 20 },
  },
  {
    id: '3',
    columnId: 'qualified',
    title: 'Warehouse rollout',
    priority: 'high',
    assigneeIds: ['ann'],
    dueDate: '2030-05-20',
    data: { company: 'Contoso', amount: 64_000, probability: 45 },
  },
  {
    id: '4',
    columnId: 'proposal',
    title: 'Annual license',
    assigneeIds: ['cleo'],
    data: { company: 'Globex', amount: 27_500, probability: 70 },
  },
  {
    id: '5',
    columnId: 'won',
    title: 'Pilot project',
    assigneeIds: ['bob'],
    data: { company: 'Initech', amount: 9_000, probability: 100 },
  },
]

const aggregations: KanbanAggregation<Deal>[] = [
  { id: 'total', label: 'Total', type: 'sum', field: 'data.amount', format: formatMoney },
  {
    id: 'weighted',
    label: 'Forecast',
    columnIds: ['lead', 'qualified', 'proposal'],
    type: (cards) =>
      cards.reduce(
        (total, { data }) => total + ((data?.amount ?? 0) * (data?.probability ?? 0)) / 100,
        0,
      ),
    format: formatMoney,
  },
]

const rules = [
  createRequiredFieldsRule<Deal>({
    columnIds: ['lost'],
    fields: ['data.lostReason'],
    message: 'Fill in why the deal was lost first.',
  }),
  {
    id: 'won',
    effect: ({ card }: { card: KanbanCard<Deal> }) =>
      card.columnId === 'won' ? { data: { ...card.data!, probability: 100 } } : null,
  },
]

const editorFields: (KanbanEditorField<Deal> | 'title' | 'columnId' | 'assigneeIds' | 'dueDate')[] =
  [
    'title',
    { name: 'data.company', label: 'Company', required: true },
    {
      name: 'data.amount',
      label: 'Amount',
      type: 'number',
      half: true,
      required: true,
      props: { prefix: '$', thousandSeparator: ',' },
    },
    { name: 'data.probability', label: 'Probability', type: 'slider', half: true },
    'columnId',
    'assigneeIds',
    'dueDate',
    { name: 'data.lostReason', label: 'Reason for losing the deal', type: 'textarea' },
  ]
</script>

<template>
  <Kanban
    aria-label="Sales pipeline"
    :default-cards="deals"
    :default-columns="columns"
    :users="users"
    :rules="rules"
    :aggregations="aggregations"
    :card-fields="[
      { name: 'data.company' },
      'title',
      { name: 'data.amount', format: formatMoney },
      'priority',
      'dueDate',
      'assignees',
    ]"
    :editor-fields="editorFields"
    :sort-options="[
      { field: 'data.amount', label: 'Amount' },
      { field: 'dueDate', label: 'Due date' },
    ]"
    :get-search-text="(card) => card.data?.company ?? ''"
    :labels="{ addCard: 'Add deal' }"
    add-card-mode="editor"
    :compact-breakpoint="480"
    style="height: 600px"
  />
</template>
