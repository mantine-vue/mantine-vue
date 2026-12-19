<script setup lang="ts">
import { Button, DownloadTrigger } from '@mantine-vue/core'

async function generateReport(): Promise<string> {
  await new Promise((resolve) => {
    setTimeout(resolve, 1500)
  })
  return JSON.stringify({ value: 42, items: [1, 2, 3] }, null, 2)
}
</script>

<template>
  <DownloadTrigger
    v-slot="{ download, loading }"
    :data="generateReport"
    file-name="report.json"
    mime-type="application/json"
  >
    <Button :loading="loading" @click="download">Generate & download</Button>
  </DownloadTrigger>
</template>
