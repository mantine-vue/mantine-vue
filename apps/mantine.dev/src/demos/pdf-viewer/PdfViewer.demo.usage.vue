<script setup lang="ts">
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { configurePdfJs, PdfViewer } from '@mantine-vue/pdf-viewer'

configurePdfJs({ workerSrc })
</script>

<template>
  <PdfViewer source="/pdf/agreement.pdf" style="height: 640px" />
</template>
