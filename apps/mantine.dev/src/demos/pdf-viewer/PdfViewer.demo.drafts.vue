<script setup lang="ts">
import { createIndexedDbDrafts, PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const drafts = createIndexedDbDrafts({ database: 'demo-drafts', maxAge: 7 })
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    :drafts="drafts"
    :modes="['view', 'annotate']"
    style="height: 520px"
  />
</template>
