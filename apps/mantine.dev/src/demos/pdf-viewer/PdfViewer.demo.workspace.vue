<script setup lang="ts">
import { ref } from 'vue'
import { FileButton, ActionIcon } from '@mantine-vue/core'
import { PdfWorkspace, type PdfWorkspaceDocument } from '@mantine-vue/pdf-viewer'
import { contentEngine } from './pdf-engines'

const active = ref<string | null>('agreement')
const documents = ref<PdfWorkspaceDocument[]>([
  { id: 'agreement', name: 'Agreement.pdf', source: '/pdf/agreement.pdf' },
  { id: 'report', name: 'Report.pdf', source: '/pdf/report.pdf' },
])

function open(file: File | File[] | null) {
  if (file instanceof File) {
    const id = crypto.randomUUID()

    documents.value = [...documents.value, { id, name: file.name, source: file }]
    active.value = id
  }
}
</script>

<template>
  <PdfWorkspace
    v-model:documents="documents"
    v-model:active="active"
    :options="{ contentEngine }"
    style="height: 640px"
  >
    <template #tabsEnd>
      <FileButton accept="application/pdf" @change="open">
        <template #default="{ onClick }">
          <ActionIcon variant="subtle" aria-label="Open a document" @click="onClick">+</ActionIcon>
        </template>
      </FileButton>
    </template>
  </PdfWorkspace>
</template>
