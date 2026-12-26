<script setup lang="ts">
import { DirectionProvider } from '@mantine-vue/core'
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const labels = {
  search: 'بحث',
  sidebar: 'الشريط الجانبي',
  print: 'طباعة',
  download: 'تنزيل',
  undo: 'تراجع',
  redo: 'إعادة',
  modes: { view: 'عرض', annotate: 'تعليق', forms: 'نماذج' },
}
</script>

<template>
  <DirectionProvider initial-direction="rtl" :detect-direction="false">
    <div dir="rtl">
      <PdfViewer
        source="/pdf/agreement.pdf"
        locale="ar"
        :labels="labels"
        :modes="['view', 'annotate', 'forms']"
        style="height: 520px"
      />
    </div>
  </DirectionProvider>
</template>
