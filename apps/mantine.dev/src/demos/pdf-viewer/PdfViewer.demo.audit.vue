<script setup lang="ts">
import { shallowRef } from 'vue'
import { Code } from '@mantine-vue/core'
import { createPdfAuditLog, PdfViewer, type PdfAuditEntry } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const entries = shallowRef<PdfAuditEntry[]>([])
const log = createPdfAuditLog({
  // Send each entry to a server that adds its own time.
  onEntry: (entry) => {
    entries.value = [entry, ...entries.value]
  },
})
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    :plugins="[log.plugin]"
    :user="{ id: 'ada', name: 'Ada Stone' }"
    style="height: 520px"
  />
  <Code block mt="md" style="max-height: 160px">{{
    entries
      .map(({ index, type, detail, hash }) =>
        [index, type, detail, hash.slice(0, 12)].filter((part) => part !== undefined).join(' · '),
      )
      .join('\n')
  }}</Code>
</template>
