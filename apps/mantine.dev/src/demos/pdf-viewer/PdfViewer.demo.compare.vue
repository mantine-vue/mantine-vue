<script setup lang="ts">
import { PdfCompare } from '@mantine-vue/pdf-viewer'
import './pdf-engines'
</script>

<template>
  <PdfCompare
    before="/pdf/agreement.pdf"
    after="/pdf/agreement-revised.pdf"
    style="height: 640px"
  />
</template>
