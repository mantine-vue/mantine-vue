<script setup lang="ts">
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import { contentEngine } from './pdf-engines'
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    :content-engine="contentEngine"
    :modes="['edit', 'view']"
    mode="edit"
    style="height: 640px"
  />
</template>
