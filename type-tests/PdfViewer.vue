<script setup lang="ts">
import { ref } from 'vue'
import {
  PdfCompare,
  PdfPage,
  PdfViewer,
  PdfWorkspace,
  usePdfViewer,
  type PdfAnnotation,
  type PdfError,
  type PdfMode,
  type PdfWorkspaceDocument,
  type PdfZoom,
} from '@mantine-vue/pdf-viewer'

const page = ref(1)
const zoom = ref<PdfZoom>('page-width')
const mode = ref<PdfMode>('view')
const documents = ref<PdfWorkspaceDocument[]>([])
const controller = usePdfViewer({ source: '/contract.pdf' })
const bytes = new Uint8Array()
const last = ref<PdfAnnotation>()
const onError = (error: PdfError) => error.code
</script>

<template>
  <PdfViewer
    source="/contract.pdf"
    v-model:page="page"
    v-model:zoom="zoom"
    v-model:mode="mode"
    :permissions="{ print: false }"
    :sections="{ search: false }"
    :labels="{ search: 'Suchen', modes: { view: 'Ansicht' } }"
    radius="md"
    @error="onError"
  >
    <template #toolbarEnd="{ controller: viewer, ui }">
      {{ viewer.pageList.value.length }} {{ ui.mode.value }}
    </template>
  </PdfViewer>

  <!-- @vue-expect-error not a mode the viewer knows -->
  <PdfViewer source="/contract.pdf" mode="draw" />

  <PdfViewer :controller="controller">
    <PdfViewer.Toolbar />
    <PdfViewer.Body />
  </PdfViewer>

  <PdfPage source="/contract.pdf" :page="2" :width="300">
    <template #default="{ scale }">{{ scale.toFixed(2) }} {{ last?.text }}</template>
  </PdfPage>
  <PdfCompare before="/a.pdf" :after="bytes" />
  <PdfWorkspace v-model:documents="documents" :viewer-props="{ readOnly: true }" />
</template>
