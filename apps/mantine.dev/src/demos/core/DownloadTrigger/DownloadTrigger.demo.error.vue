<script setup lang="ts">
import { ref } from 'vue'
import { Button, DownloadTrigger, Stack, Text } from '@mantine-vue/core'

const error = ref<string | null>(null)

async function generateReport(): Promise<string> {
  await new Promise((resolve) => {
    setTimeout(resolve, 1000)
  })
  throw new Error('Server is not available')
}

function onError(err: unknown) {
  error.value = err instanceof Error ? err.message : 'Download failed'
}
</script>

<template>
  <Stack align="center">
    <DownloadTrigger
      v-slot="{ download, loading }"
      :data="generateReport"
      file-name="report.json"
      @error="onError"
      @download-complete="error = null"
    >
      <Button color="red" :loading="loading" @click="download">Download (will fail)</Button>
    </DownloadTrigger>

    <Text v-if="error" c="red" size="sm">{{ error }}</Text>
  </Stack>
</template>
