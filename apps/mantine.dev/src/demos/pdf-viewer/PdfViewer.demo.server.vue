<script setup lang="ts">
import { onMounted } from 'vue'
import { Badge, Button, Group } from '@mantine-vue/core'
import {
  createPdfAutosave,
  createPdfServer,
  PdfViewer,
  usePdfViewer,
} from '@mantine-vue/pdf-viewer'
import './pdf-engines'

// Stands in for a server: keeps the versions of one document in memory.
const versions: Blob[] = []

const fakeFetch: typeof fetch = async (_url, init) => {
  await new Promise((resolve) => setTimeout(resolve, 600))

  if (init?.method === 'PUT') {
    versions.push(init.body as Blob)
  }

  return new Response(versions.at(-1) ?? (await (await fetch('/pdf/agreement.pdf')).blob()), {
    headers: { ETag: `"${versions.length}"` },
  })
}

const server = createPdfServer({ url: '/api/documents', fetch: fakeFetch })
const autosave = createPdfAutosave({ save: (data) => server.save('contract', data), delay: 1500 })
const controller = usePdfViewer({ plugins: [autosave.plugin] })

const load = async () => controller.open(await server.load('contract'))

onMounted(load)
</script>

<template>
  <Group mb="md">
    <Badge variant="light">{{ autosave.status.value }}</Badge>
    <Button size="xs" variant="default" @click="autosave.flush()">Save now</Button>
    <Button size="xs" variant="default" @click="load">Load again</Button>
  </Group>
  <PdfViewer :controller="controller" :modes="['view', 'annotate']" style="height: 560px" />
</template>
