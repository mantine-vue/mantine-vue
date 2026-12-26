<script setup lang="ts">
import { PdfViewer, usePdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const controller = usePdfViewer({ source: '/pdf/report.pdf' })

controller.on('open', () => {
  controller.pages.addDecoration({
    kind: 'watermark',
    text: 'Confidential',
    position: 'center',
    rotation: 45,
    opacity: 0.12,
    fontSize: 72,
  })
  controller.pages.addDecoration({
    kind: 'pageNumber',
    text: 'Board copy · {page} of {pages}',
    position: 'bottom-right',
    fontSize: 9,
  })
})
</script>

<template>
  <PdfViewer
    :controller="controller"
    :modes="['view']"
    :sections="{ open: false }"
    style="height: 600px"
  />
</template>
