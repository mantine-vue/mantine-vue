<script setup lang="ts">
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const users = [
  { id: 'ada', name: 'Ada Stone' },
  { id: 'ben', name: 'Ben Ortiz' },
]
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    mode="annotate"
    :modes="['view', 'annotate']"
    :user="users[0]"
    :users="users"
    :stamps="[
      { id: 'legal', label: 'LEGAL OK', color: '#2f9e44' },
      { id: 'hold', label: 'ON HOLD', color: '#e8590c' },
    ]"
    style="height: 640px"
  />
</template>
