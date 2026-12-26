<script setup lang="ts">
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    :modes="['forms', 'view']"
    mode="forms"
    style="height: 640px"
  />
</template>
