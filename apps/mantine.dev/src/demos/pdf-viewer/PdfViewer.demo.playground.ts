import { defineComponent, h } from 'vue'
import { PdfViewer } from '@mantine-vue/pdf-viewer'
import { contentEngine } from './pdf-engines'
import type { MantineDemo } from '@/demo'

const code = `<script setup lang="ts">
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { configurePdfJs, createPdfiumEngine, PdfViewer } from '@mantine-vue/pdf-viewer'
import wasm from '@embedpdf/pdfium/pdfium.wasm?url'

configurePdfJs({ workerSrc })
const contentEngine = createPdfiumEngine({ module: () => import('@embedpdf/pdfium'), wasm })
</script>

<template>
  <PdfViewer{{props}} source="/pdf/agreement.pdf" :content-engine="contentEngine" style="height: 640px" />
</template>`

export const playground: MantineDemo = {
  type: 'configurator',
  component: defineComponent({
    setup: () => () =>
      h(PdfViewer, { source: '/pdf/agreement.pdf', contentEngine, style: { height: '640px' } }),
  }),
  code,
  maxWidth: '100%',
  controls: [
    { prop: 'color', type: 'color', initialValue: 'blue', libraryValue: 'blue' },
    { prop: 'radius', type: 'size', initialValue: 'sm', libraryValue: 'sm' },
    {
      prop: 'mode',
      type: 'segmented',
      data: ['view', 'annotate', 'forms', 'edit', 'pages', 'sign', 'protect'],
      initialValue: 'view',
      libraryValue: 'view',
    },
    {
      prop: 'spread',
      type: 'segmented',
      data: ['single', 'double', 'cover'],
      initialValue: 'single',
      libraryValue: 'single',
    },
    {
      prop: 'scrollMode',
      type: 'segmented',
      data: ['vertical', 'horizontal', 'page'],
      initialValue: 'vertical',
      libraryValue: 'vertical',
    },
    {
      prop: 'layout',
      type: 'segmented',
      data: ['auto', 'desktop', 'compact'],
      initialValue: 'auto',
      libraryValue: 'auto',
    },
    { prop: 'nightMode', type: 'boolean', initialValue: false, libraryValue: false },
    { prop: 'readOnly', type: 'boolean', initialValue: false, libraryValue: false },
  ],
}
