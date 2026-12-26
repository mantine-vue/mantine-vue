<script setup lang="ts">
import { PdfPage } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

// The place of the chart, in points from the bottom left of the page.
const chart = { x: 60, y: 385, width: 420, height: 215 }
</script>

<template>
  <PdfPage source="/pdf/report.pdf" :page="2" :width="480" with-text-layer>
    <template #default="{ toStyle }">
      <div
        :style="{
          ...toStyle(chart),
          position: 'absolute',
          outline: '3px solid var(--mantine-color-red-6)',
        }"
      />
    </template>
  </PdfPage>
</template>
