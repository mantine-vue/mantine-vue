<script setup lang="ts">
import { SimpleGrid } from '@mantine-vue/core'
import { createMemoryHub, createPdfCollaboration, PdfViewer } from '@mantine-vue/pdf-viewer'
import './pdf-engines'

// Stands in for a server. Use `createWebSocketTransport` or `createBroadcastTransport` instead.
const hub = createMemoryHub()

const sessions = [
  { id: 'ada', name: 'Ada Stone' },
  { id: 'ben', name: 'Ben Ortiz' },
].map((user) => ({ user, collaboration: createPdfCollaboration({ transport: hub.connect() }) }))
</script>

<template>
  <SimpleGrid :cols="{ base: 1, md: 2 }">
    <div v-for="{ user, collaboration } in sessions" :key="user.id">
      <p>
        {{ user.name }}, together with
        {{ collaboration.peers.value.map((peer) => peer.user?.name).join(', ') || 'nobody' }}
      </p>
      <PdfViewer
        source="/pdf/agreement.pdf"
        :user="user"
        :plugins="[collaboration.plugin]"
        :modes="['annotate', 'view']"
        mode="annotate"
        :sections="{ search: false, viewMenu: false }"
        style="height: 520px"
      />
    </div>
  </SimpleGrid>
</template>
