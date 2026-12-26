<script setup lang="ts">
import { Button } from '@mantine-vue/core'
import { PdfViewer, type PdfAction } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const actions: PdfAction[] = [
  {
    id: 'approve',
    label: 'Approve the document',
    icon: 'check',
    permission: 'annotate',
    isVisible: ({ controller }) => controller.status.value === 'ready',
    run({ controller, ui }) {
      controller.annotations.add({
        type: 'stamp',
        pageId: controller.pageList.value[controller.view.pageIndex.value]!.id,
        text: 'APPROVED',
        rect: { x: 400, y: 730, width: 140, height: 44 },
        style: { color: '#2f9e44' },
      })
      ui.notify('The document is approved')
    },
  },
]
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    :actions="actions"
    :more-menu="['approve', 'divider', 'downloadFlat', 'exportImages', 'shortcuts']"
    :shortcuts="{ approve: 'mod+Enter' }"
    :sections="{ open: false, print: false }"
    :modes="['view', 'annotate']"
    style="height: 560px"
  >
    <template #toolbarEnd="{ controller }">
      <Button
        :disabled="controller.status.value !== 'ready' || !controller.can('download')"
        size="compact-sm"
        variant="light"
        @click="controller.output.download()"
      >
        Save a copy
      </Button>
    </template>
  </PdfViewer>
</template>
