<script setup lang="ts">
import { Group } from '@mantine-vue/core'
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'
</script>

<template>
  <PdfViewer source="/pdf/report.pdf" style="height: 560px">
    <Group justify="space-between" p="xs">
      <strong>Annual report</strong>
      <Group gap="xs">
        <PdfViewer.PageNavigation />
        <PdfViewer.ZoomControls />
        <PdfViewer.ViewMenu />
      </Group>
    </Group>
    <div style="display: flex; flex: 1; min-height: 0">
      <div style="width: 180px; overflow: auto"><PdfViewer.Thumbnails /></div>
      <div style="display: flex; flex: 1; min-width: 0"><PdfViewer.Pages /></div>
    </div>
  </PdfViewer>
</template>
