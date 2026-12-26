<script setup lang="ts">
import { PdfViewer, type PdfDetector } from '@mantine-vue/pdf-viewer'
import { contentEngine } from './pdf-engines'

// Numbers of patients in this clinic, in addition to the built-in formats.
const detector: PdfDetector = (text) =>
  [...text.matchAll(/\bMRN[- ]?\d{4,}/g)].map((match) => ({
    kind: 'Patient number',
    start: match.index,
    end: match.index + match[0].length,
    text: match[0],
  }))
</script>

<template>
  <PdfViewer
    source="/pdf/record.pdf"
    :content-engine="contentEngine"
    :detector="detector"
    :modes="['protect', 'annotate', 'view']"
    mode="protect"
    :permissions="{ copy: false, print: false }"
    style="height: 600px"
  />
</template>
