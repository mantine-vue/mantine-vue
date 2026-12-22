<script setup lang="ts">
import { computed, ref } from 'vue'
import { SegmentedControl } from '@mantine-vue/core'
import {
  createRolePermissions,
  Kanban,
  type KanbanCard,
  type KanbanColumn,
  type KanbanSwimlane,
  type KanbanTransition,
  type KanbanUser,
} from '@mantine-vue/kanban'

interface PurchaseOrder {
  supplier: string
  amount: number
  approvedBy?: string
  invoice?: string
}

const people: KanbanUser[] = [
  { id: 'buyer', name: 'Rui Costa', roles: ['buyer'] },
  { id: 'approver', name: 'Mina Sato', roles: ['approver'] },
  { id: 'clerk', name: 'Lars Berg', roles: ['accounting'] },
]

const userId = ref('approver')
const currentUser = computed(() => people.find((person) => person.id === userId.value)!)

const formatAmount = (value: number) => value.toLocaleString('en')

const columns: KanbanColumn[] = [
  { id: 'requested', title: 'Requested', color: 'gray' },
  { id: 'approved', title: 'Approved', color: 'blue' },
  { id: 'ordered', title: 'Ordered', color: 'violet' },
  { id: 'received', title: 'Received', color: 'teal' },
  { id: 'paid', title: 'Paid', color: 'green', done: true, allowDrag: false },
]

const plants: KanbanSwimlane[] = [
  { id: 'porto', title: 'Plant Porto' },
  { id: 'osaka', title: 'Plant Osaka' },
]

const orders: KanbanCard<PurchaseOrder>[] = [
  {
    id: 'PO-1041',
    columnId: 'requested',
    swimlaneId: 'porto',
    title: 'PO-1041 Steel sheets',
    data: { supplier: 'Ferro SA', amount: 12_400 },
  },
  {
    id: 'PO-1042',
    columnId: 'requested',
    swimlaneId: 'osaka',
    title: 'PO-1042 Bearings',
    data: { supplier: 'Kugel GmbH', amount: 1_850 },
  },
  {
    id: 'PO-1038',
    columnId: 'ordered',
    swimlaneId: 'porto',
    title: 'PO-1038 Packaging',
    data: { supplier: 'Boxline', amount: 960, approvedBy: 'Mina Sato' },
  },
  {
    id: 'PO-1031',
    columnId: 'received',
    swimlaneId: 'osaka',
    title: 'PO-1031 Lubricants',
    data: { supplier: 'Oleo', amount: 430, approvedBy: 'Mina Sato' },
  },
]

const transitions: KanbanTransition<PurchaseOrder>[] = [
  {
    from: 'requested',
    to: 'approved',
    roles: ['approver'],
    message: 'Only an approver can approve orders.',
  },
  { from: 'approved', to: ['ordered', 'requested'], roles: ['buyer', 'approver'] },
  { from: 'ordered', to: 'received', roles: ['buyer'] },
  {
    from: 'received',
    to: 'paid',
    roles: ['accounting'],
    requiredFields: ['data.invoice'],
    message: 'Accounting pays orders that have an invoice number.',
  },
]

const permissions = createRolePermissions({
  buyer: [
    { action: 'card:create', when: ({ column }) => column?.id === 'requested' },
    'card:update',
    'card:move',
    'card:comment',
  ],
  approver: ['card:move', 'card:comment'],
  accounting: [
    'card:move',
    'card:comment',
    { action: 'card:update', when: ({ field }) => !field || field === 'data.invoice' },
  ],
})

const rules = [
  {
    id: 'approval',
    on: 'card:move' as const,
    effect: ({ card, user }: { card: KanbanCard<PurchaseOrder>; user: KanbanUser | null }) =>
      card.columnId === 'approved' ? { data: { ...card.data!, approvedBy: user?.name } } : null,
  },
]
</script>

<template>
  <SegmentedControl
    v-model="userId"
    :data="
      people.map((person) => ({ value: person.id, label: `${person.name}, ${person.roles![0]}` }))
    "
    style="margin-bottom: var(--mantine-spacing-md)"
  />
  <Kanban
    aria-label="Purchase orders"
    :default-cards="orders"
    add-card-mode="editor"
    :history-limit="0"
    :default-columns="columns"
    :default-swimlanes="plants"
    :users="people"
    :current-user="currentUser"
    :permissions="permissions"
    :transitions="transitions"
    :rules="rules"
    :aggregations="[
      { id: 'amount', label: 'Value', type: 'sum', field: 'data.amount', scope: 'both' },
    ]"
    :card-fields="[
      'title',
      { name: 'data.supplier' },
      { name: 'data.amount', label: 'Amount', format: formatAmount },
      { name: 'data.approvedBy', label: 'Approved by' },
    ]"
    :editor-fields="[
      'title',
      { name: 'data.supplier', label: 'Supplier', required: true },
      { name: 'data.amount', label: 'Amount', type: 'number', required: true },
      { name: 'data.invoice', label: 'Invoice number' },
      'comments',
      'activity',
    ]"
    :compact-breakpoint="480"
    style="height: 640px"
  />
</template>
