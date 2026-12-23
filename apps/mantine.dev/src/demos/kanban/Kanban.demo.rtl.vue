<script setup lang="ts">
import { DirectionProvider } from '@mantine-vue/core'
import { Kanban, type KanbanLabelsOverride } from '@mantine-vue/kanban'

const labels: KanbanLabelsOverride = {
  board: 'لوحة المهام',
  addCard: 'إضافة بطاقة',
  search: 'بحث',
  filters: 'تصفية',
  groupBy: 'تجميع حسب',
  sort: 'ترتيب',
  emptyColumn: 'لا توجد بطاقات',
}

const columns = [
  { id: 'todo', title: 'للتنفيذ' },
  { id: 'doing', title: 'قيد التنفيذ', color: 'blue' },
  { id: 'done', title: 'منجز', color: 'green', done: true },
]

const cards = [
  { id: '1', columnId: 'todo', title: 'تصميم الصفحة الرئيسية', dueDate: '2030-04-12' },
  { id: '2', columnId: 'doing', title: 'كتابة المحتوى' },
]
</script>

<template>
  <DirectionProvider initial-direction="rtl" :detect-direction="false">
    <Kanban
      dir="rtl"
      lang="ar"
      locale="ar"
      :labels="labels"
      :default-cards="cards"
      :default-columns="columns"
      :compact-breakpoint="480"
      style="height: 420px"
    />
  </DirectionProvider>
</template>
