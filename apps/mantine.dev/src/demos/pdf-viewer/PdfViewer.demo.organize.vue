<script setup lang="ts">
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'
</script>

<template>
  <PdfViewer
    source="/pdf/report.pdf"
    :modes="['pages', 'view']"
    mode="pages"
    style="height: 640px"
  />
</template>
