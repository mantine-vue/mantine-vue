<script setup lang="ts">
import { createLocalSignatureStorage, PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

const storage = createLocalSignatureStorage('demo-signatures')
</script>

<template>
  <PdfViewer
    source="/pdf/agreement.pdf"
    :page="4"
    :modes="['sign']"
    mode="sign"
    :signature-storage="storage"
    style="height: 560px"
  />
</template>
