<script setup lang="ts">
import { Button, Group, Text } from '@mantine-vue/core'
import { downloadBlob, PdfViewer, usePdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const controller = usePdfViewer({
  source: '/pdf/agreement.pdf',
  user: { id: 'ada', name: 'Ada Stone' },
})

function addStamp() {
  const [page] = controller.pageList.value

  controller.annotations.add({
    type: 'stamp',
    pageId: page!.id,
    text: 'APPROVED',
    // Points from the bottom left of the page.
    rect: { x: 400, y: 730, width: 140, height: 44 },
    style: { color: '#2f9e44' },
  })
}

async function exportXfdf() {
  const xfdf = await controller.annotations.exportAs('xfdf')

  downloadBlob(new Blob([xfdf], { type: 'application/xml' }), 'comments.xfdf')
}
</script>

<template>
  <Group mb="md">
    <Button :disabled="controller.status.value !== 'ready'" @click="addStamp">Add a stamp</Button>
    <Button :disabled="controller.status.value !== 'ready'" variant="default" @click="exportXfdf"
      >Export as XFDF</Button
    >
    <Text size="sm">Annotations: {{ controller.annotations.all.value.length }}</Text>
  </Group>
  <PdfViewer :controller="controller" :modes="['view', 'annotate']" style="height: 560px" />
</template>
