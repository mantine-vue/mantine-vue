<script setup lang="ts">
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'
</script>

<template>
  <PdfViewer
    source="/pdf/floor-plan.pdf"
    :modes="['annotate', 'view']"
    mode="annotate"
    :tools="['select', 'hand', 'distance', 'perimeter', 'area', 'cloud', 'arrow', 'note', 'text']"
    style="height: 600px"
  />
</template>
