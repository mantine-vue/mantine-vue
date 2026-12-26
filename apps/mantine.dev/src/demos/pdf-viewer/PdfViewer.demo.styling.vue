<script setup lang="ts">
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    color="grape"
    radius="lg"
    :styles="{ toolbar: { background: 'var(--mantine-color-grape-light)' } }"
    :modes="['view', 'annotate', 'forms']"
    style="height: 520px"
  />
</template>
