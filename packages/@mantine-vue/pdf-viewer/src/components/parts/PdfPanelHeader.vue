<script setup lang="ts">
import { usePdfContext } from '../../PdfViewer.context'
import PdfButton from './PdfButton.vue'

defineOptions({ name: 'PdfPanelHeader' })

const props = defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const { labels, getStyles } = usePdfContext()
</script>

<template>
  <div v-bind="getStyles('panelHeader')">
    <div v-bind="getStyles('panelTitle')">{{ props.title }}</div>
    <slot />
    <PdfButton icon="x" :label="labels.close" :size="28" @click="emit('close')" />
  </div>
</template>
